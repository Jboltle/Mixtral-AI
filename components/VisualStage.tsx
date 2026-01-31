"use client";

import { useState, useEffect, Suspense } from "react";

// Direct import instead of dynamic - simpler debugging
import { WebGLCanvas } from "./WebGLCanvas";

export function VisualStage() {
  const [started, setStarted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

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
    </div>
  );
}
