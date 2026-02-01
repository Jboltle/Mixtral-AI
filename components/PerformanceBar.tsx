"use client";

import { useEffect, useRef, useCallback } from "react";
import { useMidiStore } from "./midiStore";

export function PerformanceBar() {
  const connected = useMidiStore((s) => s.connected);
  const deviceName = useMidiStore((s) => s.deviceName);
  const activeClipA = useMidiStore((s) => s.activeClipA);
  const activeClipB = useMidiStore((s) => s.activeClipB);
  const processing = useMidiStore((s) => s.processing);
  const randomLoad = useMidiStore((s) => s.randomLoad);

  const triggerSnapshot = useMidiStore((s) => s.triggerSnapshot);
  const triggerRandomLoad = useMidiStore((s) => s.triggerRandomLoad);
  const setActiveClipWithThumbnail = useMidiStore((s) => s.setActiveClipWithThumbnail);

  // Load random images onto both decks
  const loadRandomImages = useCallback(async () => {
    try {
      // Fetch curated images from Pexels (or fallback)
      const response = await fetch("/api/images?curated=true&per_page=30");
      const data = await response.json();

      const allImages = data.media || [];

      if (allImages.length < 2) {
        console.error("[Random] Not enough images available:", allImages.length);
        return;
      }

      // Pick two random different images
      const shuffled = [...allImages].sort(() => Math.random() - 0.5);
      const imageA = shuffled[0];
      const imageB = shuffled[1];

      console.log("[Random] Loading:", imageA.url, imageB.url);

      // Load to both decks
      setActiveClipWithThumbnail("A", imageA.url, imageA.thumbnail);
      setActiveClipWithThumbnail("B", imageB.url, imageB.thumbnail);
    } catch (error) {
      console.error("[Random] Failed to load random images:", error);
    }
  }, [setActiveClipWithThumbnail]);

  // Handle MIDI random trigger
  const prevRandomLoad = useRef(randomLoad);
  useEffect(() => {
    if (randomLoad !== prevRandomLoad.current) {
      prevRandomLoad.current = randomLoad;
      loadRandomImages();
    }
  }, [randomLoad, loadRandomImages]);

  return (
    <footer className="h-16 flex-shrink-0 bg-black/80 border-t border-white/10 flex items-center px-4 gap-4">
      {/* Action buttons */}
      <div className="flex items-center gap-2">
        <ActionButton
          label="RANDOM"
          onClick={loadRandomImages}
          highlight
        />
        <ActionButton
          label={processing ? "AI..." : "SNAPSHOT"}
          onClick={triggerSnapshot}
          disabled={processing}
          highlight
        />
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
