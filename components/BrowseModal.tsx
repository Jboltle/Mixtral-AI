"use client";

import { useState, useEffect, useCallback } from "react";
import { useMidiStore } from "./midiStore";

interface MediaItem {
  id: string;
  name: string;
  type: "image" | "video";
  url: string;
  thumbnail: string;
  width: number;
  height: number;
  photographer?: string;
  photographerUrl?: string;
  duration?: number;
  pexelsUrl?: string;
}

const PHOTO_CATEGORIES = [
  { id: "portrait", name: "Portraits", icon: "👤" },
  { id: "landscape", name: "Landscapes", icon: "🏔️" },
  { id: "abstract", name: "Abstract", icon: "🎨" },
  { id: "city", name: "City", icon: "🏙️" },
  { id: "nature", name: "Nature", icon: "🌿" },
  { id: "ocean", name: "Ocean", icon: "🌊" },
];

const VIDEO_CATEGORIES = [
  { id: "nature", name: "Nature", icon: "🌿" },
  { id: "city", name: "City", icon: "🏙️" },
  { id: "abstract", name: "Abstract", icon: "🎨" },
  { id: "dance", name: "Dance", icon: "💃" },
  { id: "ocean", name: "Ocean", icon: "🌊" },
  { id: "sky", name: "Sky", icon: "☁️" },
];

