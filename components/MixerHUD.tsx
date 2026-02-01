"use client";

import { useMidiStore } from "./midiStore";

// Get the transformation description based on knob value
// These match the prompt building in snapshot/route.ts
function getStyleForRealism(v: number): string {
  if (v < 0.3) return "PHOTOREALISTIC";
  if (v < 0.5) return "REALISTIC";
  if (v < 0.7) return "STYLIZED";
  return "SURREAL / FANTASY";
}

function getStyleForMedium(v: number): string {
  if (v < 0.3) return "DIGITAL / CLEAN";
  if (v < 0.5) return "POLISHED";
  if (v < 0.7) return "PAINTERLY";
  return "OIL PAINTING";
}

function getStyleForEmotion(v: number): string {
  if (v < 0.3) return "PEACEFUL";
  if (v < 0.5) return "CALM";
  if (v < 0.7) return "DYNAMIC";
  return "DRAMATIC";
}

function getStyleForEra(v: number): string {
  if (v < 0.3) return "VINTAGE / RETRO";
  if (v < 0.5) return "CLASSIC";
  if (v < 0.7) return "CONTEMPORARY";
  return "CYBERPUNK / FUTURE";
}

function getStyleForPerspective(v: number): string {
  if (v < 0.3) return "CLOSE-UP / MACRO";
  if (v < 0.5) return "MEDIUM SHOT";
  if (v < 0.7) return "WIDE SHOT";
  return "PANORAMIC";
}

function getStyleForDepth(v: number): string {
  if (v < 0.3) return "FLAT / 2D";
  if (v < 0.5) return "SUBTLE DEPTH";
  if (v < 0.7) return "3D PERSPECTIVE";
  return "DEEP LAYERS";
}

function getStyleForAtmosphere(v: number): string {
  if (v < 0.3) return "MINIMALIST";
  if (v < 0.5) return "CLEAN";
  if (v < 0.7) return "DETAILED";
  return "COMPLEX / BUSY";
}

function getStyleForComposition(v: number): string {
  if (v < 0.3) return "CENTERED";
  if (v < 0.5) return "BALANCED";
  if (v < 0.7) return "RULE OF THIRDS";
  return "DYNAMIC / ASYMMETRIC";
}

function getStyleForStyle(v: number): string {
  if (v < 0.25) return "SKETCH";
  if (v < 0.5) return "DRAWING";
  if (v < 0.75) return "CARTOON";
  return "ANIME";
}

