"use client";

import { useMidiStore } from "./midiStore";

export function MixerHUD() {
  // Deck A knobs (left side - AI prompts)
  const lighting = useMidiStore((s) => s.lighting);
  const realism = useMidiStore((s) => s.realism);
  const medium = useMidiStore((s) => s.medium);
  const detail = useMidiStore((s) => s.detail);

  // Deck B knobs (right side - AI prompts)
  const era = useMidiStore((s) => s.era);
  const emotion = useMidiStore((s) => s.emotion);
  const color = useMidiStore((s) => s.color);
  const texture = useMidiStore((s) => s.texture);

  // Mixer controls
  const crossfade = useMidiStore((s) => s.crossfade);
  const positionX = useMidiStore((s) => s.positionX);
  const positionY = useMidiStore((s) => s.positionY);
  const scaleA = useMidiStore((s) => s.scaleA);
  const scaleB = useMidiStore((s) => s.scaleB);
  const filterA = useMidiStore((s) => s.filterA);
  const filterB = useMidiStore((s) => s.filterB);
  const master = useMidiStore((s) => s.master);
  const headphone = useMidiStore((s) => s.headphone);

  // Setters
  const setLighting = useMidiStore((s) => s.setLighting);
  const setRealism = useMidiStore((s) => s.setRealism);
  const setMedium = useMidiStore((s) => s.setMedium);
  const setDetail = useMidiStore((s) => s.setDetail);
  const setEra = useMidiStore((s) => s.setEra);
  const setEmotion = useMidiStore((s) => s.setEmotion);
  const setColor = useMidiStore((s) => s.setColor);
  const setTexture = useMidiStore((s) => s.setTexture);
  const setCrossfade = useMidiStore((s) => s.setCrossfade);
  const setPositionX = useMidiStore((s) => s.setPositionX);
  const setPositionY = useMidiStore((s) => s.setPositionY);
  const setScaleA = useMidiStore((s) => s.setScaleA);
  const setScaleB = useMidiStore((s) => s.setScaleB);
  const setFilterA = useMidiStore((s) => s.setFilterA);
  const setFilterB = useMidiStore((s) => s.setFilterB);
  const setMaster = useMidiStore((s) => s.setMaster);
  const setHeadphone = useMidiStore((s) => s.setHeadphone);

  return (
    <div className="h-full flex flex-col p-3 gap-3 overflow-y-auto">
      {/* Deck A - Left Side (Bass + 3 knobs) */}
      <Section title="Deck A">
        <Slider
          label="LIGHTING"
          value={lighting}
          onChange={setLighting}
          leftLabel="DARK"
          rightLabel="BRIGHT"
          color="amber"
        />
        <Slider
          label="STYLE"
          value={realism}
          onChange={setRealism}
          leftLabel="PHOTO"
          rightLabel="ABSTRACT"
          color="amber"
        />
        <Slider
          label="DETAIL"
          value={detail}
          onChange={setDetail}
          leftLabel="SOFT"
          rightLabel="SHARP"
          color="amber"
        />
        <Slider
          label="COLOR"
          value={color}
          onChange={setColor}
          leftLabel="MUTED"
          rightLabel="VIBRANT"
          color="amber"
        />
      </Section>

      {/* Deck B - Right Side (Bass + 3 knobs) */}
      <Section title="Deck B">
        <Slider
          label="ERA"
          value={era}
          onChange={setEra}
          leftLabel="VINTAGE"
          rightLabel="FUTURE"
          color="rose"
        />
        <Slider
          label="EMOTION"
          value={emotion}
          onChange={setEmotion}
          leftLabel="CALM"
          rightLabel="CHAOS"
          color="rose"
        />
        <Slider
          label="MEDIUM"
          value={medium}
          onChange={setMedium}
          leftLabel="PHOTO"
          rightLabel="PAINTING"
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
        <Slider
          label="PAN X"
          value={positionX}
          onChange={setPositionX}
          leftLabel="LEFT"
          rightLabel="RIGHT"
          color="cyan"
        />
        <Slider
          label="PAN Y"
          value={positionY}
          onChange={setPositionY}
          leftLabel="UP"
          rightLabel="DOWN"
          color="cyan"
        />
        <Slider
          label="SCALE A"
          value={(scaleA - 0.5) / 1.5}
          onChange={(v) => setScaleA(0.5 + v * 1.5)}
          leftLabel="0.5x"
          rightLabel="2.0x"
          color="green"
        />
        <Slider
          label="SCALE B"
          value={(scaleB - 0.5) / 1.5}
          onChange={(v) => setScaleB(0.5 + v * 1.5)}
          leftLabel="0.5x"
          rightLabel="2.0x"
          color="green"
        />
        <Slider
          label="FILTER A"
          value={filterA}
          onChange={setFilterA}
          leftLabel="LO"
          rightLabel="HI"
          color="purple"
        />
        <Slider
          label="FILTER B"
          value={filterB}
          onChange={setFilterB}
          leftLabel="LO"
          rightLabel="HI"
          color="purple"
        />
        <Slider
          label="MASTER"
          value={master}
          onChange={setMaster}
          leftLabel="MIN"
          rightLabel="MAX"
          color="white"
        />
        <Slider
          label="HEADPHONE"
          value={headphone}
          onChange={setHeadphone}
          leftLabel="CUE"
          rightLabel="MIX"
          color="white"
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

function Slider({
  label,
  value,
  onChange,
  leftLabel,
  rightLabel,
  color,
}: SliderProps) {
  const colorClasses = {
    amber: "bg-amber-500",
    rose: "bg-rose-500",
    cyan: "bg-cyan-500",
    green: "bg-green-500",
    white: "bg-white",
    purple: "bg-purple-500",
  };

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
