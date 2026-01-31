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

// Build comprehensive prompt from all knob values
export function buildRemixPrompt(
  style: number,
  emotion: number,
  detail: number,
  motion: number
): string {
  const parts: string[] = [];

  // Style base (primary artistic direction)
  if (style < 0.25) {
    parts.push("anime style, ghibli inspired, vibrant colors, cel shading");
  } else if (style < 0.5) {
    parts.push("abstract surreal art, dreamlike, flowing colors");
  } else if (style < 0.75) {
    parts.push("oil painting, impressionist, warm brushstrokes");
  } else {
    parts.push("pencil sketch, detailed line art, black and white");
  }

  // Emotion modifiers (calm vs chaotic)
  if (emotion < 0.3) {
    parts.push("calm, serene, peaceful atmosphere, soft lighting");
  } else if (emotion > 0.7) {
    parts.push("intense, dramatic, high contrast, chaotic energy, bold");
  }

  // Detail level (soft vs sharp)
  if (detail < 0.3) {
    parts.push("soft focus, dreamy, gentle blur, ethereal");
  } else if (detail > 0.7) {
    parts.push("hyper-detailed, intricate details, sharp, 8k resolution");
  }

  // Motion feel (static vs dynamic)
  if (motion > 0.7) {
    parts.push("dynamic, flowing, energetic motion, movement, action");
  }

  // Always add quality boosters
  parts.push("masterpiece, high quality, professional");

  return parts.join(", ");
}
