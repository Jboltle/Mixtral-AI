import { create } from "zustand";

export interface MidiState {
  // Connection
  connected: boolean;
  deviceName: string;

  // Prompt controls (0.0 - 1.0)
  realism: number;     // 0=photorealistic, 1=abstract
  medium: number;      // 0=photography, 1=painting
  emotion: number;     // 0=calm, 1=chaotic
  style: number;       // 0=sketch, 0.33=drawing, 0.66=cartoon, 1=anime
  lighting: number;    // 0=dark/moody, 1=bright/sunny
  color: number;       // 0=muted, 1=vibrant
  texture: number;     // 0=smooth, 1=gritty
  era: number;         // 0=vintage, 1=futuristic
  // New prompt controls
  perspective: number; // 0=close-up/macro, 1=wide/panoramic
  depth: number;       // 0=flat/2D, 1=deep 3D perspective
  atmosphere: number;  // 0=minimal/clean, 1=busy/complex
  composition: number; // 0=centered/symmetrical, 1=dynamic/asymmetric

  // Mixer controls
  crossfade: number;
  positionAX: number;  // Deck A pan X (0=left, 0.5=center, 1=right)
  positionAY: number;  // Deck A pan Y (0=top, 0.5=center, 1=bottom)
  positionBX: number;  // Deck B pan X
  positionBY: number;  // Deck B pan Y
  positionDeck: "A" | "B";  // Which deck jog wheels control
  scaleA: number;      // Deck A zoom (0.5-2.0)
  scaleB: number;      // Deck B zoom (0.5-2.0)
  filterA: number;     // Deck A filter
  filterB: number;     // Deck B filter
  master: number;      // Master volume
  headphone: number;   // Headphone mix
  scratch: number;
  glitch: number;

  // Discrete state
  freeze: boolean;
  snapshot: number;
  playSnapshot: number;  // Increments when PLAY button triggers AI remix
  nextA: number;
  nextB: number;
  
  // Browse controls
  browseIndex: number;   // Current browse selection index from MIDI knob
  loadA: number;         // Increments on SHIFT_A to load to Deck A
  loadB: number;         // Increments on SHIFT_B to load to Deck B
  browseToggle: number;  // Increments on MODE to enter/exit browse levels

  // AI Remix state
  lastRemixUrl: string;

  // Loaded assets
  activeClipA: string;
  activeClipB: string;
  thumbnailA: string;   // Thumbnail URL for Deck A header preview
  thumbnailB: string;   // Thumbnail URL for Deck B header preview
  isLoadedA: boolean;   // Texture successfully loaded for Deck A
  isLoadedB: boolean;   // Texture successfully loaded for Deck B

  // UI state
  browseOpen: boolean;
  targetDeck: "A" | "B";
  processing: boolean;
  remixModalOpen: boolean;

  // Actions
  setConnected: (connected: boolean, deviceName?: string) => void;
  updateFromMidi: (data: Partial<MidiState>) => void;
  setBrowseOpen: (open: boolean) => void;
  setTargetDeck: (deck: "A" | "B") => void;
  setActiveClip: (deck: "A" | "B", clip: string) => void;
  setActiveClipWithThumbnail: (deck: "A" | "B", url: string, thumbnail: string) => void;
  setIsLoaded: (deck: "A" | "B", loaded: boolean) => void;
  setProcessing: (processing: boolean) => void;
  setRemixModalOpen: (open: boolean) => void;
  triggerFreeze: () => void;
  triggerGlitch: () => void;
  triggerSnapshot: () => void;
  setLastRemixUrl: (url: string) => void;

  // Mouse control (fallback when no MIDI)
  setRealism: (value: number) => void;
  setMedium: (value: number) => void;
  setEmotion: (value: number) => void;
  setStyle: (value: number) => void;
  setLighting: (value: number) => void;
  setColor: (value: number) => void;
  setTexture: (value: number) => void;
  setEra: (value: number) => void;
  setPerspective: (value: number) => void;
  setDepth: (value: number) => void;
  setAtmosphere: (value: number) => void;
  setComposition: (value: number) => void;
  setCrossfade: (value: number) => void;
  setPositionAX: (value: number) => void;
  setPositionAY: (value: number) => void;
  setPositionBX: (value: number) => void;
  setPositionBY: (value: number) => void;
  setPositionDeck: (deck: "A" | "B") => void;
  setScaleA: (value: number) => void;
  setScaleB: (value: number) => void;
  setFilterA: (value: number) => void;
  setFilterB: (value: number) => void;
  setMaster: (value: number) => void;
  setHeadphone: (value: number) => void;
}

