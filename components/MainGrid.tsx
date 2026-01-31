"use client";

import { VisualStage } from "./VisualStage";
import { MixerHUD } from "./MixerHUD";

export function MainGrid() {
  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Visual stage takes remaining space */}
      <div className="flex-1 relative">
        <VisualStage />
      </div>

      {/* HUD panel on the right */}
      <div className="w-80 flex-shrink-0 bg-black/60 border-l border-white/10">
        <MixerHUD />
      </div>
    </div>
  );
}
