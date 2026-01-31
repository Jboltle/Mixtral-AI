/**
 * MIDI Bridge Server
 * 
 * Runs alongside Next.js (via concurrently)
 * Reads midi-mapping.json and broadcasts normalized state via WebSocket
 * 
 * Usage:
 *   npm run midi:bridge
 *   (or automatically via npm run dev)
 */

import easymidi from "easymidi";
import { WebSocketServer } from "ws";
import fs from "fs";
import path from "path";

const MATCH = (process.env.MIDI_MATCH || "party").toLowerCase();
const POLL_MS = 750;
const WS_PORT = Number(process.env.MIDI_WS_PORT || 8787);
const MAPPING_FILE = path.join(process.cwd(), "midi-mapping.json");

// ─────────────────────────────────────────────────────────────────────────────
// State (normalized 0..1)
// ─────────────────────────────────────────────────────────────────────────────

const state = {
  connected: false,
  deviceName: "",
  style: 0.5,      // Center = original
  emotion: 0.5,
  detail: 0.5,
  motion: 0.5,
  crossfade: 0.5,
  scratch: 0,
  glitch: 0,
  freeze: false,
  snapshot: 0,     // Increments on each snapshot
  nextA: 0,        // Increments on next clip A
  nextB: 0,        // Increments on next clip B
};

const targets = { ...state };
const SMOOTH = 0.15;

// ─────────────────────────────────────────────────────────────────────────────
// Load mapping from file
// ─────────────────────────────────────────────────────────────────────────────

let mapping = { device: "", controls: {} };

function loadMapping() {
  if (fs.existsSync(MAPPING_FILE)) {
    try {
      mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, "utf-8"));
      console.log(`[MIDI] Loaded mapping: ${Object.keys(mapping.controls).length} controls`);
    } catch (e) {
      console.log("[MIDI] No valid mapping file, using defaults");
    }
  } else {
    console.log("[MIDI] No mapping file found, using defaults");
  }
}

loadMapping();

// ─────────────────────────────────────────────────────────────────────────────
// Create mapping lookup by controller/note
// ─────────────────────────────────────────────────────────────────────────────

function buildLookup() {
  const ccLookup = {};
  const noteLookup = {};
  
  for (const [key, ctrl] of Object.entries(mapping.controls)) {
    const name = ctrl.name?.toUpperCase() || "";
    
    if (ctrl.type === "cc") {
      ccLookup[`${ctrl.channel}_${ctrl.controller}`] = name;
    } else if (ctrl.type === "noteon") {
      noteLookup[`${ctrl.channel}_${ctrl.note}`] = name;
    }
  }
  
  return { ccLookup, noteLookup };
}

let { ccLookup, noteLookup } = buildLookup();

// ─────────────────────────────────────────────────────────────────────────────
// WebSocket Server
// ─────────────────────────────────────────────────────────────────────────────

const wss = new WebSocketServer({ port: WS_PORT });

function broadcast() {
  const msg = JSON.stringify({ t: Date.now(), state });
  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(msg);
    }
  });
}

wss.on("connection", (ws) => {
  console.log("[WS] Client connected");
  ws.send(JSON.stringify({ t: Date.now(), state }));
});

console.log(`[WS] Server running on ws://localhost:${WS_PORT}`);

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;

// ─────────────────────────────────────────────────────────────────────────────
// MIDI Connection
// ─────────────────────────────────────────────────────────────────────────────

let activeInput = null;
let activeName = null;

function attach(name) {
  if (activeInput) return;

  activeName = name;
  state.connected = true;
  state.deviceName = name;
  activeInput = new easymidi.Input(name);

  console.log(`[MIDI] Connected to: ${name}`);

  // Control Change (knobs/faders)
  activeInput.on("cc", (msg) => {
    const key = `${msg.channel}_${msg.controller}`;
    const name = ccLookup[key];
    const v = clamp01(msg.value / 127);

    // Map known controls to state
    if (name?.includes("STYLE")) targets.style = v;
    else if (name?.includes("EMOTION")) targets.emotion = v;
    else if (name?.includes("DETAIL")) targets.detail = v;
    else if (name?.includes("MOTION")) targets.motion = v;
    else if (name?.includes("CROSS") || name?.includes("FADE")) targets.crossfade = v;
    else if (name?.includes("JOG") || name?.includes("SCRATCH")) {
      // Jog wheels add impulse
      const impulse = Math.abs(v - 0.5) * 2;
      targets.scratch = clamp01(targets.scratch + impulse * 0.3);
    }
  });

  // Note On (pads/buttons)
  activeInput.on("noteon", (msg) => {
    if (msg.velocity === 0) return;
    
    const key = `${msg.channel}_${msg.note}`;
    const name = noteLookup[key];

    if (name?.includes("FREEZE")) {
      state.freeze = !state.freeze;
      broadcast();
    } else if (name?.includes("GLITCH")) {
      state.glitch = 1;
    } else if (name?.includes("SNAPSHOT") || name?.includes("SNAP")) {
      state.snapshot++;
      broadcast();
    } else if (name?.includes("NEXT") && name?.includes("A")) {
      state.nextA++;
      broadcast();
    } else if (name?.includes("NEXT") && name?.includes("B")) {
      state.nextB++;
      broadcast();
    }
  });
}

function detach() {
  if (!activeInput) return;
  console.log(`[MIDI] Disconnected: ${activeName}`);
  state.connected = false;
  state.deviceName = "";
  try {
    activeInput.close();
  } catch {}
  activeInput = null;
  activeName = null;
  broadcast();
}

// ─────────────────────────────────────────────────────────────────────────────
// Device polling
// ─────────────────────────────────────────────────────────────────────────────

function pickDevice(inputs) {
  if (!inputs.length) return null;
  if (!MATCH) return inputs[0];
  return inputs.find((n) => n.toLowerCase().includes(MATCH)) || inputs[0];
}

let lastInputsKey = "";

setInterval(() => {
  const inputs = easymidi.getInputs();
  const key = inputs.join("||");

  if (key !== lastInputsKey) {
    lastInputsKey = key;
    if (inputs.length) {
      console.log(`[MIDI] Available: ${inputs.join(", ")}`);
    }
  }

  if (activeName && !inputs.includes(activeName)) {
    detach();
  }

  if (!activeInput) {
    const picked = pickDevice(inputs);
    if (picked) attach(picked);
  }
}, POLL_MS);

// ─────────────────────────────────────────────────────────────────────────────
// Main loop: smooth values, decay impulses, broadcast
// ─────────────────────────────────────────────────────────────────────────────

setInterval(() => {
  // Smooth continuous values
  state.style = lerp(state.style, targets.style, SMOOTH);
  state.emotion = lerp(state.emotion, targets.emotion, SMOOTH);
  state.detail = lerp(state.detail, targets.detail, SMOOTH);
  state.motion = lerp(state.motion, targets.motion, SMOOTH);
  state.crossfade = lerp(state.crossfade, targets.crossfade, SMOOTH);

  // Decay impulses
  state.scratch = lerp(state.scratch, 0, 0.15);
  state.glitch = lerp(state.glitch, 0, 0.25);

  broadcast();
}, 16); // ~60fps

console.log("[MIDI] Bridge started, waiting for controller...");