export function BrowseModal() {
  const setBrowseOpen = useMidiStore((s) => s.setBrowseOpen);
  const targetDeck = useMidiStore((s) => s.targetDeck);
  const setTargetDeck = useMidiStore((s) => s.setTargetDeck);
  const setActiveClip = useMidiStore((s) => s.setActiveClip);

  const [showVideos, setShowVideos] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("portrait");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);

  const categories = showVideos ? VIDEO_CATEGORIES : PHOTO_CATEGORIES;

  // Fetch media from API
  const fetchMedia = useCallback(async (query: string, type: "photos" | "videos") => {
    setLoading(true);
    try {
      const response = await fetch(
        `/api/images?query=${encodeURIComponent(query)}&per_page=10&type=${type}`
      );
      const data = await response.json();

      const mediaItems: MediaItem[] = data.media.map((item: any) => ({
        id: item.id,
        name: item.name,
        type: item.type,
        url: item.url,
        thumbnail: item.thumbnail,
        width: item.width,
        height: item.height,
        photographer: item.photographer,
        photographerUrl: item.photographerUrl,
        duration: item.duration,
        pexelsUrl: item.pexelsUrl,
      }));

      setItems(mediaItems);
      setSelectedIndex(0);
    } catch (error) {
      console.error("Failed to fetch media:", error);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch on category/mode change
  useEffect(() => {
    const type = showVideos ? "videos" : "photos";
    fetchMedia(selectedCategory, type);
  }, [selectedCategory, showVideos, fetchMedia]);

  // Search with debounce
  useEffect(() => {
    if (!searchQuery) return;

    const debounce = setTimeout(() => {
      const type = showVideos ? "videos" : "photos";
      fetchMedia(searchQuery, type);
    }, 500);

    return () => clearTimeout(debounce);
  }, [searchQuery, showVideos, fetchMedia]);

  // Handle switching between photos/videos
  useEffect(() => {
    // Reset category when switching modes
    setSelectedCategory(showVideos ? "nature" : "portrait");
    setSearchQuery("");
  }, [showVideos]);

  const handleLoad = useCallback(() => {
    const item = items[selectedIndex];
    if (item) {
      console.log("[Browse] Loading to Deck", targetDeck, "URL:", item.url);
      setActiveClip(targetDeck, item.url);
      setBrowseOpen(false);
    }
  }, [items, selectedIndex, targetDeck, setActiveClip, setBrowseOpen]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;

      switch (e.key) {
        case "ArrowUp":
          e.preventDefault();
          setSelectedIndex((i) => Math.max(0, i - 2));
          break;
        case "ArrowDown":
          e.preventDefault();
          setSelectedIndex((i) => Math.min(items.length - 1, i + 2));
          break;
        case "ArrowLeft":
          e.preventDefault();
          setSelectedIndex((i) => Math.max(0, i - 1));
          break;
        case "ArrowRight":
          e.preventDefault();
          setSelectedIndex((i) => Math.min(items.length - 1, i + 1));
          break;
        case "Enter":
          e.preventDefault();
          handleLoad();
          break;
        case "a":
        case "A":
          setTargetDeck("A");
          break;
        case "d":
        case "D":
          setTargetDeck("B");
          break;
        case "Tab":
          e.preventDefault();
          setShowVideos(!showVideos);
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [items.length, showVideos, handleLoad, setTargetDeck]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="w-[900px] max-w-[95vw] max-h-[85vh] bg-gray-900 rounded-lg border border-white/10 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-white">Browse Media</h2>
            {/* Toggle: Photos / Videos */}
            <div className="flex bg-white/10 rounded-lg p-0.5">
              <button
                onClick={() => setShowVideos(false)}
                className={`px-4 py-1.5 rounded text-sm font-medium transition-colors ${
                  !showVideos ? "bg-amber-500 text-black" : "text-white/70 hover:text-white"
                }`}
              >
                Photos
              </button>
              <button
                onClick={() => setShowVideos(true)}
                className={`px-4 py-1.5 rounded text-sm font-medium transition-colors ${
                  showVideos ? "bg-amber-500 text-black" : "text-white/70 hover:text-white"
                }`}
              >
                Videos
              </button>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-white/50">Load to:</span>
            <div className="flex gap-1">
              <button
                onClick={() => setTargetDeck("A")}
                className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                  targetDeck === "A"
                    ? "bg-cyan-500 text-black"
                    : "bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                A
              </button>
              <button
                onClick={() => setTargetDeck("B")}
                className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                  targetDeck === "B"
                    ? "bg-rose-500 text-black"
                    : "bg-white/10 text-white hover:bg-white/20"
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
            placeholder={`Search ${showVideos ? "videos" : "photos"}...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-3 py-2 bg-black/50 border border-white/10 rounded text-white placeholder-white/30 focus:outline-none focus:border-amber-500/50"
          />
        </div>

        {/* Content */}
        <div className="flex-1 flex overflow-hidden">
          {/* Categories */}
          <div className="w-36 border-r border-white/10 p-2 overflow-y-auto">
            {categories.map((category) => (
              <button
                key={category.id}
                onClick={() => {
                  setSelectedCategory(category.id);
                  setSearchQuery("");
                }}
                className={`w-full text-left px-3 py-2 rounded flex items-center gap-2 transition-colors ${
                  selectedCategory === category.id && !searchQuery
                    ? "bg-amber-500/20 text-amber-400"
                    : "text-white/70 hover:bg-white/5"
                }`}
              >
                <span>{category.icon}</span>
                <span className="text-sm">{category.name}</span>
              </button>
            ))}
          </div>

          {/* Items grid */}
          <div className="flex-1 p-3 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-white/50">Loading from Pexels...</div>
              </div>
            ) : items.length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-white/30">No items found</div>
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                {items.map((item, index) => (
                  <button
                    key={item.id}
                    onClick={() => setSelectedIndex(index)}
                    onDoubleClick={handleLoad}
                    className={`relative aspect-video rounded-lg overflow-hidden border-2 transition-all group ${
                      index === selectedIndex
                        ? "border-amber-500 ring-2 ring-amber-500/30"
                        : "border-transparent hover:border-white/20"
                    }`}
                  >
                    {/* Thumbnail */}
                    <img
                      src={item.thumbnail}
                      alt={item.name}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />

                    {/* Gradient overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />

                    {/* Duration badge (videos only) */}
                    {item.type === "video" && item.duration && (
                      <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/70 rounded text-xs text-white">
                        {formatDuration(item.duration)}
                      </div>
                    )}

                    {/* Type badge */}
                    <div className="absolute top-2 right-2">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium ${
                          item.type === "video"
                            ? "bg-rose-500/80 text-white"
                            : "bg-cyan-500/80 text-white"
                        }`}
                      >
                        {item.type === "video" ? "VIDEO" : "PHOTO"}
                      </span>
                    </div>

                    {/* Info */}
                    <div className="absolute bottom-0 left-0 right-0 p-2">
                      <div className="text-white text-xs truncate">
                        {item.photographer && (
                          <span className="opacity-70">by {item.photographer}</span>
                        )}
                      </div>
                    </div>

                    {/* Hover play icon for videos */}
                    {item.type === "video" && (
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur flex items-center justify-center">
                          <svg className="w-6 h-6 text-white ml-1" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </div>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer with Pexels attribution */}
        <div className="p-3 border-t border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex gap-3 text-xs text-white/40">
              <span>[Esc] Close</span>
              <span>[Arrows] Navigate</span>
              <span>[Enter] Load</span>
              <span>[Tab] Photos/Videos</span>
            </div>
            {/* Pexels Attribution */}
            <a
              href="https://www.pexels.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-xs text-white/40 hover:text-white/60 transition-colors"
            >
              <span>Media by</span>
              <img
                src="https://images.pexels.com/lib/api/pexels-white.png"
                alt="Pexels"
                className="h-4 opacity-50"
              />
            </a>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-white/40">{items.length} items</span>
            <button
              onClick={handleLoad}
              disabled={items.length === 0}
              className="px-5 py-1.5 bg-amber-500 text-black font-medium rounded hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              LOAD TO DECK {targetDeck}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Format video duration (seconds) to MM:SS
function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}