export function MixerHUD() {
  // AI Style knobs (these affect the style transfer)
  const realism = useMidiStore((s) => s.realism);
  const medium = useMidiStore((s) => s.medium);
  const emotion = useMidiStore((s) => s.emotion);
  const era = useMidiStore((s) => s.era);

  // Other controls (not used for style but available)
  const lighting = useMidiStore((s) => s.lighting);
  const style = useMidiStore((s) => s.style);
  const color = useMidiStore((s) => s.color);
  const texture = useMidiStore((s) => s.texture);
  
  // New scene controls
  const perspective = useMidiStore((s) => s.perspective);
  const depth = useMidiStore((s) => s.depth);
  const atmosphere = useMidiStore((s) => s.atmosphere);
  const composition = useMidiStore((s) => s.composition);

  // Mixer controls
  const crossfade = useMidiStore((s) => s.crossfade);
  const positionAX = useMidiStore((s) => s.positionAX);
  const positionAY = useMidiStore((s) => s.positionAY);
  const positionBX = useMidiStore((s) => s.positionBX);
  const positionBY = useMidiStore((s) => s.positionBY);
  const positionDeck = useMidiStore((s) => s.positionDeck);
  const scaleA = useMidiStore((s) => s.scaleA);
  const scaleB = useMidiStore((s) => s.scaleB);
  const filterA = useMidiStore((s) => s.filterA);
  const filterB = useMidiStore((s) => s.filterB);

  // Setters
  const setRealism = useMidiStore((s) => s.setRealism);
  const setMedium = useMidiStore((s) => s.setMedium);
  const setEmotion = useMidiStore((s) => s.setEmotion);
  const setEra = useMidiStore((s) => s.setEra);
  const setLighting = useMidiStore((s) => s.setLighting);
  const setStyle = useMidiStore((s) => s.setStyle);
  const setColor = useMidiStore((s) => s.setColor);
  const setTexture = useMidiStore((s) => s.setTexture);
  const setPerspective = useMidiStore((s) => s.setPerspective);
  const setDepth = useMidiStore((s) => s.setDepth);
  const setAtmosphere = useMidiStore((s) => s.setAtmosphere);
  const setComposition = useMidiStore((s) => s.setComposition);
  const setCrossfade = useMidiStore((s) => s.setCrossfade);
  const setPositionAX = useMidiStore((s) => s.setPositionAX);
  const setPositionAY = useMidiStore((s) => s.setPositionAY);
  const setPositionBX = useMidiStore((s) => s.setPositionBX);
  const setPositionBY = useMidiStore((s) => s.setPositionBY);
  const setScaleA = useMidiStore((s) => s.setScaleA);
  const setScaleB = useMidiStore((s) => s.setScaleB);
  const setFilterA = useMidiStore((s) => s.setFilterA);
  const setFilterB = useMidiStore((s) => s.setFilterB);

  return (
    <div className="h-full flex flex-col p-3 gap-3 overflow-y-auto">
      {/* Deck A FX - Left Side Knobs (top to bottom) */}
      <Section title="Deck A FX">
        <Slider
          label="LIGHTING"
          value={lighting}
          onChange={setLighting}
          leftLabel="DARK"
          rightLabel="BRIGHT"
          color="cyan"
        />
        <StyleSlider
          label="REALISM"
          value={realism}
          onChange={setRealism}
          leftLabel="PHOTO"
          rightLabel="SURREAL"
          activeStyle={getStyleForRealism(realism)}
          color="cyan"
        />
        <StyleSlider
          label="MEDIUM"
          value={medium}
          onChange={setMedium}
          leftLabel="DIGITAL"
          rightLabel="PAINTED"
          activeStyle={getStyleForMedium(medium)}
          color="cyan"
        />
        <StyleSlider
          label="STYLE"
          value={style}
          onChange={setStyle}
          leftLabel="SKETCH"
          rightLabel="ANIME"
          activeStyle={getStyleForStyle(style)}
          color="cyan"
        />
      </Section>

      {/* Deck B FX - Right Side Knobs (top to bottom) */}
      <Section title="Deck B FX">
        <StyleSlider
          label="ERA"
          value={era}
          onChange={setEra}
          leftLabel="RETRO"
          rightLabel="FUTURE"
          activeStyle={getStyleForEra(era)}
          color="rose"
        />
        <StyleSlider
          label="MOOD"
          value={emotion}
          onChange={setEmotion}
          leftLabel="CALM"
          rightLabel="INTENSE"
          activeStyle={getStyleForEmotion(emotion)}
          color="rose"
        />
        <Slider
          label="COLOR"
          value={color}
          onChange={setColor}
          leftLabel="MUTED"
          rightLabel="VIBRANT"
          color="rose"
        />
        <Slider
          label="TEXTURE"
          value={texture}
          onChange={setTexture}
          leftLabel="SMOOTH"
          rightLabel="GRITTY"
          color="rose"
        />
      </Section>

      {/* Scene FX - New prompt parameters */}
      <Section title="Scene FX">
        <StyleSlider
          label="PERSPECTIVE"
          value={perspective}
          onChange={setPerspective}
          leftLabel="CLOSE"
          rightLabel="WIDE"
          activeStyle={getStyleForPerspective(perspective)}
          color="purple"
        />
        <StyleSlider
          label="DEPTH"
          value={depth}
          onChange={setDepth}
          leftLabel="FLAT"
          rightLabel="3D"
          activeStyle={getStyleForDepth(depth)}
          color="purple"
        />
        <StyleSlider
          label="ATMOSPHERE"
          value={atmosphere}
          onChange={setAtmosphere}
          leftLabel="MINIMAL"
          rightLabel="COMPLEX"
          activeStyle={getStyleForAtmosphere(atmosphere)}
          color="purple"
        />
        <StyleSlider
          label="COMPOSITION"
          value={composition}
          onChange={setComposition}
          leftLabel="CENTERED"
          rightLabel="DYNAMIC"
          activeStyle={getStyleForComposition(composition)}
          color="purple"
        />
      </Section>

      {/* Mixer Controls */}
      <Section title="Mixer">
        <Slider
          label="CROSSFADE"
          value={crossfade}
          onChange={setCrossfade}
          leftLabel="A"
          rightLabel="B"
          color="white"
        />
        {/* Deck A Position */}
        <div className={`rounded p-1 ${positionDeck === "A" ? "bg-cyan-500/20 ring-1 ring-cyan-500" : ""}`}>
          <Slider
            label="A PAN X"
            value={positionAX}
            onChange={setPositionAX}
            leftLabel="LEFT"
            rightLabel="RIGHT"
            color="cyan"
          />
          <Slider
            label="A PAN Y"
            value={positionAY}
            onChange={setPositionAY}
            leftLabel="UP"
            rightLabel="DOWN"
            color="cyan"
          />
        </div>
        {/* Deck B Position */}
        <div className={`rounded p-1 ${positionDeck === "B" ? "bg-rose-500/20 ring-1 ring-rose-500" : ""}`}>
          <Slider
            label="B PAN X"
            value={positionBX}
            onChange={setPositionBX}
            leftLabel="LEFT"
            rightLabel="RIGHT"
            color="rose"
          />
          <Slider
            label="B PAN Y"
            value={positionBY}
            onChange={setPositionBY}
            leftLabel="UP"
            rightLabel="DOWN"
            color="rose"
          />
        </div>
        <Slider
          label="ZOOM A"
          value={(scaleA - 0.5) / 1.5}
          onChange={(v) => setScaleA(0.5 + v * 1.5)}
          leftLabel="0.5x"
          rightLabel="2.0x"
          color="purple"
        />
        <Slider
          label="ZOOM B"
          value={(scaleB - 0.5) / 1.5}
          onChange={(v) => setScaleB(0.5 + v * 1.5)}
          leftLabel="0.5x"
          rightLabel="2.0x"
          color="purple"
        />
        <Slider
          label="FILTER A → PERSPECTIVE"
          value={filterA}
          onChange={(v) => { setFilterA(v); setPerspective(v); }}
          leftLabel="CLOSE"
          rightLabel="WIDE"
          color="purple"
        />
        <Slider
          label="FILTER B → DEPTH"
          value={filterB}
          onChange={(v) => { setFilterB(v); setDepth(v); }}
          leftLabel="FLAT"
          rightLabel="3D"
          color="purple"
        />
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h2 className="text-[10px] font-semibold text-white/40 uppercase tracking-wider">
        {title}
      </h2>
      <div className="flex flex-col gap-3">
        {children}
      </div>
    </div>
  );
}

