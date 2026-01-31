import { create } from "zustand";

export interface MidiState {
  // Connection
  connected: boolean;
  deviceName: string;

  // Continuous controls (0.0 - 1.0)
  style: number;
  emotion: number;
  detail: number;
  crossfade: number;
  positionX: number;   // Image pan X (0=left, 0.5=center, 1=right)
  positionY: number;   // Image pan Y (0=top, 0.5=center, 1=bottom)
  scaleA: number;      // Deck A zoom (0.5-2.0)
  scaleB: number;      // Deck B zoom (0.5-2.0)
  scratch: number;
  glitch: number;

  // Discrete state
  freeze: boolean;
  snapshot: number;
  playSnapshot: number;  // Increments when PLAY button triggers AI remix
  nextA: number;
  nextB: number;

  // AI Remix state
  lastRemixUrl: string;

  // Loaded assets
  activeClipA: string;
  activeClipB: string;

  // UI state
  browseOpen: boolean;
  targetDeck: "A" | "B";
  processing: boolean;

  // Actions
  setConnected: (connected: boolean, deviceName?: string) => void;
  updateFromMidi: (data: Partial<MidiState>) => void;
  setBrowseOpen: (open: boolean) => void;
  setTargetDeck: (deck: "A" | "B") => void;
  setActiveClip: (deck: "A" | "B", clip: string) => void;
  setProcessing: (processing: boolean) => void;
  triggerFreeze: () => void;
  triggerGlitch: () => void;
  triggerSnapshot: () => void;
  setLastRemixUrl: (url: string) => void;

  // Mouse control (fallback when no MIDI)
  setStyle: (value: number) => void;
  setEmotion: (value: number) => void;
  setDetail: (value: number) => void;
  setCrossfade: (value: number) => void;
  setPositionX: (value: number) => void;
  setPositionY: (value: number) => void;
  setScaleA: (value: number) => void;
  setScaleB: (value: number) => void;
}

export const useMidiStore = create<MidiState>((set, get) => ({
  // Initial state
  connected: false,
  deviceName: "",

  style: 0.5,
  emotion: 0.5,
  detail: 0.5,
  crossfade: 0.5,
  positionX: 0.5,
  positionY: 0.5,
  scaleA: 1.0,
  scaleB: 1.0,
  scratch: 0,
  glitch: 0,

  freeze: false,
  snapshot: 0,
  playSnapshot: 0,
  nextA: 0,
  nextB: 0,

  lastRemixUrl: "",

  activeClipA: "",
  activeClipB: "",

  browseOpen: false,
  targetDeck: "A",
  processing: false,

  // Actions
  setConnected: (connected, deviceName = "") =>
    set({ connected, deviceName }),

  updateFromMidi: (data) =>
    set((state) => ({ ...state, ...data })),

  setBrowseOpen: (browseOpen) =>
    set({ browseOpen }),

  setTargetDeck: (targetDeck) =>
    set({ targetDeck }),

  setActiveClip: (deck, clip) =>
    set(deck === "A" ? { activeClipA: clip } : { activeClipB: clip }),

  setProcessing: (processing) =>
    set({ processing }),

  triggerFreeze: () =>
    set((state) => ({ freeze: !state.freeze })),

  triggerGlitch: () =>
    set({ glitch: 1 }),

  triggerSnapshot: () =>
    set((state) => ({ snapshot: state.snapshot + 1 })),

  setLastRemixUrl: (lastRemixUrl) =>
    set({ lastRemixUrl }),

  // Mouse controls
  setStyle: (style) => set({ style }),
  setEmotion: (emotion) => set({ emotion }),
  setDetail: (detail) => set({ detail }),
  setCrossfade: (crossfade) => set({ crossfade }),
  setPositionX: (positionX) => set({ positionX }),
  setPositionY: (positionY) => set({ positionY }),
  setScaleA: (scaleA) => set({ scaleA }),
  setScaleB: (scaleB) => set({ scaleB }),
}));
