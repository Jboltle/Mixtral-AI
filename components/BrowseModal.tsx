"use client";

import { useState, useEffect, useCallback } from "react";
import { useMidiStore } from "./midiStore";

// Mock data for now - will be replaced with actual file system reading
const COLLECTIONS = [
  { id: "loops", name: "Loops", icon: "🎬" },
  { id: "gallery", name: "Gallery", icon: "🖼️" },
  { id: "sets", name: "Sets", icon: "📁" },
];

const MOCK_ITEMS = [
  { id: "tokyo", name: "tokyo", type: "video", collection: "loops" },
  { id: "dancer", name: "dancer", type: "video", collection: "loops" },
  { id: "cityscape", name: "cityscape", type: "video", collection: "loops" },
  { id: "portrait01", name: "portrait01", type: "image", collection: "gallery" },
  { id: "portrait02", name: "portrait02", type: "image", collection: "gallery" },
];

export function BrowseModal() {
  const setBrowseOpen = useMidiStore((s) => s.setBrowseOpen);
  const targetDeck = useMidiStore((s) => s.targetDeck);
  const setTargetDeck = useMidiStore((s) => s.setTargetDeck);
  const setActiveClip = useMidiStore((s) => s.setActiveClip);

  const [selectedCollection, setSelectedCollection] = useState("loops");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredItems = MOCK_ITEMS.filter(
    (item) =>
      item.collection === selectedCollection &&
      item.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleLoad = useCallback(() => {
    const item = filteredItems[selectedIndex];
    if (item) {
      const path = `/${item.collection}/${item.name}`;
      setActiveClip(targetDeck, path);
      setBrowseOpen(false);
    }
  }, [filteredItems, selectedIndex, targetDeck, setActiveClip, setBrowseOpen]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowUp":
          e.preventDefault();
          setSelectedIndex((i) => Math.max(0, i - 1));
          break;
        case "ArrowDown":
          e.preventDefault();
          setSelectedIndex((i) => Math.min(filteredItems.length - 1, i + 1));
          break;
        case "ArrowLeft":
          e.preventDefault();
          const currentIdx = COLLECTIONS.findIndex(
            (c) => c.id === selectedCollection
          );
          if (currentIdx > 0) {
            setSelectedCollection(COLLECTIONS[currentIdx - 1].id);
            setSelectedIndex(0);
          }
          break;
        case "ArrowRight":
          e.preventDefault();
          const idx = COLLECTIONS.findIndex((c) => c.id === selectedCollection);
          if (idx < COLLECTIONS.length - 1) {
            setSelectedCollection(COLLECTIONS[idx + 1].id);
            setSelectedIndex(0);
          }
          break;
        case "Enter":
          e.preventDefault();
          handleLoad();
          break;
        case "a":
        case "A":
          setTargetDeck("A");
          break;
        case "b":
        case "B":
          // Don't switch deck on B, it closes the modal (handled in VJAppShell)
          break;
        case "d":
        case "D":
          setTargetDeck("B");
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [filteredItems.length, selectedCollection, handleLoad, setTargetDeck]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="w-[700px] max-w-[90vw] max-h-[80vh] bg-gray-900 rounded-lg border border-white/10 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Browse Files</h2>
          <div className="flex items-center gap-3">
            <span className="text-sm text-white/50">Load to:</span>
            <div className="flex gap-1">
              <button
                onClick={() => setTargetDeck("A")}
                className={`px-3 py-1 rounded text-sm font-medium ${
                  targetDeck === "A"
                    ? "bg-cyan-500 text-black"
                    : "bg-white/10 text-white"
                }`}
              >
                A
              </button>
              <button
                onClick={() => setTargetDeck("B")}
                className={`px-3 py-1 rounded text-sm font-medium ${
                  targetDeck === "B"
                    ? "bg-rose-500 text-black"
                    : "bg-white/10 text-white"
                }`}
              >
                B
              </button>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="p-3 border-b border-white/10">
          <input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-3 py-2 bg-black/50 border border-white/10 rounded text-white placeholder-white/30 focus:outline-none focus:border-amber-500/50"
          />
        </div>

        {/* Content */}
        <div className="flex-1 flex overflow-hidden">
          {/* Collections */}
          <div className="w-40 border-r border-white/10 p-2">
            {COLLECTIONS.map((collection) => (
              <button
                key={collection.id}
                onClick={() => {
                  setSelectedCollection(collection.id);
                  setSelectedIndex(0);
                }}
                className={`w-full text-left px-3 py-2 rounded flex items-center gap-2 ${
                  selectedCollection === collection.id
                    ? "bg-amber-500/20 text-amber-400"
                    : "text-white/70 hover:bg-white/5"
                }`}
              >
                <span>{collection.icon}</span>
                <span className="text-sm">{collection.name}</span>
              </button>
            ))}
          </div>

          {/* Items */}
          <div className="flex-1 p-2 overflow-y-auto">
            {filteredItems.length === 0 ? (
              <div className="text-center text-white/30 py-8">
                No items found
              </div>
            ) : (
              <div className="space-y-1">
                {filteredItems.map((item, index) => (
                  <button
                    key={item.id}
                    onClick={() => setSelectedIndex(index)}
                    onDoubleClick={handleLoad}
                    className={`w-full text-left px-3 py-2 rounded flex items-center gap-3 ${
                      index === selectedIndex
                        ? "bg-amber-500/20 text-amber-400"
                        : "text-white/70 hover:bg-white/5"
                    }`}
                  >
                    {/* Thumbnail placeholder */}
                    <div className="w-12 h-8 bg-white/10 rounded flex items-center justify-center text-xs text-white/30">
                      {item.type === "video" ? "🎬" : "🖼️"}
                    </div>
                    <span className="text-sm">{item.name}</span>
                    <span className="text-xs text-white/30 ml-auto">
                      {item.type}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-white/10 flex items-center justify-between text-xs text-white/40">
          <div className="flex gap-4">
            <span>[Esc] Close</span>
            <span>[↑↓] Navigate</span>
            <span>[Enter] Load</span>
            <span>[A/D] Switch Deck</span>
          </div>
          <button
            onClick={handleLoad}
            className="px-4 py-1.5 bg-amber-500 text-black font-medium rounded hover:bg-amber-400"
          >
            LOAD
          </button>
        </div>
      </div>
    </div>
  );
}
