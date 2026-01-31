"use client";

import { useMidiStore } from "./midiStore";

export function MixerHUD() {
  const style = useMidiStore((s) => s.style);
  const emotion = useMidiStore((s) => s.emotion);
  const detail = useMidiStore((s) => s.detail);
  const motion = useMidiStore((s) => s.motion);
  const crossfade = useMidiStore((s) => s.crossfade);

  const setStyle = useMidiStore((s) => s.setStyle);
  const setEmotion = useMidiStore((s) => s.setEmotion);
  const setDetail = useMidiStore((s) => s.setDetail);
  const setMotion = useMidiStore((s) => s.setMotion);
  const setCrossfade = useMidiStore((s) => s.setCrossfade);

  return (
    <div className="h-full flex flex-col p-4 gap-4">
      <h2 className="text-xs font-semibold text-white/50 uppercase tracking-wider">
        Mixer
      </h2>

      <div className="flex-1 flex flex-col gap-5">
        <Slider
          label="STYLE"
          value={style}
          onChange={setStyle}
          leftLabel="ANIME"
          rightLabel="SKETCH"
          color="amber"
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
          label="DETAIL"
          value={detail}
          onChange={setDetail}
          leftLabel="SOFT"
          rightLabel="SHARP"
          color="cyan"
        />
        <Slider
          label="MOTION"
          value={motion}
          onChange={setMotion}
          leftLabel="STATIC"
          rightLabel="DYNAMIC"
          color="violet"
        />
        <Slider
          label="XFADE"
          value={crossfade}
          onChange={setCrossfade}
          leftLabel="DECK A"
          rightLabel="DECK B"
          color="white"
        />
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
  color: "amber" | "rose" | "cyan" | "violet" | "white";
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
    violet: "bg-violet-500",
    white: "bg-white",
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
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-white/70">{label}</span>
        <span className="text-xs font-mono text-white/50">
          {value.toFixed(2)}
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
          style={{ width: `${value * 100}%` }}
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