export const useMidiStore = create<MidiState>((set, get) => ({
  // Initial state
  connected: false,
  deviceName: "",

  // Prompt controls
  realism: 0.5,
  medium: 0.5,
  emotion: 0.5,
  style: 0.5,
  lighting: 0.5,
  color: 0.5,
  texture: 0.5,
  era: 0.5,
  perspective: 0.5,
  depth: 0.5,
  atmosphere: 0.5,
  composition: 0.5,

  // Mixer controls
  crossfade: 0.5,
  positionAX: 0.5,
  positionAY: 0.5,
  positionBX: 0.5,
  positionBY: 0.5,
  positionDeck: "A",
  scaleA: 1.0,
  scaleB: 1.0,
  filterA: 0.5,
  filterB: 0.5,
  master: 0.5,
  headphone: 0.5,
  scratch: 0,
  glitch: 0,

  freeze: false,
  snapshot: 0,
  playSnapshot: 0,
  nextA: 0,
  nextB: 0,
  
  browseIndex: 0,
  loadA: 0,
  loadB: 0,
  browseToggle: 0,

  lastRemixUrl: "",

  activeClipA: "",
  activeClipB: "",
  thumbnailA: "",
  thumbnailB: "",
  isLoadedA: false,
  isLoadedB: false,

  browseOpen: false,
  targetDeck: "A",
  processing: false,
  remixModalOpen: false,

  // Actions
  setConnected: (connected, deviceName = "") =>
    set({ connected, deviceName }),

  updateFromMidi: (data) =>
    set((state) => {
      const newState = { ...state, ...data };
      // Sync MIDI controls to scene parameters
      // filterA → perspective, filterB → depth
      if (data.filterA !== undefined) {
        newState.perspective = data.filterA;
      }
      if (data.filterB !== undefined) {
        newState.depth = data.filterB;
      }
      // master → atmosphere, scratch → composition
      if (data.master !== undefined) {
        newState.atmosphere = data.master;
      }
      if (data.scratch !== undefined) {
        newState.composition = data.scratch;
      }
      return newState;
    }),

  setBrowseOpen: (browseOpen) =>
    set({ browseOpen }),

  setTargetDeck: (targetDeck) =>
    set({ targetDeck }),

  setActiveClip: (deck, clip) =>
    set(deck === "A" 
      ? { activeClipA: clip, isLoadedA: false } 
      : { activeClipB: clip, isLoadedB: false }),

  setActiveClipWithThumbnail: (deck, url, thumbnail) =>
    set(deck === "A"
      ? { activeClipA: url, thumbnailA: thumbnail, isLoadedA: false }
      : { activeClipB: url, thumbnailB: thumbnail, isLoadedB: false }),

  setIsLoaded: (deck, loaded) =>
    set(deck === "A" ? { isLoadedA: loaded } : { isLoadedB: loaded }),

  setProcessing: (processing) =>
    set({ processing }),

  setRemixModalOpen: (remixModalOpen) =>
    set({ remixModalOpen }),

  triggerFreeze: () =>
    set((state) => ({ freeze: !state.freeze })),

  triggerGlitch: () =>
    set({ glitch: 1 }),

  triggerSnapshot: () =>
    set((state) => ({ snapshot: state.snapshot + 1 })),

  setLastRemixUrl: (lastRemixUrl) =>
    set({ lastRemixUrl }),

  // Mouse controls
  setRealism: (realism) => set({ realism }),
  setMedium: (medium) => set({ medium }),
  setEmotion: (emotion) => set({ emotion }),
  setStyle: (style) => set({ style }),
  setLighting: (lighting) => set({ lighting }),
  setColor: (color) => set({ color }),
  setTexture: (texture) => set({ texture }),
  setEra: (era) => set({ era }),
  setPerspective: (perspective) => set({ perspective }),
  setDepth: (depth) => set({ depth }),
  setAtmosphere: (atmosphere) => set({ atmosphere }),
  setComposition: (composition) => set({ composition }),
  setCrossfade: (crossfade) => set({ crossfade }),
  setPositionAX: (positionAX) => set({ positionAX }),
  setPositionAY: (positionAY) => set({ positionAY }),
  setPositionBX: (positionBX) => set({ positionBX }),
  setPositionBY: (positionBY) => set({ positionBY }),
  setPositionDeck: (positionDeck) => set({ positionDeck }),
  setScaleA: (scaleA) => set({ scaleA }),
  setScaleB: (scaleB) => set({ scaleB }),
  setFilterA: (filterA) => set({ filterA }),
  setFilterB: (filterB) => set({ filterB }),
  setMaster: (master) => set({ master }),
  setHeadphone: (headphone) => set({ headphone }),
}));
