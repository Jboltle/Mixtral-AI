"use client";

import { useEffect, useCallback, useRef } from "react";
import { MidiConnectionManager } from "./MidiConnectionManager";
import { TopBar } from "./TopBar";
import { MainGrid } from "./MainGrid";
import { PerformanceBar } from "./PerformanceBar";
import { BrowseModal } from "./BrowseModal";

import { useMidiStore } from "./midiStore";

export function VJAppShell() {
  const browseOpen = useMidiStore((s) => s.browseOpen);
  const setBrowseOpen = useMidiStore((s) => s.setBrowseOpen);
  const remixModalOpen = useMidiStore((s) => s.remixModalOpen);
  const setRemixModalOpen = useMidiStore((s) => s.setRemixModalOpen);
  const triggerRandomLoad = useMidiStore((s) => s.triggerRandomLoad);
  const setTargetDeck = useMidiStore((s) => s.setTargetDeck);
  const browseToggle = useMidiStore((s) => s.browseToggle);
  const isLoadedA = useMidiStore((s) => s.isLoadedA);
  const isLoadedB = useMidiStore((s) => s.isLoadedB);
  
  const bothDecksLoaded = isLoadedA && isLoadedB;

  // Global keyboard shortcuts
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Don't capture if typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      switch (e.key.toLowerCase()) {
        case "b":
          // Can only close browser if both decks are loaded
          if (browseOpen && !bothDecksLoaded) {
            // Can't close - both decks need to be loaded
            break;
          }
          setBrowseOpen(!browseOpen);
          break;
        case "escape":
          if (remixModalOpen) {
            setRemixModalOpen(false);
          } else if (browseOpen) {
            // Can only close browser if both decks are loaded
            if (bothDecksLoaded) {
              setBrowseOpen(false);
            }
          }
          break;
        case " ":
          e.preventDefault();
          triggerRandomLoad();
          break;
        case "a":
          if (browseOpen) {
            setTargetDeck("A");
          }
          break;
        case "d":
          if (browseOpen) {
            setTargetDeck("B");
          }
          break;
      }
    },
    [browseOpen, setBrowseOpen, remixModalOpen, setRemixModalOpen, triggerRandomLoad, setTargetDeck, bothDecksLoaded]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // MIDI BROWSE_PUSH button to open browse modal (only when closed)
  // When modal is open, BrowseModal handles browseToggle for level navigation
  const prevBrowseToggle = useRef(browseToggle);
  useEffect(() => {
    console.log("[VJAppShell] browseToggle changed:", browseToggle, "prev:", prevBrowseToggle.current, "browseOpen:", browseOpen);
    if (browseToggle !== prevBrowseToggle.current) {
      if (!browseOpen) {
        // Only open the modal when it's closed
        console.log("[VJAppShell] Opening browse modal");
        setBrowseOpen(true);
      }
      // Always update the ref so we don't respond to stale values
      prevBrowseToggle.current = browseToggle;
    }
  }, [browseToggle, browseOpen, setBrowseOpen]);

  return (
    <div className="fixed inset-0 flex flex-col bg-black overflow-hidden no-select">
      {/* WebSocket connection manager (invisible) */}
      <MidiConnectionManager />

      {/* Top bar */}
      <TopBar />

      {/* Main content area */}
      <MainGrid />

      {/* Bottom performance bar */}
      <PerformanceBar />

      {/* Browse modal overlay */}
      {browseOpen && <BrowseModal />}
    </div>
  );
}
