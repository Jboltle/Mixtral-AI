# AI VISUAL DJ TOOL — FULL ARCHITECTURE SPEC (BUILD-READY)

## 0) One-sentence product definition

A **Visual DJ tool** where a **Numark Party Mix II** controls **real-time video/image transformations** (GPU shaders + precomputed AI variants), with a minimal HUD showing **0.00 → 1.00** parameter values live.

---

# 1) Core design decisions (the “don’t die in a hackathon” rules)

### ✅ Must-haves

* **Preloaded short loops (5–10s)** for reliability
* **GPU shader effects** for real-time responsiveness
* **Precomputed AI stylized variants** (not live diffusion)
* **Normalized control state** (0.0–1.0) with smoothing
* **Crossfader** that clearly blends *Original ↔ AI Remix*

### 🚫 Non-goals

* Real-time text-to-video
* Per-frame diffusion / model training
* Complex mapping UI (hardcode mapping in a config)

---

# 2) System architecture (modules + data flow)

```
[Numark Controller]
      │ USB MIDI
      ▼
[MIDI Ingest (Node)]
  - reads CC / Note On
  - normalizes 0..1
  - smoothing (optional)
      │ WebSocket (JSON)
      ▼
[Renderer (Browser)]
  - Three.js WebGL scene
  - VideoTextures (original + AI variants)
  - Shaders with uniforms from MIDI
  - HUD overlay (values, bars)
      ▼
[Display / Projector]
```

Why split Node + Browser?

* Node MIDI is stable across platforms
* Browser is best for fast WebGL + nice HUD
* WebSocket keeps it simple and decoupled

---

# 3) Libraries you should use (and alternatives)

## A) MIDI ingest layer (Node)

**Recommended:** `easymidi`

* Pros: dead simple, stable API
* Cons: needs port name selection

Alternatives:

* `midi` (lower-level)
* Web MIDI (Chrome only) if you want single-process web app

## B) Real-time render

**Recommended:** `three`

* Pros: video textures, shaders, rapid dev
  Alternatives:
* raw WebGL (too slow to build)
* PixiJS + custom shaders (possible but Three is more common for video planes)

## C) State transport

**Recommended:** `ws` (WebSocket)
Alternatives:

* Socket.IO (heavier but has reconnection niceties)
* local-only: run everything in Electron (more setup)

## D) Precompute AI styles

**Recommended:** precompute offline

* Extract frames: `ffmpeg`
* Stylize frames: Stable Diffusion img2img / ControlNet / EbSynth
* Reassemble: `ffmpeg`

---

# 4) Asset spec (what to preload)

## Video loops (high readability, low risk)

**Use 4–6 base loops**, each **5–10 seconds**, seamless loop preferred.

### Best categories (judges instantly “get it”)

* dancer / person walking (movement shows effects)
* city timelapse (motion + detail)
* close-up face (style changes read instantly)
* smoke/ink in water (beautiful for smear/glitch)
* abstract motion texture (fallback visual)

## Precomputed variants per loop

For each base loop, have:

* `original.mp4`
* `anime.mp4` (or “ghibli-like” stylization)
* `abstract.mp4` (more painterly / surreal)
  Optionally: `sketch.mp4`

Keep all same resolution + fps.

---

# 5) Repo structure (recommended)

```
visual-dj/
  midi-server/
    package.json
    src/
      index.ts
      mapping.ts
      smoothing.ts
      types.ts
  renderer/
    package.json
    index.html
    src/
      main.ts
      scene.ts
      video.ts
      shaders/
        vj.frag.glsl
        vj.vert.glsl
      hud.ts
      state.ts
  assets/
    loops/
      loop1/
        original.mp4
        anime.mp4
        abstract.mp4
      loop2/...
```

---

# 6) MIDI ingest server (Node) — code

## 6.1 Install

```bash
cd midi-server
npm init -y
npm install easymidi ws
npm install -D typescript ts-node @types/node
```

## 6.2 Types

```ts
// midi-server/src/types.ts
export type ControlState = {
  style: number;      // 0..1
  emotion: number;    // 0..1
  detail: number;     // 0..1
  motion: number;     // 0..1
  crossfade: number;  // 0..1
  scratch: number;    // 0..1 (temporary)
  activeLoop: number; // 0..N-1
  freeze: boolean;
  glitch: number;     // 0..1 impulse
  snapshot: number;   // increments
};

export type MidiEvent =
  | { type: "cc"; controller: number; value: number }
  | { type: "noteon"; note: number; velocity: number }
  | { type: "noteoff"; note: number };
```

