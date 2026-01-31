"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMidiStore } from "@/components/midiStore";

export default function GalleryPage() {
  const router = useRouter();
  const lastRemixUrl = useMidiStore((s) => s.lastRemixUrl);
  const setActiveClip = useMidiStore((s) => s.setActiveClip);
  const processing = useMidiStore((s) => s.processing);

  // Redirect if no image to show
  useEffect(() => {
    if (!lastRemixUrl && !processing) {
      // Give a moment for the URL to be set
      const timeout = setTimeout(() => {
        if (!useMidiStore.getState().lastRemixUrl) {
          router.push("/");
        }
      }, 500);
      return () => clearTimeout(timeout);
    }
  }, [lastRemixUrl, processing, router]);

  const handleLoadToDeck = (deck: "A" | "B") => {
    if (lastRemixUrl) {
      setActiveClip(deck, lastRemixUrl);
      router.push("/");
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

  const handleBack = () => {
    router.push("/");
  };

  return (
    <div className="min-h-screen bg-black flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-zinc-800">
        <h1 className="text-xl font-semibold text-white">AI Remix Gallery</h1>
        <button
          onClick={handleBack}
          className="px-4 py-2 text-sm text-zinc-400 hover:text-white transition-colors"
        >
          Back to Mixer
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-8">
        {processing ? (
          <div className="flex flex-col items-center gap-4">
            <div className="w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-zinc-400 text-lg">Processing AI Remix...</p>
            <p className="text-zinc-600 text-sm">
              Your crossfaded mix is being transformed
            </p>
          </div>
        ) : lastRemixUrl ? (
          <div className="flex flex-col items-center gap-6 max-w-4xl w-full">
            {/* Image Display */}
            <div className="relative w-full aspect-video bg-zinc-900 rounded-lg overflow-hidden shadow-2xl flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lastRemixUrl}
                alt="AI Remixed Image"
                className="max-w-full max-h-full object-contain"
              />
            </div>

            {/* Metadata */}
            <div className="text-center">
              <p className="text-zinc-400 text-sm">
                Generated at {new Date().toLocaleTimeString()}
              </p>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-4 justify-center">
              <button
                onClick={() => handleLoadToDeck("A")}
                className="px-6 py-3 bg-purple-600 hover:bg-purple-500 text-white font-medium rounded-lg transition-colors"
              >
                Load to Deck A
              </button>
              <button
                onClick={() => handleLoadToDeck("B")}
                className="px-6 py-3 bg-purple-600 hover:bg-purple-500 text-white font-medium rounded-lg transition-colors"
              >
                Load to Deck B
              </button>
              <button
                onClick={handleDownload}
                className="px-6 py-3 bg-zinc-700 hover:bg-zinc-600 text-white font-medium rounded-lg transition-colors"
              >
                Download
              </button>
              <button
                onClick={handleBack}
                className="px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-medium rounded-lg transition-colors"
              >
                Back to Mixer
              </button>
            </div>

            {/* Tips */}
            <div className="mt-8 text-center text-zinc-600 text-sm max-w-md">
              <p>
                Load this remix into a deck to layer it with other visuals, or
                download to save it.
              </p>
            </div>
          </div>
        ) : (
          <div className="text-center">
            <p className="text-zinc-400">No remix available</p>
            <button
              onClick={handleBack}
              className="mt-4 px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-white font-medium rounded-lg transition-colors"
            >
              Back to Mixer
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
