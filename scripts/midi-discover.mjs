/**
 * MIDI Discovery Script
 * 
 * Run with: npm run midi:discover
 * 
 * This script:
 * 1. Lists available MIDI devices
 * 2. Attaches to the first device (or one matching MIDI_MATCH env var)
 * 3. Logs all MIDI events (CC, notes, etc.)
 * 4. Writes mappings to midi-mapping.json
 * 
 * Usage:
 *   npm run midi:discover
 *   MIDI_MATCH="party" npm run midi:discover
 */

import easymidi from "easymidi";
import fs from "fs";
import path from "path";
import readline from "readline";

const MATCH = (process.env.MIDI_MATCH || "").toLowerCase();
const POLL_MS = 750;
const MAPPING_FILE = path.join(process.cwd(), "midi-mapping.json");

let activeInput = null;
let activeName = null;
let mapping = { device: "", controls: {} };
let controlCounter = 1;

// Load existing mapping if present
if (fs.existsSync(MAPPING_FILE)) {
  try {
    mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, "utf-8"));
    console.log(`Loaded existing mapping with ${Object.keys(mapping.controls).length} controls`);
  } catch (e) {
    console.log("Starting fresh mapping");
  }
}

function now() {
  return new Date().toISOString().split("T")[1].replace("Z", "").slice(0, 12);
}

function saveMapping() {
  fs.writeFileSync(MAPPING_FILE, JSON.stringify(mapping, null, 2));
}

function getControlKey(type, channel, controllerOrNote) {
  return `${type}_ch${channel}_${controllerOrNote}`;
}

function listInputs() {
  return easymidi.getInputs();
}

function pickDevice(inputs) {
  if (!inputs.length) return null;
  if (!MATCH) return inputs[0];
  return inputs.find((n) => n.toLowerCase().includes(MATCH)) || inputs[0];
}

function attach(name) {
  if (activeInput) return;

  activeName = name;
  mapping.device = name;
  activeInput = new easymidi.Input(name);

  console.log(`\n[${now()}] ATTACHED: "${name}"`);
  console.log(`[${now()}] Move controls now. Press Ctrl+C to stop and save.\n`);
  console.log("─".repeat(70));

  // Control Change (knobs/faders)
  activeInput.on("cc", (msg) => {
    const key = getControlKey("cc", msg.channel, msg.controller);
    const norm = (msg.value / 127).toFixed(3);
    
    if (!mapping.controls[key]) {
      const autoName = `CONTROL_${controlCounter++}`;
      mapping.controls[key] = {
        name: autoName,
        type: "cc",
        channel: msg.channel,
        controller: msg.controller,
      };
      saveMapping();
      console.log(`[${now()}] NEW CC: ch=${msg.channel} ctrl=${msg.controller} → saved as "${autoName}"`);
    }
    
    console.log(`[${now()}] CC ch=${msg.channel} ctrl=${msg.controller} val=${msg.value} (${norm})`);
  });

  // Note On (pads/buttons)
  activeInput.on("noteon", (msg) => {
    if (msg.velocity === 0) return; // Some devices send noteon with vel=0 as noteoff
    
    const key = getControlKey("noteon", msg.channel, msg.note);
    
    if (!mapping.controls[key]) {
      const autoName = `PAD_${controlCounter++}`;
      mapping.controls[key] = {
        name: autoName,
        type: "noteon",
        channel: msg.channel,
        note: msg.note,
      };
      saveMapping();
      console.log(`[${now()}] NEW PAD: ch=${msg.channel} note=${msg.note} → saved as "${autoName}"`);
    }
    
    console.log(`[${now()}] NOTE ON ch=${msg.channel} note=${msg.note} vel=${msg.velocity}`);
  });

  // Note Off
  activeInput.on("noteoff", (msg) => {
    console.log(`[${now()}] NOTE OFF ch=${msg.channel} note=${msg.note}`);
  });

  // Pitch bend (some jog wheels use this)
  activeInput.on("pitch", (msg) => {
    console.log(`[${now()}] PITCH ch=${msg.channel} value=${msg.value}`);
  });
}

function detach() {
  if (!activeInput) return;
  console.log(`\n[${now()}] DETACHED: "${activeName}"`);
  try {
    activeInput.close();
  } catch {}
  activeInput = null;
  activeName = null;
}

console.log("═".repeat(70));
console.log("  MIDI DISCOVERY TOOL");
console.log("═".repeat(70));
console.log(`Match filter: ${MATCH ? `"${MATCH}"` : "(first device)"}`);
console.log(`Mapping file: ${MAPPING_FILE}`);
console.log("Plug your controller and move controls...\n");

let lastInputsKey = "";

setInterval(() => {
  const inputs = listInputs();
  const key = inputs.join("||");

  if (key !== lastInputsKey) {
    lastInputsKey = key;
    console.log(`[${now()}] Devices: ${inputs.length ? inputs.join(" | ") : "(none)"}`);
  }

  if (activeName && !inputs.includes(activeName)) {
    detach();
  }

  if (!activeInput) {
    const picked = pickDevice(inputs);
    if (picked) attach(picked);
  }
}, POLL_MS);

// Handle Ctrl+C gracefully
process.on("SIGINT", () => {
  console.log("\n");
  console.log("═".repeat(70));
  console.log(`  Saved ${Object.keys(mapping.controls).length} controls to ${MAPPING_FILE}`);
  console.log("═".repeat(70));
  saveMapping();
  process.exit(0);
});