## 6.3 Mapping config (don’t reinvent wheel)

This is where you hardcode CC numbers after you log them once.

```ts
// midi-server/src/mapping.ts
export const CC = {
  STYLE_KNOB: 14,
  EMOTION_KNOB: 15,
  DETAIL_KNOB: 16,
  MOTION_FADER: 17,
  CROSSFADER: 18,
  // jog wheels often come through as CC or pitch bend depending on controller
  JOG_LEFT: 19,
  JOG_RIGHT: 20,
} as const;

export const PAD = {
  FREEZE: 36,
  GLITCH: 37,
  SNAPSHOT: 38,
  NEXT_LOOP: 39,
} as const;
```

## 6.4 Smoothing helper

```ts
// midi-server/src/smoothing.ts
export function lerp(current: number, target: number, alpha: number) {
  return current + (target - current) * alpha;
}

export function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}
```

## 6.5 WebSocket broadcast server + MIDI listener

```ts
// midi-server/src/index.ts
import easymidi from "easymidi";
import WebSocket, { WebSocketServer } from "ws";
import { CC, PAD } from "./mapping";
import { clamp01, lerp } from "./smoothing";
import type { ControlState } from "./types";

const wss = new WebSocketServer({ port: 8787 });

function broadcast(state: ControlState) {
  const msg = JSON.stringify({ t: Date.now(), state });
  wss.clients.forEach((c) => {
    if (c.readyState === WebSocket.OPEN) c.send(msg);
  });
}

const state: ControlState = {
  style: 0,
  emotion: 0,
  detail: 0,
  motion: 0,
  crossfade: 0,
  scratch: 0,
  activeLoop: 0,
  freeze: false,
  glitch: 0,
  snapshot: 0,
};

const targets = { ...state }; // target values before smoothing
const SMOOTH = 0.15;

// 1) Pick MIDI input port
const inputs = easymidi.getInputs();
console.log("MIDI inputs:", inputs);

const portName =
  inputs.find((n) => n.toLowerCase().includes("party")) ?? inputs[0];

if (!portName) throw new Error("No MIDI input detected.");

console.log("Using MIDI input:", portName);
const input = new easymidi.Input(portName);

// 2) Listen for CC and note events
input.on("cc", (msg: any) => {
  const controller = msg.controller as number;
  const value = msg.value as number; // 0..127
  const v = clamp01(value / 127);

  switch (controller) {
    case CC.STYLE_KNOB:
      targets.style = v;
      break;
    case CC.EMOTION_KNOB:
      targets.emotion = v;
      break;
    case CC.DETAIL_KNOB:
      targets.detail = v;
      break;
    case CC.MOTION_FADER:
      targets.motion = v;
      break;
    case CC.CROSSFADER:
      targets.crossfade = v;
      break;

    // Jog wheels: treat as "gesture energy"
    case CC.JOG_LEFT:
    case CC.JOG_RIGHT: {
      // Many jog wheels send relative values; if yours is absolute, this still works.
      // Convert movement into a scratch impulse.
      const impulse = Math.abs(v - 0.5) * 2; // 0..1-ish
      targets.scratch = clamp01(targets.scratch + impulse * 0.35);
      break;
    }
  }
});

input.on("noteon", (msg: any) => {
  const note = msg.note as number;

  switch (note) {
    case PAD.FREEZE:
      state.freeze = !state.freeze;
      break;
    case PAD.GLITCH:
      state.glitch = 1; // impulse, will decay
      break;
    case PAD.SNAPSHOT:
      state.snapshot += 1;
      break;
    case PAD.NEXT_LOOP:
      state.activeLoop = (state.activeLoop + 1) % 6; // assume 6 loops
      break;
  }

  broadcast(state);
});

// 3) Tick loop: smooth values + decay impulses
setInterval(() => {
  state.style = lerp(state.style, targets.style, SMOOTH);
  state.emotion = lerp(state.emotion, targets.emotion, SMOOTH);
  state.detail = lerp(state.detail, targets.detail, SMOOTH);
  state.motion = lerp(state.motion, targets.motion, SMOOTH);
  state.crossfade = lerp(state.crossfade, targets.crossfade, SMOOTH);

  // scratch decays back to 0 (temporary gesture)
  state.scratch = lerp(state.scratch, 0, 0.2);

  // glitch decays quickly
  state.glitch = lerp(state.glitch, 0, 0.35);

  broadcast(state);
}, 16);
```

This gives your renderer:

* smooth 0..1 values
* gesture impulses for scratch/glitch
* discrete events (freeze, snapshot, next loop)

