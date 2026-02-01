"use client";

import { useEffect, useRef } from "react";
import { useMidiStore } from "./midiStore";

const WS_URL = "ws://localhost:8787";
const RECONNECT_DELAY = 2000;

export function MidiConnectionManager() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const updateFromMidi = useMidiStore((s) => s.updateFromMidi);
  const setConnected = useMidiStore((s) => s.setConnected);

  useEffect(() => {
    let mounted = true;

    function connect() {
      if (!mounted) return;

      try {
        const ws = new WebSocket(WS_URL);
        wsRef.current = ws;

        ws.onopen = () => {
          console.log("[MIDI] WebSocket connected");
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.state) {
              updateFromMidi({
                connected: data.state.connected,
                deviceName: data.state.deviceName ||  new Error("Device name is required").message,
                // Prompt controls
                realism: data.state.realism,
                medium: data.state.medium,
                emotion: data.state.emotion,
                detail: data.state.detail,
                lighting: data.state.lighting,
                color: data.state.color,
                texture: data.state.texture,
                era: data.state.era,
                // Mixer controls
                crossfade: data.state.crossfade,
                positionAX: data.state.positionAX,
                positionAY: data.state.positionAY,
                positionBX: data.state.positionBX,
                positionBY: data.state.positionBY,
                positionDeck: data.state.positionDeck,
                scaleA: data.state.scaleA,
                scaleB: data.state.scaleB,
                master: data.state.master,
                headphone: data.state.headphone,
                scratch: data.state.scratch,
                glitch: data.state.glitch,
                freeze: data.state.freeze,
                snapshot: data.state.snapshot,
                playSnapshot: data.state.playSnapshot,
                nextA: data.state.nextA,
                nextB: data.state.nextB,
                // Browse controls
                browseIndex: data.state.browseIndex,
                loadA: data.state.loadA,
                loadB: data.state.loadB,
                browseToggle: data.state.browseToggle,
              });
            }
          } catch (e) {
            console.error("[MIDI] Parse error:", e);
          }
        };

        ws.onclose = () => {
          console.log("[MIDI] WebSocket disconnected");
          setConnected(false);
          wsRef.current = null;

          // Auto-reconnect
          if (mounted) {
            reconnectTimeoutRef.current = setTimeout(connect, RECONNECT_DELAY);
          }
        };

        ws.onerror = (error) => {
          console.error("[MIDI] WebSocket error:", error);
          ws.close();
        };
      } catch (e) {
        console.error("[MIDI] Connection failed:", e);
        if (mounted) {
          reconnectTimeoutRef.current = setTimeout(connect, RECONNECT_DELAY);
        }
      }
    }

    connect();

    return () => {
      mounted = false;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [updateFromMidi, setConnected]);

  // This component doesn't render anything
  return null;
}
