"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";

// Dynamically import WebGLCanvas to avoid SSR issues with Three.js
const WebGLCanvas = dynamic(() => import("./WebGLCanvas").then((m) => m.WebGLCanvas), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 flex items-center justify-center bg-black">
      <div className="text-white/50 text-sm">Loading renderer...</div>
    </div>
  ),
});

export function VisualStage() {
  const [started, setStarted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check for WebGL support
  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      if (!gl) {
        setError("WebGL is not supported in your browser");
      }
    } catch (e) {
      setError("Failed to initialize WebGL");
    }
  }, []);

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
      <div className="absolute inset-0 flex items-center justify-center bg-black">
        <button
          onClick={() => setStarted(true)}
          className="px-8 py-4 bg-amber-500 text-black font-bold rounded-lg hover:bg-amber-400 transition-colors"
        >
          Click to Start
        </button>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 bg-black">
      <WebGLCanvas />
    </div>
  );
}
