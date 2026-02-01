"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useMidiStore } from "./midiStore";
import { WipeCompare } from "./WipeCompare";

// Direct import instead of dynamic - simpler debugging
import { WebGLCanvas } from "./WebGLCanvas";

export function VisualStage() {
  const [started, setStarted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [canvasSnapshot, setCanvasSnapshot] = useState<string | null>(null);
  const [showComparison, setShowComparison] = useState(false);
  const [showActionBar, setShowActionBar] = useState(false);
  const [progress, setProgress] = useState(0);
  const prevRemixUrl = useRef<string | null>(null);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const remixModalOpen = useMidiStore((s) => s.remixModalOpen);
  const lastRemixUrl = useMidiStore((s) => s.lastRemixUrl);
  const processing = useMidiStore((s) => s.processing);
  const setActiveClip = useMidiStore((s) => s.setActiveClip);
  const setRemixModalOpen = useMidiStore((s) => s.setRemixModalOpen);
  const isLoadedA = useMidiStore((s) => s.isLoadedA);
  const isLoadedB = useMidiStore((s) => s.isLoadedB);
  const setBrowseOpen = useMidiStore((s) => s.setBrowseOpen);
  
  const bothDecksLoaded = isLoadedA && isLoadedB;
  const hasRemix = !!lastRemixUrl && !!canvasSnapshot;

  const handleLoadToDeck = (deck: "A" | "B") => {
    if (lastRemixUrl) {
      setActiveClip(deck, lastRemixUrl);
      setShowComparison(false);
      setShowActionBar(false);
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

  const handleCloseComparison = useCallback(() => {
    setShowComparison(false);
    setShowActionBar(false);
    setRemixModalOpen(false);
  }, [setRemixModalOpen]);

  const handleToggleComparison = useCallback(() => {
    if (hasRemix) {
      setShowComparison((prev) => !prev);
      setShowActionBar((prev) => !prev);
    }
  }, [hasRemix]);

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

  // Capture canvas when a new remix is generated
  useEffect(() => {
    if (lastRemixUrl && lastRemixUrl !== prevRemixUrl.current) {
      const canvas = document.querySelector("canvas");
      if (canvas) {
        const snapshot = canvas.toDataURL("image/png");
        setCanvasSnapshot(snapshot);
        setShowComparison(true);
        setShowActionBar(true);
      }
      prevRemixUrl.current = lastRemixUrl;
    }
  }, [lastRemixUrl]);

  // Animate progress when processing
  useEffect(() => {
    if (processing) {
      setProgress(0);
      let currentProgress = 0;
      let elapsed = 0;
      
      // Clear any existing interval
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
      
      progressIntervalRef.current = setInterval(() => {
        elapsed += 300;
        // Slow, steady progress curve that reaches 95% in ~40 seconds
        // Gives realistic feeling of actual work being done
        const targetProgress = Math.min(95, (elapsed / 42000) * 95);
        // Add small random variation for organic feel
        const variation = (Math.random() - 0.5) * 2;
        currentProgress = Math.min(95, Math.max(currentProgress, targetProgress + variation));
        setProgress(Math.round(currentProgress));
      }, 300);
    } else {
      // When processing completes
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
      // Jump to 100% briefly then reset
      setProgress((prev) => {
        if (prev > 0 && prev < 100) {
          setTimeout(() => setProgress(0), 500);
          return 100;
        }
        return prev;
      });
    }
    
    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    };
  }, [processing]);

  // Keyboard shortcut: C to toggle comparison, Escape to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "c" || e.key === "C") {
        if (hasRemix && !e.metaKey && !e.ctrlKey) {
          handleToggleComparison();
        }
      } else if (e.key === "Escape") {
        if (showComparison) {
          handleCloseComparison();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [hasRemix, showComparison, handleToggleComparison, handleCloseComparison]);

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
      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-900 to-black ">
        <div className="text-center">
          <h1 className="text-2xl text-white mb-4">Mixtral AI</h1>
          <button
            onClick={() => setStarted(true)}
            className="px-4 py-4 bg-amber-500 text-black font-bold rounded-lg justify-center  hover:bg-amber-400 transition-colors"
          >
            Click to Start
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 bg-black">
      <WebGLCanvas />

      {/* Wipe comparison overlay - lives on the stage */}
      {showComparison && canvasSnapshot && lastRemixUrl && (
        <div className="absolute inset-0 z-30">
          <WipeCompare
            beforeUrl={canvasSnapshot}
            afterUrl={lastRemixUrl}
          />
        </div>
      )}

      {/* Floating action bar for comparison */}
      <div
        className={`absolute bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 bg-black/80 backdrop-blur-sm px-4 py-3 rounded-lg border border-white/10 transition-all duration-300 ${
          showActionBar ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
        }`}
      >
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
          onClick={handleCloseComparison}
          className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm font-medium rounded-lg transition-colors"
        >
          Close
        </button>
        <span className="text-xs text-white/40 ml-2">[Esc]</span>
      </div>

      {/* Toggle comparison button - shows when comparison is hidden but remix exists */}
      {hasRemix && !showComparison && (
        <button
          onClick={handleToggleComparison}
          className="absolute bottom-4 right-4 z-40 px-3 py-2 bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
        >
          <span>Show Comparison</span>
          <span className="text-xs text-white/60">[C]</span>
        </button>
      )}

      {/* Processing overlay */}
      {processing && (
        <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center">
          <div className="flex flex-col items-center gap-6 w-80">
            {/* Spinner */}
            <div className="w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
            
            {/* Progress bar */}
            <div className="w-full">
              <div className="flex justify-between items-center mb-2">
                <p className="text-zinc-400 text-sm">Processing AI Remix...</p>
                <span className="text-purple-400 font-mono text-lg font-bold">{progress}%</span>
              </div>
              <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-purple-600 to-purple-400 transition-all duration-200 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
            
            {/* Status messages that change */}
            <p className="text-zinc-500 text-xs">
              {progress < 10 && "Uploading images to AI..."}
              {progress >= 10 && progress < 20 && "Analyzing visual elements..."}
              {progress >= 20 && progress < 30 && "Extracting features..."}
              {progress >= 30 && progress < 40 && "Building composition..."}
              {progress >= 40 && progress < 50 && "Applying style parameters..."}
              {progress >= 50 && progress < 60 && "Blending layers..."}
              {progress >= 60 && progress < 70 && "Rendering textures..."}
              {progress >= 70 && progress < 80 && "Enhancing details..."}
              {progress >= 80 && progress < 90 && "Optimizing output..."}
              {progress >= 90 && progress < 95 && "Final processing..."}
              {progress >= 95 && "Waiting for server response..."}
            </p>
          </div>
        </div>
      )}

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
    </div>
  );
}
