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
  // Prompt controls (0-1)
  realism: 0.5,    // 0=photorealistic, 1=abstract
  medium: 0.5,     // 0=photography, 1=painting
  emotion: 0.5,    // 0=calm, 1=chaotic
  style: 0.5,      // 0=sketch, 0.33=drawing, 0.66=cartoon, 1=anime
  lighting: 0.5,   // 0=dark/moody, 1=bright/sunny
  color: 0.5,      // 0=muted, 1=vibrant
  texture: 0.5,    // 0=smooth, 1=gritty
  era: 0.5,        // 0=vintage, 1=futuristic
  // Mixer controls
  crossfade: 0.5,
  // Deck A position
  positionAX: 0.5,  // Deck A pan X (0=left, 0.5=center, 1=right)
  positionAY: 0.5,  // Deck A pan Y (0=top, 0.5=center, 1=bottom)
  // Deck B position
  positionBX: 0.5,  // Deck B pan X
  positionBY: 0.5,  // Deck B pan Y
  // Which deck jog wheels control ("A" or "B")
  positionDeck: "A",
  scaleA: 1.0,     // Deck A zoom (0.5=50%, 1.0=100%, 2.0=200%)
  scaleB: 1.0,     // Deck B zoom
  filterA: 0.5,    // Deck A filter
  filterB: 0.5,    // Deck B filter
  master: 0.5,     // Master volume
  headphone: 0.5,  // Headphone mix
  scratch: 0,
  glitch: 0,
  freeze: false,
  snapshot: 0,     // Increments on each snapshot
  playSnapshot: 0, // Increments on PLAY button for AI remix
  nextA: 0,        // Increments on next clip A
  nextB: 0,        // Increments on next clip B
  // Browse controls
  browseIndex: 0,  // Current browse selection index (increments/decrements with knob)
  loadA: 0,        // Increments on SHIFT_A to load to Deck A
  loadB: 0,        // Increments on SHIFT_B to load to Deck B
  browseToggle: 0, // Increments on MODE to toggle browse modal / enter-exit levels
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
    if (name === "REALISM") {
      targets.realism = v;
      logger.info(`REALISM → ${v.toFixed(3)}`);
    }
    else if (name === "MEDIUM") {
      targets.medium = v;
      logger.info(`MEDIUM → ${v.toFixed(3)}`);
    }
    else if (name?.includes("EMOTION")) {
      targets.emotion = v;
      logger.info(`EMOTION → ${v.toFixed(3)}`);
    }
    else if (name === "DETAIL") {
      targets.style = v;
      logger.info(`DETAIL → ${v.toFixed(3)}`);
    }
    else if (name?.includes("CROSS") || name?.includes("FADE")) {
      targets.crossfade = v;
      logger.info(`CROSSFADE → ${v.toFixed(3)}`);
    }
    else if (name === "JOG_A") {
      // Jog wheel A = Position X for selected deck (relative mode: val<64 = CW, val>=64 = CCW)
      const delta = msg.value < 64 ? msg.value : msg.value - 128;
      if (state.positionDeck === "A") {
        targets.positionAX = clamp01(targets.positionAX + delta * 0.008);
        logger.info(`DECK_A POSITION_X → ${targets.positionAX.toFixed(3)} (delta: ${delta})`);
      } else {
        targets.positionBX = clamp01(targets.positionBX + delta * 0.008);
        logger.info(`DECK_B POSITION_X → ${targets.positionBX.toFixed(3)} (delta: ${delta})`);
      }
    }
    else if (name === "JOG_B") {
      // Jog wheel B = Position Y for selected deck (relative mode)
      const delta = msg.value < 64 ? msg.value : msg.value - 128;
      if (state.positionDeck === "A") {
        targets.positionAY = clamp01(targets.positionAY + delta * 0.008);
        logger.info(`DECK_A POSITION_Y → ${targets.positionAY.toFixed(3)} (delta: ${delta})`);
      } else {
        targets.positionBY = clamp01(targets.positionBY + delta * 0.008);
        logger.info(`DECK_B POSITION_Y → ${targets.positionBY.toFixed(3)} (delta: ${delta})`);
      }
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
    else if (name === "LIGHTING") {
      targets.lighting = v;
      logger.info(`LIGHTING → ${v.toFixed(3)}`);
    }
    else if (name === "COLOR") {
      targets.color = v;
      logger.info(`COLOR → ${v.toFixed(3)}`);
    }
    else if (name === "TEXTURE") {
      targets.texture = v;
      logger.info(`TEXTURE → ${v.toFixed(3)}`);
    }
    else if (name === "ERA") {
      targets.era = v;
      logger.info(`ERA → ${v.toFixed(3)}`);
    }
    else if (name === "FILTER_A") {
      targets.filterA = v;
      logger.info(`FILTER_A → ${v.toFixed(3)}`);
    }
    else if (name === "FILTER_B") {
      targets.filterB = v;
      logger.info(`FILTER_B → ${v.toFixed(3)}`);
    }
    else if (name === "MASTER") {
      targets.master = v;
      logger.info(`MASTER → ${v.toFixed(3)}`);
    }
    else if (name === "HEADPHONE") {
      targets.headphone = v;
      logger.info(`HEADPHONE → ${v.toFixed(3)}`);
    }
    else if (name?.includes("SCRATCH")) {
      // SCRATCH now controls composition (held value, not impulse)
      targets.scratch = v;
      logger.info(`SCRATCH → composition ${v.toFixed(3)}`);
    }
    else if (name === "BROWSE_KNOB") {
      // Relative encoder: 1 = CW (forward), 127 = CCW (backward)
      const delta = msg.value === 1 ? 1 : msg.value === 127 ? -1 : 0;
      if (delta !== 0) {
        state.browseIndex += delta;
        logger.info(`BROWSE_KNOB → index ${state.browseIndex} (delta: ${delta})`);
        broadcast();
      }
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
    } else if (name === "LOAD_A") {
      state.positionDeck = "A";
      logger.info(`LOAD_A pressed - jog wheels now control DECK A position`);
      broadcast();
    } else if (name === "LOAD_B") {
      state.positionDeck = "B";
      logger.info(`LOAD_B pressed - jog wheels now control DECK B position`);
      broadcast();
    } else if (name === "BROWSE_PUSH" || name === "MODE") {
      state.browseToggle++;
      logger.info(`${name} pressed - toggle browse modal (count: ${state.browseToggle})`);
      broadcast();
    } else if (name === "SHIFT_A") {
      state.loadA++;
      logger.info(`SHIFT_A pressed - load to Deck A (count: ${state.loadA})`);
      broadcast();
    } else if (name === "SHIFT_B") {
      state.loadB++;
      logger.info(`SHIFT_B pressed - load to Deck B (count: ${state.loadB})`);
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
  // Smooth continuous values - prompt controls
  state.realism = lerp(state.realism, targets.realism, SMOOTH);
  state.medium = lerp(state.medium, targets.medium, SMOOTH);
  state.emotion = lerp(state.emotion, targets.emotion, SMOOTH);
  state.style = lerp(state.style, targets.style, SMOOTH);
  state.lighting = lerp(state.lighting, targets.lighting, SMOOTH);
  state.color = lerp(state.color, targets.color, SMOOTH);
  state.texture = lerp(state.texture, targets.texture, SMOOTH);
  state.era = lerp(state.era, targets.era, SMOOTH);
  
  // Smooth continuous values - mixer controls
  state.crossfade = lerp(state.crossfade, targets.crossfade, SMOOTH);
  state.positionAX = lerp(state.positionAX, targets.positionAX, SMOOTH);
  state.positionAY = lerp(state.positionAY, targets.positionAY, SMOOTH);
  state.positionBX = lerp(state.positionBX, targets.positionBX, SMOOTH);
  state.positionBY = lerp(state.positionBY, targets.positionBY, SMOOTH);
  state.scaleA = lerp(state.scaleA, targets.scaleA, SMOOTH);
  state.scaleB = lerp(state.scaleB, targets.scaleB, SMOOTH);
  state.filterA = lerp(state.filterA, targets.filterA, SMOOTH);
  state.filterB = lerp(state.filterB, targets.filterB, SMOOTH);
  state.master = lerp(state.master, targets.master, SMOOTH);
  state.headphone = lerp(state.headphone, targets.headphone, SMOOTH);

  // Smooth scratch (now a held value for composition)
  state.scratch = lerp(state.scratch, targets.scratch, SMOOTH);
  // Decay glitch impulse only
  state.glitch = lerp(state.glitch, 0, 0.25);

  broadcast();
  
  // Log state periodically (every 5 seconds)
  frameCount++;
  if (frameCount % 300 === 0) {
    logger.debug(`State: realism=${state.realism.toFixed(2)} medium=${state.medium.toFixed(2)} emotion=${state.emotion.toFixed(2)} style=${state.style.toFixed(2)} lighting=${state.lighting.toFixed(2)} color=${state.color.toFixed(2)} texture=${state.texture.toFixed(2)} era=${state.era.toFixed(2)} xfade=${state.crossfade.toFixed(2)} connected=${state.connected}`);
  }
}, 16); // ~60fps

logger.info("MIDI Bridge ready, waiting for controller...");
