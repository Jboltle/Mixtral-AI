"use client";

import { useEffect, useCallback } from "react";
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
  const triggerFreeze = useMidiStore((s) => s.triggerFreeze);
  const setTargetDeck = useMidiStore((s) => s.setTargetDeck);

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
          setBrowseOpen(!browseOpen);
          break;
        case "escape":
          if (remixModalOpen) {
            setRemixModalOpen(false);
          } else if (browseOpen) {
            setBrowseOpen(false);
          }
          break;
        case " ":
          e.preventDefault();
          triggerFreeze();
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
    [browseOpen, setBrowseOpen, remixModalOpen, setRemixModalOpen, triggerFreeze, setTargetDeck]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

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
