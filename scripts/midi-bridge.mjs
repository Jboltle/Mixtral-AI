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
import winston from "winston";

// ─────────────────────────────────────────────────────────────────────────────
// Winston Logger Setup
// ─────────────────────────────────────────────────────────────────────────────

const logger = winston.createLogger({
  level: "debug",
  format: winston.format.combine(
    winston.format.timestamp({ format: "HH:mm:ss.SSS" }),
    winston.format.printf(({ timestamp, level, message }) => {
      const levelColors = {
        error: "\x1b[31m",   // red
        warn: "\x1b[33m",    // yellow
        info: "\x1b[36m",    // cyan
        debug: "\x1b[90m",   // gray
      };
      const color = levelColors[level] || "\x1b[37m";
      const reset = "\x1b[0m";
      return `${color}[${timestamp}] [${level.toUpperCase()}]${reset} ${message}`;
    })
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ 
      filename: "midi-debug.log",
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      )
    })
  ],
});

const MATCH = (process.env.MIDI_MATCH || "party").toLowerCase();
const POLL_MS = 750;
const WS_PORT = Number(process.env.MIDI_WS_PORT || 8787);
const MAPPING_FILE = path.join(process.cwd(), "midi-mapping.json");

logger.info("=".repeat(60));
logger.info("MIDI Bridge Starting");
logger.info(`Looking for device containing: "${MATCH}"`);
logger.info(`WebSocket port: ${WS_PORT}`);
logger.info(`Mapping file: ${MAPPING_FILE}`);
logger.info("=".repeat(60));

// ─────────────────────────────────────────────────────────────────────────────
// State (normalized 0..1)
// ─────────────────────────────────────────────────────────────────────────────

const state = {
  connected: false,
  deviceName: "",
  style: 0.5,      // Center = original
  emotion: 0.5,
  detail: 0.5,
  crossfade: 0.5,
  positionX: 0.5,  // Image pan X (0=left, 0.5=center, 1=right)
  positionY: 0.5,  // Image pan Y (0=top, 0.5=center, 1=bottom)
  scaleA: 1.0,     // Deck A zoom (0.5=50%, 1.0=100%, 2.0=200%)
  scaleB: 1.0,     // Deck B zoom
  scratch: 0,
  glitch: 0,
  freeze: false,
  snapshot: 0,     // Increments on each snapshot
  playSnapshot: 0, // Increments on PLAY button for AI remix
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
      const controlCount = Object.keys(mapping.controls).length;
      logger.info(`Loaded mapping: ${controlCount} controls from ${mapping.device || "unknown device"}`);
      
      // Log all control names for debugging
      const controlNames = Object.values(mapping.controls).map(c => c.name);
      logger.debug(`Control names: ${controlNames.join(", ")}`);
    } catch (e) {
      logger.error(`Failed to parse mapping file: ${e.message}`);
    }
  } else {
    logger.warn("No mapping file found at " + MAPPING_FILE);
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
      const lookupKey = `${ctrl.channel}_${ctrl.controller}`;
      ccLookup[lookupKey] = name;
      logger.debug(`CC Mapping: ch${ctrl.channel} ctrl${ctrl.controller} → ${name}`);
    } else if (ctrl.type === "noteon") {
      const lookupKey = `${ctrl.channel}_${ctrl.note}`;
      noteLookup[lookupKey] = name;
      logger.debug(`Note Mapping: ch${ctrl.channel} note${ctrl.note} → ${name}`);
    }
  }
  
  logger.info(`Built lookup: ${Object.keys(ccLookup).length} CC, ${Object.keys(noteLookup).length} Notes`);
  return { ccLookup, noteLookup };
}

let { ccLookup, noteLookup } = buildLookup();

// ─────────────────────────────────────────────────────────────────────────────
// WebSocket Server
// ─────────────────────────────────────────────────────────────────────────────

const wss = new WebSocketServer({ port: WS_PORT });
let clientCount = 0;

function broadcast() {
  const msg = JSON.stringify({ t: Date.now(), state });
  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(msg);
    }
  });
}

wss.on("connection", (ws) => {
  clientCount++;
  logger.info(`WebSocket client connected (total: ${clientCount})`);
  ws.send(JSON.stringify({ t: Date.now(), state }));
  
  ws.on("close", () => {
    clientCount--;
    logger.info(`WebSocket client disconnected (total: ${clientCount})`);
  });
});