interface SliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  leftLabel: string;
  rightLabel: string;
  color: "amber" | "rose" | "cyan" | "green" | "white" | "purple";
}

interface StyleSliderProps extends SliderProps {
  activeStyle: string;
}

const colorClasses = {
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  cyan: "bg-cyan-500",
  green: "bg-green-500",
  white: "bg-white",
  purple: "bg-purple-500",
};

const textColorClasses = {
  amber: "text-amber-400",
  rose: "text-rose-400",
  cyan: "text-cyan-400",
  green: "text-green-400",
  white: "text-white",
  purple: "text-purple-400",
};

function useSliderDrag(onChange: (value: number) => void) {
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const updateValue = (clientX: number) => {
      const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
      onChange(x / rect.width);
    };

    updateValue(e.clientX);

    const handleMouseMove = (e: MouseEvent) => {
      updateValue(e.clientX);
    };

    const handleMouseUp = () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  return handleMouseDown;
}

// Style Slider with prominent active style display
function StyleSlider({
  label,
  value,
  onChange,
  leftLabel,
  rightLabel,
  activeStyle,
  color,
}: StyleSliderProps) {
  const handleMouseDown = useSliderDrag(onChange);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-white/70">{label}</span>
        <span className={`text-xs font-bold ${textColorClasses[color]}`}>
          {activeStyle}
        </span>
      </div>

      {/* Slider track */}
      <div
        className="h-3 bg-white/10 rounded-full cursor-pointer relative overflow-hidden"
        onMouseDown={handleMouseDown}
      >
        {/* Filled portion */}
        <div
          className={`absolute inset-y-0 left-0 ${colorClasses[color]} rounded-full transition-all duration-75`}
          style={{ width: `${(value ?? 0) * 100}%` }}
        />
        {/* Position markers */}
        <div className="absolute inset-y-0 left-[25%] w-px bg-white/20" />
        <div className="absolute inset-y-0 left-[40%] w-px bg-white/10" />
        <div className="absolute inset-y-0 left-1/2 w-px bg-white/30" />
        <div className="absolute inset-y-0 left-[60%] w-px bg-white/10" />
        <div className="absolute inset-y-0 left-[75%] w-px bg-white/20" />
      </div>

      {/* Labels */}
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-white/40">{leftLabel}</span>
        <span className="text-[10px] text-white/40">{rightLabel}</span>
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  onChange,
  leftLabel,
  rightLabel,
  color,
}: SliderProps) {
  const handleMouseDown = useSliderDrag(onChange);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-white/70">{label}</span>
        <span className="text-xs font-mono text-white/50">
          {(value ?? 0).toFixed(2)}
        </span>
      </div>

      {/* Slider track */}
      <div
        className="h-2 bg-white/10 rounded-full cursor-pointer relative overflow-hidden"
        onMouseDown={handleMouseDown}
      >
        {/* Filled portion */}
        <div
          className={`absolute inset-y-0 left-0 ${colorClasses[color]} rounded-full transition-all duration-75`}
          style={{ width: `${(value ?? 0) * 100}%` }}
        />
        {/* Center marker */}
        <div className="absolute inset-y-0 left-1/2 w-px bg-white/30" />
      </div>

      {/* Labels */}
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-white/40">{leftLabel}</span>
        <span className="text-[10px] text-white/40">{rightLabel}</span>
      </div>
    </div>
  );
}
