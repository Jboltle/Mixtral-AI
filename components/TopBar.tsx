"use client";

import { useMidiStore } from "./midiStore";

export function TopBar() {
  const activeClipA = useMidiStore((s) => s.activeClipA);
  const activeClipB = useMidiStore((s) => s.activeClipB);
  const thumbnailA = useMidiStore((s) => s.thumbnailA);
  const thumbnailB = useMidiStore((s) => s.thumbnailB);
  const setBrowseOpen = useMidiStore((s) => s.setBrowseOpen);
  const browseOpen = useMidiStore((s) => s.browseOpen);

  return (
    <header className="h-12 flex-shrink-0 bg-black/80 border-b border-white/10 flex items-center px-4 gap-4">
      {/* Logo */}
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded bg-amber-500 flex items-center justify-center font-bold text-black text-sm">
          VJ
        </div>
        <span className="text-white/80 font-medium hidden sm:block">
          Visual DJ
        </span>
      </div>

      {/* Deck indicators */}
      <div className="flex-1 flex items-center gap-4 justify-center">
        <DeckLabel deck="A" clip={activeClipA} thumbnail={thumbnailA} />
        <span className="text-white/30">↔</span>
        <DeckLabel deck="B" clip={activeClipB} thumbnail={thumbnailB} />
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setBrowseOpen(!browseOpen)}
          className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
            browseOpen
              ? "bg-amber-500 text-black"
              : "bg-white/10 text-white hover:bg-white/20"
          }`}
        >
          BROWSE
        </button>
        <button
          className="px-3 py-1.5 rounded text-sm font-medium bg-white/5 text-white/50 cursor-not-allowed"
          disabled
        >
          REC
        </button>
        <button className="px-3 py-1.5 rounded text-sm font-medium bg-white/10 text-white hover:bg-white/20 transition-colors">
          ?
        </button>
      </div>
    </header>
  );
}

function DeckLabel({ deck, clip, thumbnail }: { deck: "A" | "B"; clip: string; thumbnail: string }) {
  const displayName = clip ? clip.split("/").pop() : "Empty";
  const hasImage = clip && thumbnail;

  return (
    <div className="flex items-center gap-2">
      {/* Thumbnail preview */}
      {hasImage ? (
        <div className={`w-8 h-8 rounded overflow-hidden border ${
          deck === "A" ? "border-cyan-500/50" : "border-rose-500/50"
        }`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img 
            src={thumbnail} 
            alt={`Deck ${deck}`}
            className="w-full h-full object-cover"
          />
        </div>
      ) : (
        <span
          className={`w-8 h-8 rounded flex items-center justify-center text-xs font-bold ${
            deck === "A"
              ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30"
              : "bg-rose-500/20 text-rose-400 border border-rose-500/30"
          }`}
        >
          {deck}
        </span>
      )}
      <span className="text-white/70 text-sm max-w-[100px] truncate">
        {displayName}
      </span>
    </div>
  );
}
