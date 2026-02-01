"use client";

import { VisualStage } from "./VisualStage";
import { MixerHUD } from "./MixerHUD";

export function MainGrid() {
  return (
    <div className="flex-1 relative overflow-hidden">
      {/* Visual stage takes full area */}
      <div className="absolute inset-0">
        <VisualStage />
      </div>

      {/* HUD overlay on the right */}
      <div className="absolute top-0 right-0 bottom-0 w-80 bg-black/60 backdrop-blur-sm border-l border-white/10 z-20 overflow-y-auto">
        <MixerHUD />
      </div>
    </div>
  );
}
