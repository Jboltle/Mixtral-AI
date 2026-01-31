Got it. Here’s a **build-spec + exact terminal scripts** so that:

* ✅ **`npm run dev` starts EVERYTHING** (Next.js + MIDI bridge server)
* ✅ you have a **terminal discovery script** that:

  * lists MIDI devices
  * **auto-detects when your controller is plugged in**
  * listens to *all* MIDI events (CC, note on/off, pitch bend)
  * prints clean logs you can **copy/paste** to map into React code

I’m going to assume **Option A (recommended)**: **Node MIDI bridge + WebSocket → Next.js client**.

---

# 1) Project structure

```
your-project/
  package.json
  app/
    page.tsx
  components/
    Midi/
      midiStore.ts
      useMidiBridge.ts
      mapping.ts
  scripts/
    midi-discover.mjs
    midi-bridge.mjs
```

---

# 2) NPM scripts (single `npm run dev` starts Next + MIDI)

### Install deps

```bash
npm i ws easymidi zustand
npm i -D concurrently
```

### `package.json` (scripts section)

```json
{
  "scripts": {
    "dev": "concurrently -n NEXT,MIDI -c cyan,magenta \"next dev\" \"node scripts/midi-bridge.mjs\"",
    "midi:discover": "node scripts/midi-discover.mjs",
    "midi:bridge": "node scripts/midi-bridge.mjs"
  }
}
```

✅ Now: **`npm run dev`** starts both.

---

# 3) Terminal discovery script (plug-and-play + prints every control)

This is the script you run, then you twist every knob / hit every pad, and you paste the output into your mapping file.

Create:

## `scripts/midi-discover.mjs`

```js
import easymidi from "easymidi";

/**
 * MIDI DISCOVERY TOOL
 * - Lists devices
 * - Auto-attaches when a device is plugged in
 * - Logs ALL MIDI messages in a copy/paste friendly format
 *
 * Usage:
 *   npm run midi:discover
 *
 * Optional env:
 *   MIDI_MATCH="party"    (substring match to select a device)
 *   MIDI_MATCH="akai"     (example)
 *   POLL_MS=750           (polling interval)
 */

const MATCH = (process.env.MIDI_MATCH || "").toLowerCase(); // e.g. "party"
const POLL_MS = Number(process.env.POLL_MS || 750);

let activeInput = null;
let activeName = null;

function now() {
  const d = new Date();
  return d.toISOString().split("T")[1].replace("Z", "");
}

function listInputs() {
  return easymidi.getInputs();
}

function pickDevice(inputs) {
  if (!inputs.length) return null;
  if (!MATCH) return inputs[0];
  return inputs.find((n) => n.toLowerCase().includes(MATCH)) || null;
}

function attach(name) {
  if (activeInput) return;

  activeName = name;
  activeInput = new easymidi.Input(name);

  console.log(`\n[${now()}] ✅ ATTACHED: "${name}"`);
  console.log(`[${now()}] Move controls now. Logging all events...\n`);

  // Control Change (knobs/faders)
  activeInput.on("cc", (msg) => {
    const norm = (msg.value / 127).toFixed(3);
    console.log(
      `[${now()}] dev="${activeName}" type=cc ch=${msg.channel} ctrl=${msg.controller} val=${msg.value} norm=${norm}`
    );
  });

  // Pads/buttons (Note On/Off)
  activeInput.on("noteon", (msg) => {
    const velNorm = (msg.velocity / 127).toFixed(3);
    console.log(
      `[${now()}] dev="${activeName}" type=noteon ch=${msg.channel} note=${msg.note} vel=${msg.velocity} velNorm=${velNorm}`
    );
  });

  activeInput.on("noteoff", (msg) => {
    console.log(
      `[${now()}] dev="${activeName}" type=noteoff ch=${msg.channel} note=${msg.note}`
    );
  });

  // Some controllers use pitchbend / aftertouch for jog wheels
  activeInput.on("pitch", (msg) => {
    // msg.value is typically -8192..8191
    console.log(
      `[${now()}] dev="${activeName}" type=pitch ch=${msg.channel} value=${msg.value}`
    );
  });

  activeInput.on("aftertouch", (msg) => {
    console.log(
      `[${now()}] dev="${activeName}" type=aftertouch ch=${msg.channel} value=${msg.value}`
    );
  });

  activeInput.on("poly aftertouch", (msg) => {
    console.log(
      `[${now()}] dev="${activeName}" type=poly_aftertouch ch=${msg.channel} note=${msg.note} value=${msg.value}`
    );
  });
}

function detach() {
  if (!activeInput) return;
  console.log(`\n[${now()}] ❌ DETACHED: "${activeName}"\n`);
  try {
    activeInput.close();
  } catch {}
  activeInput = null;
  activeName = null;
}

function printHeader() {
  console.log("=== MIDI DISCOVERY ===");
  console.log(`Match filter: ${MATCH ? `"${MATCH}"` : "(none, first device)"}`);
  console.log(`Polling every ${POLL_MS}ms`);
  console.log("Plug/unplug your controller any time.\n");
}

function printDevices(inputs) {
  console.log(`[${now()}] Devices: ${inputs.length ? inputs.join(" | ") : "(none)"}`);
}

printHeader();

let lastInputsKey = "";

setInterval(() => {
  const inputs = listInputs();
  const key = inputs.join("||");

  // Print when device list changes
  if (key !== lastInputsKey) {
    lastInputsKey = key;
    printDevices(inputs);
  }

  // If we’re attached but device disappeared, detach
  if (activeName && !inputs.includes(activeName)) {
    detach();
  }

  // If not attached, try attach
  if (!activeInput) {
    const picked = pickDevice(inputs);
    if (picked) attach(picked);
  }
}, POLL_MS);
```

### How you use it

```bash
npm run midi:discover
```

Optional (recommended):

```bash
MIDI_MATCH="party" npm run midi:discover
```

Now you twist every knob and press every button and it prints lines like:

```
[12:34:56.789] dev="Numark Party Mix II" type=cc ch=0 ctrl=14 val=97 norm=0.764
[12:34:58.102] dev="Numark Party Mix II" type=noteon ch=9 note=36 vel=127 velNorm=1.000
```

✅ You paste those ctrl/note numbers into your mapping config.

---

# 4) MIDI bridge server (runs during `npm run dev`)

This runs in the background (as a process) and streams a clean control state to your Next.js app over WebSocket.

## `scripts/midi-bridge.mjs`

```js
import easymidi from "easymidi";
import { WebSocketServer } from "ws";

const MATCH = (process.env.MIDI_MATCH || "party").toLowerCase();
const POLL_MS = Number(process.env.POLL_MS || 750);
const WS_PORT = Number(process.env.MIDI_WS_PORT || 8787);

// ---- state (0..1 normalized) ----
const state = {
  style: 0,
  emotion: 0,
  detail: 1,
  motion: 0,
  crossfade: 0,
  scratch: 0,   // impulse, decays
  glitch: 0,    // impulse, decays
  activeLoop: 0,
  freeze: false
}; 

const targets = { ...state };

// ---- mapping (YOU fill these from midi:discover logs) ----
const CC = {
  STYLE: 14,
  EMOTION: 15,
  DETAIL: 16,
  MOTION: 17,
  CROSSFADER: 18,
  JOG: 19
};

const NOTE = {
  FREEZE: 36,
  GLITCH: 37,
  NEXT_LOOP: 38
};

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b,
```
