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

// Prompt parameters from knobs
export interface PromptParams {
  realism: number;   // 0=photorealistic, 1=abstract/surreal
  medium: number;    // 0=photography/digital, 1=painting/traditional
  emotion: number;   // 0=calm, 1=chaotic
  detail: number;    // 0=soft, 1=sharp
  lighting: number;  // 0=dark/moody, 1=bright/sunny
  color: number;     // 0=muted, 1=vibrant
  texture: number;   // 0=smooth, 1=gritty
  era: number;       // 0=vintage, 1=futuristic
}

// Build comprehensive prompt from all knob values
export function buildRemixPrompt(params: PromptParams): string {
  const { realism, medium, emotion, detail, lighting, color, texture, era } = params;
  const parts: string[] = [];

  // REALISM: photorealistic ↔ abstract (Deck A Knob 1)
  if (realism < 0.2) {
    parts.push("photorealistic, ultra-realistic, lifelike, hyperreal");
  } else if (realism < 0.4) {
    parts.push("realistic, natural, believable");
  } else if (realism < 0.6) {
    // Middle = balanced, no modifier
  } else if (realism < 0.8) {
    parts.push("stylized, artistic interpretation, semi-abstract");
  } else {
    parts.push("abstract, surreal, dreamlike, non-representational, psychedelic");
  }

  // MEDIUM: photography/digital ↔ traditional art (Deck A Knob 2)
  if (medium < 0.2) {
    parts.push("professional photography, DSLR, cinematic");
  } else if (medium < 0.4) {
    parts.push("digital art, 3D render, CGI");
  } else if (medium < 0.6) {
    parts.push("mixed media, digital painting");
  } else if (medium < 0.8) {
    parts.push("oil painting, acrylic, canvas texture, brushstrokes");
  } else {
    parts.push("watercolor, pencil sketch, charcoal, hand-drawn, traditional art");
  }

  // EMOTION: calm ↔ chaotic (Deck B Knob 1)
  if (emotion < 0.3) {
    parts.push("calm, serene, peaceful, tranquil, zen");
  } else if (emotion > 0.7) {
    parts.push("intense, dramatic, chaotic, explosive, dynamic energy");
  }

  // DETAIL: soft ↔ sharp (Deck A Knob 3)
  if (detail < 0.3) {
    parts.push("soft focus, dreamy, gentle blur, ethereal");
  } else if (detail > 0.7) {
    parts.push("hyper-detailed, intricate details, sharp focus, 8K");
  }

  // LIGHTING: dark ↔ bright (Deck A Bass)
  if (lighting < 0.3) {
    parts.push("dark, moody, dramatic shadows, chiaroscuro, noir");
  } else if (lighting > 0.7) {
    parts.push("bright, sunny, golden hour, high-key, radiant");
  }

  // COLOR: muted ↔ vibrant (Deck B Knob 2)
  if (color < 0.3) {
    parts.push("muted colors, desaturated, monochrome, subtle palette");
  } else if (color > 0.7) {
    parts.push("vibrant colors, saturated, bold palette, vivid, colorful");
  }

  // TEXTURE: smooth ↔ gritty (Deck B Knob 3)
  if (texture < 0.3) {
    parts.push("smooth, clean, polished, pristine surface");
  } else if (texture > 0.7) {
    parts.push("textured, gritty, grainy, rough, film grain, noise");
  }

  // ERA: vintage ↔ futuristic (Deck B Bass or FX)
  if (era < 0.3) {
    parts.push("vintage, retro, nostalgic, 1970s, analog, film photography");
  } else if (era > 0.7) {
    parts.push("futuristic, sci-fi, cyberpunk, neon, holographic, tech");
  }

  // Always add quality boosters
  parts.push("masterpiece, high quality, professional");

  return parts.join(", ");
}