---

# 7) Renderer (Three.js + video textures) — code

## 7.1 Install

```bash
cd renderer
npm init -y
npm install three
npm install -D vite typescript
```

## 7.2 WebSocket state client

```ts
// renderer/src/state.ts
export type ControlState = {
  style: number;
  emotion: number;
  detail: number;
  motion: number;
  crossfade: number;
  scratch: number;
  activeLoop: number;
  freeze: boolean;
  glitch: number;
  snapshot: number;
};

export function connectState(onState: (s: ControlState) => void) {
  const ws = new WebSocket("ws://localhost:8787");
  ws.onmessage = (ev) => {
    const data = JSON.parse(ev.data);
    onState(data.state as ControlState);
  };
  ws.onopen = () => console.log("WS connected");
  ws.onclose = () => console.log("WS disconnected");
  ws.onerror = (e) => console.error("WS error", e);
  return ws;
}
```

## 7.3 Load a video into a texture

```ts
// renderer/src/video.ts
import * as THREE from "three";

export async function loadVideoTexture(url: string) {
  const video = document.createElement("video");
  video.src = url;
  video.loop = true;
  video.muted = true;
  video.playsInline = true;
  video.crossOrigin = "anonymous";

  await video.play().catch(() => {
    // Autoplay might require user gesture. Provide a "Start" button if needed.
  });

  const tex = new THREE.VideoTexture(video);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;

  return { video, tex };
}
```

## 7.4 Shader that blends original + AI variants and adds FX

### Vertex shader (simple)

```glsl
// renderer/src/shaders/vj.vert.glsl
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
```

### Fragment shader (core logic)

```glsl
// renderer/src/shaders/vj.frag.glsl
precision highp float;

varying vec2 vUv;

uniform sampler2D uOriginal;
uniform sampler2D uStylized;
uniform sampler2D uAbstract;

uniform float uStyle;     // 0..1
uniform float uEmotion;   // 0..1
uniform float uDetail;    // 0..1
uniform float uMotion;    // 0..1
uniform float uCrossfade; // 0..1
uniform float uScratch;   // 0..1
uniform float uGlitch;    // 0..1
uniform float uTime;

float rand(vec2 co){
  return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
}

vec3 colorGrade(vec3 c, float mood) {
  // mood: 0 calm → 1 chaos
  float contrast = mix(1.0, 1.35, mood);
  c = (c - 0.5) * contrast + 0.5;
  c = mix(c, vec3(c.r*1.05, c.g*0.95, c.b*1.10), mood * 0.5);
  return clamp(c, 0.0, 1.0);
}

void main() {
  vec2 uv = vUv;

  // Scratch adds temporary distortion
  float s = uScratch;
  uv.x += sin(uv.y * 12.0 + uTime * 4.0) * 0.01 * s;
  uv.y += cos(uv.x * 12.0 + uTime * 3.0) * 0.01 * s;

  // Glitch: small UV jumps
  if (uGlitch > 0.01) {
    float r = rand(vec2(uTime, uv.y));
    uv.x += (r - 0.5) * 0.05 * uGlitch;
  }

  vec4 orig = texture2D(uOriginal, uv);
  vec4 styl = texture2D(uStylized, uv);
  vec4 absx = texture2D(uAbstract, uv);

  // Style knob blends stylized + abstract palette
  vec4 aiMix = mix(styl, absx, smoothstep(0.4, 1.0, uStyle));

  // Crossfader blends original ↔ AI remix
  vec4 base = mix(orig, aiMix, uCrossfade);

  // Emotion influences grade + noise
  vec3 graded = colorGrade(base.rgb, uEmotion);
  float n = (rand(uv + uTime) - 0.5) * 0.08 * uEmotion;

  // Detail knob: blur-ish effect via mixing with neighbors (cheap)
  vec2 px = vec2(1.0/1280.0, 1.0/720.0);
  vec3 neighbor = texture2D(uOriginal, uv + px*2.0).rgb;
  graded = mix(graded, neighbor, (1.0 - uDetail) * 0.25);

  graded += vec3(n);

  gl_FragColor = vec4(clamp(graded, 0.0, 1.0), 1.0);
}
```

This shader is doing the “wow” part with:

* blending precomputed AI variants (stylized/abstract)
* crossfader original↔AI
* scratch impulse distortion
* glitch impulse
* emotion-based grading
* “detail” smoothing

---

## 7.5 Three.js scene wiring

