"use client";

import { useState, useEffect } from "react";
import { useMidiStore } from "./midiStore";

// Direct import instead of dynamic - simpler debugging
import { WebGLCanvas } from "./WebGLCanvas";

export function VisualStage() {
  const [started, setStarted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  const remixModalOpen = useMidiStore((s) => s.remixModalOpen);
  const lastRemixUrl = useMidiStore((s) => s.lastRemixUrl);
  const processing = useMidiStore((s) => s.processing);
  const setActiveClip = useMidiStore((s) => s.setActiveClip);
  const setRemixModalOpen = useMidiStore((s) => s.setRemixModalOpen);
  const isLoadedA = useMidiStore((s) => s.isLoadedA);
  const isLoadedB = useMidiStore((s) => s.isLoadedB);
  const setBrowseOpen = useMidiStore((s) => s.setBrowseOpen);
  
  const bothDecksLoaded = isLoadedA && isLoadedB;

  const handleLoadToDeck = (deck: "A" | "B") => {
    if (lastRemixUrl) {
      setActiveClip(deck, lastRemixUrl);
      setRemixModalOpen(false);
    }
  };

  const handleDownload = async () => {
    if (!lastRemixUrl) return;
    try {
      const response = await fetch(lastRemixUrl);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `remix-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Download failed:", error);
    }
  };

  const handleClose = () => {
    setRemixModalOpen(false);
  };

  // Mark as mounted on client
  useEffect(() => {
    setMounted(true);
  }, []);

  // Check for WebGL support
  useEffect(() => {
    if (!mounted) return;
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      if (!gl) {
        setError("WebGL is not supported in your browser");
      }
    } catch (e) {
      setError("Failed to initialize WebGL");
    }
  }, [mounted]);

  // Show loading state before hydration
  if (!mounted) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
        <div className="text-white/50 text-sm">Initializing...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-black">
        <div className="text-center">
          <p className="text-red-400 mb-2">{error}</p>
          <p className="text-white/50 text-sm">
            Please use a modern browser with WebGL support
          </p>
        </div>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-900 to-black">
        <div className="text-center">
          <h1 className="text-2xl text-white mb-4">Visual DJ</h1>
          <button
            onClick={() => setStarted(true)}
            className="px-8 py-4 bg-amber-500 text-black font-bold rounded-lg hover:bg-amber-400 transition-colors"
          >
            Click to Start
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 bg-black">
      <div className="absolute top-2 left-2 z-50 text-xs text-green-400 bg-black/80 px-2 py-1 rounded">
        WebGL Active
      </div>
      <WebGLCanvas />

      {/* Gate overlay - requires both decks to be loaded */}
      {!bothDecksLoaded && (
        <div className="absolute inset-0 bg-black/95 flex flex-col items-center justify-center z-40">
          <div className="text-center space-y-6">
            <h2 className="text-2xl font-bold text-white">Load Images to Begin</h2>
            <p className="text-white/60 text-sm max-w-md">
              Select an image for each deck to start mixing. Both decks need media loaded before you can use the app.
            </p>
            
            {/* Status checklist */}
            <div className="flex justify-center gap-8 mt-4">
              <div className={`flex items-center gap-2 px-4 py-2 rounded-lg ${
                isLoadedA ? "bg-cyan-500/20 text-cyan-400" : "bg-white/5 text-white/40"
              }`}>
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold ${
                  isLoadedA ? "bg-cyan-500 text-black" : "bg-white/10 text-white/40"
                }`}>
                  {isLoadedA ? "✓" : "A"}
                </span>
                <span>Deck A {isLoadedA ? "Ready" : "Empty"}</span>
              </div>
              <div className={`flex items-center gap-2 px-4 py-2 rounded-lg ${
                isLoadedB ? "bg-rose-500/20 text-rose-400" : "bg-white/5 text-white/40"
              }`}>
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold ${
                  isLoadedB ? "bg-rose-500 text-black" : "bg-white/10 text-white/40"
                }`}>
                  {isLoadedB ? "✓" : "B"}
                </span>
                <span>Deck B {isLoadedB ? "Ready" : "Empty"}</span>
              </div>
            </div>

            <button
              onClick={() => setBrowseOpen(true)}
              className="px-8 py-3 bg-amber-500 text-black font-bold rounded-lg hover:bg-amber-400 transition-colors mt-4"
            >
              BROWSE MEDIA
            </button>
            
            <p className="text-white/30 text-xs">Press B to open browser</p>
          </div>
        </div>
      )}

      {/* Result image overlay with CSS morph transition */}
      <div
        className={`absolute inset-0 flex items-center justify-center bg-black/90 transition-all duration-500 ease-out ${
          remixModalOpen
            ? "opacity-100 scale-100"
            : "opacity-0 scale-95 pointer-events-none"
        }`}
      >
        {processing ? (
          <div className="flex flex-col items-center gap-4">
            <div className="w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-zinc-400 text-lg">Processing AI Remix...</p>
          </div>
        ) : lastRemixUrl ? (
          <div className="relative w-full h-full flex flex-col items-center justify-center p-6">
            {/* Result image with scale-in animation */}
            <div className={`relative max-w-full max-h-[calc(100%-80px)] transition-transform duration-500 ease-out ${
              remixModalOpen ? "scale-100" : "scale-90"
            }`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lastRemixUrl}
                alt="AI Remixed Image"
                className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
              />
            </div>

            {/* Floating action bar */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-black/80 backdrop-blur-sm px-4 py-3 rounded-lg border border-white/10">
              <button
                onClick={() => handleLoadToDeck("A")}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium rounded-lg transition-colors"
              >
                Load to A
              </button>
              <button
                onClick={() => handleLoadToDeck("B")}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-sm font-medium rounded-lg transition-colors"
              >
                Load to B
              </button>
              <button
                onClick={handleDownload}
                className="px-4 py-2 bg-zinc-700 hover:bg-zinc-600 text-white text-sm font-medium rounded-lg transition-colors"
              >
                Download
              </button>
              <button
                onClick={handleClose}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm font-medium rounded-lg transition-colors"
              >
                Close
              </button>
              <span className="text-xs text-white/40 ml-2">[Esc]</span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
