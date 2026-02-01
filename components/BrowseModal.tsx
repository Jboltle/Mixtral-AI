"use client";

import { useState, useEffect, useCallback, useRef } from "react";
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
  { id: "custom", name: "Custom", icon: "📁" },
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
  const setActiveClipWithThumbnail = useMidiStore((s) => s.setActiveClipWithThumbnail);
  const isLoadedA = useMidiStore((s) => s.isLoadedA);
  const isLoadedB = useMidiStore((s) => s.isLoadedB);
  
  const bothDecksLoaded = isLoadedA && isLoadedB;
  
  // MIDI browse controls
  const browseIndex = useMidiStore((s) => s.browseIndex);
  const browseToggle = useMidiStore((s) => s.browseToggle);
  const loadA = useMidiStore((s) => s.loadA);
  const loadB = useMidiStore((s) => s.loadB);

  const [showVideos, setShowVideos] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("custom");
  const [categoryIndex, setCategoryIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Upload state
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Navigation level: "category" or "image"
  const [browseLevel, setBrowseLevel] = useState<"category" | "image">("category");

  const categories = showVideos ? VIDEO_CATEGORIES : PHOTO_CATEGORIES;
  const isCustomCategory = selectedCategory === "custom" && !showVideos;

  // Fetch custom images from local storage
  const fetchCustomImages = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/custom-images");
      const data = await response.json();

      const mediaItems: MediaItem[] = (data.media || []).map((item: any) => ({
        id: item.id,
        name: item.name,
        type: "image" as const,
        url: item.url,
        thumbnail: item.thumbnail,
        width: item.width || 0,
        height: item.height || 0,
        photographer: item.photographer,
      }));

      setItems(mediaItems);
      setSelectedIndex(0);
    } catch (error) {
      console.error("Failed to fetch custom images:", error);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch media from Pexels API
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

  // Handle file upload
  const handleUpload = useCallback(async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        console.error("[Upload] Error:", data.error);
        return;
      }

      console.log("[Upload] Success:", data.file);
      // Refresh the custom images list
      await fetchCustomImages();
    } catch (error) {
      console.error("[Upload] Failed:", error);
    } finally {
      setUploading(false);
    }
  }, [fetchCustomImages]);

  // Handle file input change
  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleUpload(file);
    }
    // Reset the input so the same file can be selected again
    e.target.value = "";
  }, [handleUpload]);

  // Fetch on category/mode change
  useEffect(() => {
    if (isCustomCategory) {
      fetchCustomImages();
    } else {
      const type = showVideos ? "videos" : "photos";
      fetchMedia(selectedCategory, type);
    }
  }, [selectedCategory, showVideos, fetchMedia, fetchCustomImages, isCustomCategory]);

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
    setSelectedCategory(showVideos ? "nature" : "custom");
    setCategoryIndex(0);
    setSearchQuery("");
  }, [showVideos]);

  const handleLoad = useCallback(() => {
    const item = items[selectedIndex];
    if (item) {
      console.log("[Browse] Loading to Deck", targetDeck, "URL:", item.url, "Thumbnail:", item.thumbnail);
      setActiveClipWithThumbnail(targetDeck, item.url, item.thumbnail || item.url);
      
      // Check if both decks will be loaded after this action
      const willBothBeLoaded = targetDeck === "A" 
        ? (true && isLoadedB) // A is being loaded, check if B is already loaded
        : (isLoadedA && true); // B is being loaded, check if A is already loaded
      
      // Only close browser if both decks will be loaded, or if both are already loaded
      // Note: The new image won't be immediately "loaded" (texture loading is async)
      // So we need to check if the other deck has a clip set
      const otherDeckHasClip = targetDeck === "A" 
        ? useMidiStore.getState().activeClipB !== ""
        : useMidiStore.getState().activeClipA !== "";
        
      if (otherDeckHasClip) {
        setBrowseOpen(false);
      } else {
        // Switch to the other deck for next load
        setTargetDeck(targetDeck === "A" ? "B" : "A");
      }
    }
  }, [items, selectedIndex, targetDeck, setActiveClipWithThumbnail, setBrowseOpen, setTargetDeck, isLoadedA, isLoadedB]);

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

  // MIDI browse knob navigation - handles both category and image levels
  const prevBrowseIndex = useRef(browseIndex);
  useEffect(() => {
    if (browseIndex !== prevBrowseIndex.current) {
      const delta = browseIndex - prevBrowseIndex.current;
      
      if (browseLevel === "category") {
        // Navigate categories
        setCategoryIndex((i) => {
          const newIndex = Math.max(0, Math.min(categories.length - 1, i + delta));
          const newCategory = categories[newIndex].id;
          console.log("[BrowseModal] Category navigation:", newCategory);
          setSelectedCategory(newCategory);
          setSearchQuery("");
          return newIndex;
        });
      } else {
        // Navigate images
        if (items.length > 0) {
          console.log("[BrowseModal] Image navigation, delta:", delta);
          setSelectedIndex((i) => {
            const newIndex = i + delta;
            return Math.max(0, Math.min(items.length - 1, newIndex));
          });
        }
      }
      prevBrowseIndex.current = browseIndex;
    }
  }, [browseIndex, browseLevel, categories, items.length]);

  // MIDI MODE button - enter category, go back, or close modal
  const prevBrowseToggle = useRef(browseToggle);
  useEffect(() => {
    if (browseToggle !== prevBrowseToggle.current) {
      if (browseLevel === "category") {
        // Enter the selected category (switch to image mode)
        console.log("[BrowseModal] MODE: Entering category", selectedCategory);
        setBrowseLevel("image");
      } else {
        // In image mode - go back to category selection
        console.log("[BrowseModal] MODE: Back to categories");
        setBrowseLevel("category");
      }
      prevBrowseToggle.current = browseToggle;
    }
  }, [browseToggle, browseLevel, selectedCategory]);

  // Log when modal mounts
  useEffect(() => {
    console.log("[BrowseModal] Modal mounted, level:", browseLevel);
    return () => console.log("[BrowseModal] Modal unmounted");
  }, [browseLevel]);

  // MIDI SHIFT_A (loadA state) - Load to Deck A
  const prevLoadA = useRef(loadA);
  useEffect(() => {
    if (loadA !== prevLoadA.current && browseLevel === "image" && items.length > 0) {
      const item = items[selectedIndex];
      if (item) {
        console.log("[Browse] SHIFT_A → Load to Deck A:", item.url);
        setActiveClipWithThumbnail("A", item.url, item.thumbnail || item.url);
        // Check if other deck has a clip
        const otherDeckHasClip = useMidiStore.getState().activeClipB !== "";
        if (otherDeckHasClip) {
          setBrowseOpen(false);
        } else {
          setTargetDeck("B");
        }
      }
      prevLoadA.current = loadA;
    }
  }, [loadA, browseLevel, items, selectedIndex, setActiveClipWithThumbnail, setBrowseOpen, setTargetDeck]);

  // MIDI SHIFT_B (loadB state) - Load to Deck B
  const prevLoadB = useRef(loadB);
  useEffect(() => {
    if (loadB !== prevLoadB.current && browseLevel === "image" && items.length > 0) {
      const item = items[selectedIndex];
      if (item) {
        console.log("[Browse] SHIFT_B → Load to Deck B:", item.url);
        setActiveClipWithThumbnail("B", item.url, item.thumbnail || item.url);
        // Check if other deck has a clip
        const otherDeckHasClip = useMidiStore.getState().activeClipA !== "";
        if (otherDeckHasClip) {
          setBrowseOpen(false);
        } else {
          setTargetDeck("A");
        }
      }
      prevLoadB.current = loadB;
    }
  }, [loadB, browseLevel, items, selectedIndex, setActiveClipWithThumbnail, setBrowseOpen, setTargetDeck]);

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
          <div className={`w-36 border-r p-2 overflow-y-auto transition-colors ${
            browseLevel === "category" 
              ? "border-amber-500/50 bg-amber-500/5" 
              : "border-white/10"
          }`}>
            {browseLevel === "category" && (
              <div className="text-xs text-amber-400 mb-2 px-2 font-medium">SELECT CATEGORY</div>
            )}
            {categories.map((category, index) => (
              <button
                key={category.id}
                onClick={() => {
                  setCategoryIndex(index);
                  setSelectedCategory(category.id);
                  setSearchQuery("");
                  setBrowseLevel("image");
                }}
                className={`w-full text-left px-3 py-2 rounded flex items-center gap-2 transition-colors ${
                  selectedCategory === category.id && !searchQuery
                    ? browseLevel === "category"
                      ? "bg-amber-500 text-black ring-2 ring-amber-300"
                      : "bg-amber-500/20 text-amber-400"
                    : "text-white/70 hover:bg-white/5"
                }`}
              >
                <span>{category.icon}</span>
                <span className="text-sm">{category.name}</span>
              </button>
            ))}
          </div>

          {/* Items grid */}
          <div className={`flex-1 p-3 overflow-y-auto transition-colors ${
            browseLevel === "image" ? "bg-cyan-500/5" : ""
          }`}>
            {browseLevel === "image" && (
              <div className="text-xs text-cyan-400 mb-2 font-medium">SELECT IMAGE • SHIFT A/B TO LOAD</div>
            )}
            {browseLevel === "category" && (
              <div className="text-xs text-white/40 mb-2">Press MODE to enter category</div>
            )}
            {/* Hidden file input for uploads */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-white/50">{isCustomCategory ? "Loading custom images..." : "Loading from Pexels..."}</div>
              </div>
            ) : items.length === 0 && !isCustomCategory ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-white/30">No items found</div>
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                {/* Upload button - only show in custom category */}
                {isCustomCategory && (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="relative aspect-video rounded-lg overflow-hidden border-2 border-dashed border-white/20 hover:border-amber-500/50 transition-all flex flex-col items-center justify-center gap-2 bg-white/5 hover:bg-white/10"
                  >
                    {uploading ? (
                      <>
                        <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
                        <span className="text-white/50 text-sm">Uploading...</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-8 h-8 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        <span className="text-white/50 text-sm">Upload Image</span>
                      </>
                    )}
                  </button>
                )}
                {items.map((item, index) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSelectedIndex(index);
                      setBrowseLevel("image");
                    }}
                    onDoubleClick={handleLoad}
                    className={`relative aspect-video rounded-lg overflow-hidden border-2 transition-all group ${
                      index === selectedIndex && browseLevel === "image"
                        ? "border-cyan-500 ring-2 ring-cyan-500/30"
                        : index === selectedIndex
                        ? "border-amber-500/50"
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
              <span>[Mode] {browseLevel === "category" ? "Enter" : "Back"}</span>
              <span>[Browse Knob] Navigate</span>
              <span>[Shift A] Deck A</span>
              <span>[Shift B] Deck B</span>
            </div>
            {/* Pexels Attribution - only show when not in custom category */}
            {!isCustomCategory && (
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
            )}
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