```ts
// renderer/src/main.ts
import * as THREE from "three";
import { connectState, ControlState } from "./state";
import { loadVideoTexture } from "./video";

import vert from "./shaders/vj.vert.glsl?raw";
import frag from "./shaders/vj.frag.glsl?raw";

let current: ControlState = {
  style: 0, emotion: 0, detail: 0, motion: 0,
  crossfade: 0, scratch: 0, activeLoop: 0,
  freeze: false, glitch: 0, snapshot: 0
};

connectState((s) => (current = s));

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.style.margin = "0";
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
camera.position.z = 1;

const loops = [
  "assets/loops/loop1/",
  "assets/loops/loop2/",
  "assets/loops/loop3/",
  "assets/loops/loop4/",
  "assets/loops/loop5/",
  "assets/loops/loop6/",
];

async function loadSet(loopDir: string) {
  const [o, s, a] = await Promise.all([
    loadVideoTexture(`${loopDir}original.mp4`),
    loadVideoTexture(`${loopDir}anime.mp4`),
    loadVideoTexture(`${loopDir}abstract.mp4`),
  ]);
  return { o, s, a };
}

let set = await loadSet(loops[0]);

const uniforms = {
  uOriginal: { value: set.o.tex },
  uStylized: { value: set.s.tex },
  uAbstract: { value: set.a.tex },
  uStyle: { value: 0 },
  uEmotion: { value: 0 },
  uDetail: { value: 1 },
  uMotion: { value: 0 },
  uCrossfade: { value: 0 },
  uScratch: { value: 0 },
  uGlitch: { value: 0 },
  uTime: { value: 0 },
};

const mat = new THREE.ShaderMaterial({
  vertexShader: vert,
  fragmentShader: frag,
  uniforms,
});

const plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
scene.add(plane);

let lastLoop = 0;

function applyFreeze(freeze: boolean) {
  [set.o.video, set.s.video, set.a.video].forEach(v => {
    if (freeze) v.pause();
    else v.play().catch(() => {});
  });
}

async function switchLoop(idx: number) {
  // stop old videos
  [set.o.video, set.s.video, set.a.video].forEach(v => v.pause());

  set = await loadSet(loops[idx]);
  uniforms.uOriginal.value = set.o.tex;
  uniforms.uStylized.value = set.s.tex;
  uniforms.uAbstract.value = set.a.tex;

  applyFreeze(current.freeze);
}

function tick(t: number) {
  uniforms.uTime.value = t * 0.001;

  // detect loop changes
  if (current.activeLoop !== lastLoop) {
    lastLoop = current.activeLoop;
    switchLoop(lastLoop);
  }

  // apply freeze
  applyFreeze(current.freeze);

  // update uniforms
  uniforms.uStyle.value = current.style;
  uniforms.uEmotion.value = current.emotion;
  uniforms.uDetail.value = current.detail;
  uniforms.uMotion.value = current.motion;
  uniforms.uCrossfade.value = current.crossfade;
  uniforms.uScratch.value = current.scratch;
  uniforms.uGlitch.value = current.glitch;

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
```

---

# 8) HUD Layout (values 0.00–1.00 + bars)

You can do HUD as pure HTML/CSS overlay (fastest) or canvas. HTML is simplest.

## HUD Spec

* Left side: 3 stacked params (Style, Emotion, Motion)
* Right side: label ranges (REAL↔ANIME, CALM↔CHAOS, SHARP↔SOFT)
* Bottom: pad action labels (SCRATCH, FREEZE, GLITCH) optional

## HUD Code (HTML overlay)

```ts
// renderer/src/hud.ts
import type { ControlState } from "./state";

function bar(pct: number) {
  const w = Math.round(pct * 160);
  return `
    <div style="width:160px;height:8px;background:#333;border-radius:6px;overflow:hidden">
      <div style="width:${w}px;height:8px;background:#f6c453"></div>
    </div>`;
}

export function mountHUD() {
  const el = document.createElement("div");
  el.style.position = "fixed";
  el.style.top = "20px";
  el.style.left = "20px";
  el.style.color = "white";
  el.style.fontFamily = "ui-sans-serif, system-ui";
  el.style.zIndex = "10";
  el.style.userSelect = "none";
  el.style.textShadow = "0 2px 12px rgba(0,0,0,0.6)";
  document.body.appendChild(el);

  return {
    update: (s: ControlState) => {
      el.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:14px;background:rgba(0,0,0,0.35);padding:14px 16px;border-radius:14px;border:1px solid rgba(255,255,255,0.08)">
          <div>
            <div style="font-size:12px;letter-spacing:0.12em;opacity:0.9">STYLE ${s.style.toFixed(2)}</div>
            ${bar(s.style)}
          </div>
          <div>
            <div style="font-size:12px;letter-spacing:0.12em;opacity:0.9">EMOTION ${s.emotion.toFixed(2)}</div>
            ${bar(s.emotion)}
          </div>
          <div>
            <div style="font-size:12px;letter-spacing:0.12em;opacity:0.9">MOTION ${s.motion.toFixed(2)}</div>
            ${bar(s.motion)}
          </div>
          <div style="font-size:11px;opacity:0.8;display:flex;gap:10px;margin-top:4px">
            <span>REAL ↔ ANIME</span>
            <span>CALM ↔ CHAOS</span>
            <span>LOW ↔ HIGH</span>
          </div>
        </div>
      `;
    }
  };
}
```

Use it in `main.ts`:

```ts
import { mountHUD } from "./hud";

