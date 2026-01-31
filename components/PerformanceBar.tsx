"use client";

import { useMidiStore } from "./midiStore";

export function PerformanceBar() {
  const connected = useMidiStore((s) => s.connected);
  const deviceName = useMidiStore((s) => s.deviceName);
  const freeze = useMidiStore((s) => s.freeze);
  const activeClipA = useMidiStore((s) => s.activeClipA);
  const activeClipB = useMidiStore((s) => s.activeClipB);
  const processing = useMidiStore((s) => s.processing);

  const triggerFreeze = useMidiStore((s) => s.triggerFreeze);
  const triggerGlitch = useMidiStore((s) => s.triggerGlitch);
  const triggerSnapshot = useMidiStore((s) => s.triggerSnapshot);

  return (
    <footer className="h-16 flex-shrink-0 bg-black/80 border-t border-white/10 flex items-center px-4 gap-4">
      {/* Action buttons */}
      <div className="flex items-center gap-2">
        <ActionButton label="SCRATCH" onClick={() => {}} />
        <ActionButton
          label="FREEZE"
          active={freeze}
          onClick={triggerFreeze}
        />
        <ActionButton label="GLITCH" onClick={triggerGlitch} />
        <ActionButton
          label={processing ? "AI..." : "SNAPSHOT"}
          onClick={triggerSnapshot}
          disabled={processing}
          highlight
        />
        <ActionButton label="NEXT A" onClick={() => {}} />
        <ActionButton label="NEXT B" onClick={() => {}} />
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Status */}
      <div className="flex items-center gap-4 text-xs text-white/50">
        {/* Connection status */}
        <div className="flex items-center gap-2">
          <div
            className={`w-2 h-2 rounded-full ${
              connected ? "bg-green-500" : "bg-red-500"
            }`}
          />
          <span>
            {connected ? deviceName || "Connected" : "No MIDI"}
          </span>
        </div>

        {/* Separator */}
        <span className="text-white/20">|</span>

        {/* Current clips */}
        <span>
          A: {activeClipA ? activeClipA.split("/").pop() : "—"}
        </span>
        <span className="text-white/30">↔</span>
        <span>
          B: {activeClipB ? activeClipB.split("/").pop() : "—"}
        </span>
      </div>
    </footer>
  );
}

interface ActionButtonProps {
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  highlight?: boolean;
}

function ActionButton({
  label,
  onClick,
  active = false,
  disabled = false,
  highlight = false,
}: ActionButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        px-4 py-2 rounded font-medium text-sm transition-all
        ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}
        ${
          active
            ? "bg-amber-500 text-black"
            : highlight
            ? "bg-amber-500/20 text-amber-400 border border-amber-500/30 hover:bg-amber-500/30"
            : "bg-white/10 text-white hover:bg-white/20"
        }
      `}
    >
      {label}
    </button>
  );
}
