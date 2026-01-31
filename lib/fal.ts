import { fal } from "@fal-ai/client";

// Configure fal client to use our proxy
fal.config({
  proxyUrl: "/api/fal/proxy",
});

export { fal };

// Style prompts based on STYLE knob position
export function getStylePrompt(styleValue: number): string {
  if (styleValue < 0.25) {
    return "anime style, ghibli inspired, vibrant colors, cel shading";
  } else if (styleValue < 0.5) {
    return "abstract surreal art, dreamlike, flowing colors, artistic";
  } else if (styleValue < 0.75) {
    return "oil painting, impressionist style, warm colors, artistic brushstrokes";
  } else {
    return "pencil sketch, detailed line art, black and white, artistic";
  }
}