const hud = mountHUD();
connectState((s) => {
  current = s;
  hud.update(s);
});
```

This gives you the “values from 0.10 → 1.00” live effect you wanted.

---

# 9) Control mapping options (knobs & what they can control)

You asked for “all the options of different knobs they can control.” Here are strong mappings grouped by category.

## A) The “must-have” core controls (keep these)

### Knob 1 — STYLE

* Original ↔ Anime ↔ Abstract
* Or Original ↔ Sketch ↔ Oil Paint
* Or Real ↔ Cartoon

### Knob 2 — EMOTION

* Calm ↔ Chaos (noise, contrast, shake, glitch probability)
* Warm ↔ Cold (grade)
* Dream ↔ Nightmare (vignette + distortion + grain)

### Knob 3 — DETAIL

* Sharp ↔ Soft
* Edge emphasis ↔ Smooth
* Texture density ↔ Flat shading

### Crossfader — Original ↔ AI Remix

* Always keep this. It explains everything.

### Tempo Fader — Motion intensity

* Motion smear
* displacement amplitude
* feedback echo

## B) Pad actions (choose 4–8)

* Freeze (pause videos)
* Glitch drop (impulse)
* Snapshot (save current frame)
* Next clip (cycle loops)
* Stutter (repeat 200ms slice)
* Invert burst
* Flash overlay

## C) Turntables / jog wheels (safe use)

* Add “scratch impulse” that temporarily increases:

  * distortion
  * style overshoot
  * glitch intensity
* Decays back to baseline automatically
  This feels DJ-like and is easy.

---

# 10) “Don’t reinvent the wheel” checklist

### MIDI mapping

* Don’t build a remapping UI.
* Log CC numbers once, hardcode in `mapping.ts`.

### Visual effects

* Don’t build an effects engine.
* Use Three.js shader uniforms.

### AI

* Don’t run AI live.
* Precompute stylized clips.

### Video pipeline

* Don’t write frame extract/rebuild scripts from scratch.
* Use FFmpeg commands.

Example FFmpeg extraction:

```bash
ffmpeg -i original.mp4 -vf fps=12 frames/%04d.png
```

Rebuild:

```bash
ffmpeg -framerate 12 -i frames/%04d.png -c:v libx264 -pix_fmt yuv420p anime.mp4
```

---

# 11) Stretch goals model (structured, not chaotic)

## MVP (must ship)

* MIDI ingest + normalize + WebSocket
* Preloaded loop (original + 1 stylized)
* Crossfader original↔stylized
* 2 knobs (style, emotion)
* Basic HUD values

## Stretch 1 (easy, high value)

* Add 3rd variant (abstract)
* Add glitch pad + scratch gesture
* Add clip switching

## Stretch 2 (still feasible)

* Snapshot export

  * capture canvas frame to PNG
* Preset “scenes” (1 button changes multiple params)

## Stretch 3 (harder)

* Webcam mode (live camera feed)
* Record/replay set (record MIDI stream and replay)

---

# 12) Build order (this prevents dead ends)

1. MIDI server prints CC values reliably
2. WebSocket streams normalized 0..1
3. Renderer displays HUD values changing
4. Load 1 video texture + show it
5. Add second texture + crossfade
6. Add shader distortions
7. Add pads (freeze/glitch/next clip)
8. Add turntable scratch impulse
9. Add additional loops/variants

If you follow this order, you’ll always have something demoable.

---

## If you want, I can go one level deeper:

* a ready-to-run **starter template** (Node + Vite + Three + WS + HUD)
* a **Party Mix II mapping discovery** script to auto-print CC/note names
* a curated list of **5 loops** that work best for judge demos
* a “demo mode” fallback if MIDI fails (keyboard mapping)