logger.info(`WebSocket server running on ws://localhost:${WS_PORT}`);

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

  logger.info(`✓ Connected to MIDI device: ${name}`);

  // Control Change (knobs/faders)
  activeInput.on("cc", (msg) => {
    const key = `${msg.channel}_${msg.controller}`;
    const name = ccLookup[key];
    const v = clamp01(msg.value / 127);

    // Log every CC event
    logger.debug(`CC: ch${msg.channel} ctrl${msg.controller} val=${msg.value} (${v.toFixed(3)}) → ${name || "UNMAPPED"}`);

    // Map known controls to state
    if (name?.includes("STYLE")) {
      targets.style = v;
      logger.info(`STYLE → ${v.toFixed(3)}`);
    }
    else if (name?.includes("EMOTION")) {
      targets.emotion = v;
      logger.info(`EMOTION → ${v.toFixed(3)}`);
    }
    else if (name?.includes("DETAIL")) {
      targets.detail = v;
      logger.info(`DETAIL → ${v.toFixed(3)}`);
    }
    else if (name?.includes("CROSS") || name?.includes("FADE")) {
      targets.crossfade = v;
      logger.info(`CROSSFADE → ${v.toFixed(3)}`);
    }
    else if (name === "JOG_A") {
      // Jog wheel A = Position X (relative mode: val<64 = CW, val>=64 = CCW)
      const delta = msg.value < 64 ? msg.value : msg.value - 128;
      targets.positionX = clamp01(targets.positionX + delta * 0.008);
      logger.info(`POSITION_X → ${targets.positionX.toFixed(3)} (delta: ${delta})`);
    }
    else if (name === "JOG_B") {
      // Jog wheel B = Position Y (relative mode)
      const delta = msg.value < 64 ? msg.value : msg.value - 128;
      targets.positionY = clamp01(targets.positionY + delta * 0.008);
      logger.info(`POSITION_Y → ${targets.positionY.toFixed(3)} (delta: ${delta})`);
    }
    else if (name === "SCALE_A") {
      // Volume A = Scale for Deck A (0.5x to 2.0x range)
      targets.scaleA = 0.5 + v * 1.5;
      logger.info(`SCALE_A → ${targets.scaleA.toFixed(3)}`);
    }
    else if (name === "SCALE_B") {
      // Volume B = Scale for Deck B (0.5x to 2.0x range)
      targets.scaleB = 0.5 + v * 1.5;
      logger.info(`SCALE_B → ${targets.scaleB.toFixed(3)}`);
    }
    else if (name?.includes("SCRATCH")) {
      // Global scratch control adds impulse
      const impulse = Math.abs(v - 0.5) * 2;
      targets.scratch = clamp01(targets.scratch + impulse * 0.3);
      logger.info(`SCRATCH impulse → ${targets.scratch.toFixed(3)}`);
    }
  });

  // Note On (pads/buttons)
  activeInput.on("noteon", (msg) => {
    if (msg.velocity === 0) return;
    
    const key = `${msg.channel}_${msg.note}`;
    const name = noteLookup[key];

    // Log every note event
    logger.debug(`NOTE ON: ch${msg.channel} note${msg.note} vel=${msg.velocity} → ${name || "UNMAPPED"}`);

    if (name?.includes("FREEZE")) {
      state.freeze = !state.freeze;
      logger.info(`FREEZE toggled → ${state.freeze}`);
      broadcast();
    } else if (name?.includes("GLITCH")) {
      state.glitch = 1;
      logger.info(`GLITCH triggered`);
    } else if (name?.includes("SNAPSHOT") || name?.includes("SNAP")) {
      state.snapshot++;
      logger.info(`SNAPSHOT triggered (count: ${state.snapshot})`);
      broadcast();
    } else if (name?.includes("NEXT") && name?.includes("A")) {
      state.nextA++;
      logger.info(`NEXT_A triggered (count: ${state.nextA})`);
      broadcast();
    } else if (name?.includes("NEXT") && name?.includes("B")) {
      state.nextB++;
      logger.info(`NEXT_B triggered (count: ${state.nextB})`);
      broadcast();
    } else if (name?.includes("PLAY")) {
      state.playSnapshot++;
      logger.info(`PLAY pressed - triggering AI remix (count: ${state.playSnapshot})`);
      broadcast();
    }
  });

  // Note Off
  activeInput.on("noteoff", (msg) => {
    logger.debug(`NOTE OFF: ch${msg.channel} note${msg.note}`);
  });
}

function detach() {
  if (!activeInput) return;
  logger.warn(`Disconnected from MIDI device: ${activeName}`);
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
      logger.info(`Available MIDI devices: ${inputs.join(", ")}`);
    } else {
      logger.warn("No MIDI devices found");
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

let frameCount = 0;
setInterval(() => {
  // Smooth continuous values
  state.style = lerp(state.style, targets.style, SMOOTH);
  state.emotion = lerp(state.emotion, targets.emotion, SMOOTH);
  state.detail = lerp(state.detail, targets.detail, SMOOTH);
  state.crossfade = lerp(state.crossfade, targets.crossfade, SMOOTH);
  state.positionX = lerp(state.positionX, targets.positionX, SMOOTH);
  state.positionY = lerp(state.positionY, targets.positionY, SMOOTH);
  state.scaleA = lerp(state.scaleA, targets.scaleA, SMOOTH);
  state.scaleB = lerp(state.scaleB, targets.scaleB, SMOOTH);

  // Decay impulses
  state.scratch = lerp(state.scratch, 0, 0.15);
  state.glitch = lerp(state.glitch, 0, 0.25);

  broadcast();
  
  // Log state periodically (every 5 seconds)
  frameCount++;
  if (frameCount % 300 === 0) {
    logger.debug(`State: style=${state.style.toFixed(2)} emotion=${state.emotion.toFixed(2)} detail=${state.detail.toFixed(2)} posX=${state.positionX.toFixed(2)} posY=${state.positionY.toFixed(2)} scaleA=${state.scaleA.toFixed(2)} scaleB=${state.scaleB.toFixed(2)} xfade=${state.crossfade.toFixed(2)} connected=${state.connected}`);
  }
}, 16); // ~60fps

logger.info("MIDI Bridge ready, waiting for controller...");
