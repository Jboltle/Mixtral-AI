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
  crossfade?: number; // 0=100% Image A, 1=100% Image B
  realism: number;    // 0=photorealistic, 1=abstract/surreal
  medium: number;     // 0=photography/digital, 1=painting/traditional
  emotion: number;    // 0=calm, 1=chaotic
  detail: number;     // 0=soft, 1=sharp
  lighting: number;   // 0=dark/moody, 1=bright/sunny
  color: number;      // 0=muted, 1=vibrant
  texture: number;    // 0=smooth, 1=gritty
  era: number;        // 0=vintage, 1=futuristic
  // New parameters
  perspective: number; // 0=close-up/macro, 1=wide/panoramic
  depth: number;       // 0=flat/2D, 1=deep 3D perspective
  atmosphere: number;  // 0=minimal/clean, 1=busy/complex
  composition: number; // 0=centered/symmetrical, 1=dynamic/asymmetric
}

// Build concise, action-oriented prompt from knob values
export function buildRemixPrompt(params: PromptParams): string {
  const { 
    realism, medium, emotion, detail, lighting, color, texture, era,
    perspective = 0.5, depth = 0.5, atmosphere = 0.5, composition = 0.5
  } = params;

  // Convert to percentages
  const pctRealism = Math.round(realism * 100);
  const pctMedium = Math.round(medium * 100);
  const pctEmotion = Math.round(emotion * 100);
  const pctDetail = Math.round(detail * 100);
  const pctLighting = Math.round(lighting * 100);
  const pctColor = Math.round(color * 100);
  const pctTexture = Math.round(texture * 100);
  const pctEra = Math.round(era * 100);
  const pctPerspective = Math.round(perspective * 100);
  const pctDepth = Math.round(depth * 100);
  const pctAtmosphere = Math.round(atmosphere * 100);
  const pctComposition = Math.round(composition * 100);

  // Build concise prompt - only add modifiers when knobs are pushed to extremes
  const styleParts: string[] = [];
  
  // Realism/Abstraction
  if (pctRealism < 30) {
    styleParts.push("photorealistic, hyperreal, lifelike");
  } else if (pctRealism > 70) {
    styleParts.push("abstract, surreal, dreamlike, psychedelic");
  } else if (pctRealism < 45) {
    styleParts.push("realistic, natural");
  } else if (pctRealism > 55) {
    styleParts.push("stylized, artistic");
  }
  
  // Medium
  if (pctMedium < 30) {
    styleParts.push("photography, cinematic, DSLR");
  } else if (pctMedium > 70) {
    styleParts.push("oil painting, brushstrokes, canvas texture");
  } else if (pctMedium < 45) {
    styleParts.push("digital art");
  } else if (pctMedium > 55) {
    styleParts.push("painted, traditional art");
  }
  
  // Emotion
  if (pctEmotion < 30) {
    styleParts.push("calm, serene, peaceful, zen");
  } else if (pctEmotion > 70) {
    styleParts.push("intense, dramatic, chaotic, dynamic");
  }
  
  // Detail
  if (pctDetail < 30) {
    styleParts.push("soft focus, dreamy, ethereal");
  } else if (pctDetail > 70) {
    styleParts.push("hyper-detailed, sharp, intricate, 8K");
  }
  
  // Lighting
  if (pctLighting < 30) {
    styleParts.push("dark, moody, dramatic shadows, noir");
  } else if (pctLighting > 70) {
    styleParts.push("bright, sunny, golden hour, radiant");
  }
  
  // Color
  if (pctColor < 30) {
    styleParts.push("muted colors, desaturated, monochrome");
  } else if (pctColor > 70) {
    styleParts.push("vibrant colors, saturated, bold palette");
  }
  
  // Texture
  if (pctTexture < 30) {
    styleParts.push("smooth, clean, polished");
  } else if (pctTexture > 70) {
    styleParts.push("textured, gritty, film grain");
  }
  
  // Era
  if (pctEra < 30) {
    styleParts.push("vintage, retro, 1970s, nostalgic");
  } else if (pctEra > 70) {
    styleParts.push("futuristic, sci-fi, cyberpunk, neon");
  }
  
  // Perspective
  if (pctPerspective < 30) {
    styleParts.push("close-up, macro, intimate portrait, detailed face");
  } else if (pctPerspective > 70) {
    styleParts.push("wide angle, panoramic, landscape view, establishing shot");
  }
  
  // Depth
  if (pctDepth < 30) {
    styleParts.push("flat, 2D illustration, graphic design, minimal depth");
  } else if (pctDepth > 70) {
    styleParts.push("deep perspective, 3D depth, volumetric, layered foreground and background");
  }
  
  // Atmosphere
  if (pctAtmosphere < 30) {
    styleParts.push("minimalist, clean, negative space, simple composition");
  } else if (pctAtmosphere > 70) {
    styleParts.push("complex, busy, detailed environment, rich background elements");
  }
  
  // Composition
  if (pctComposition < 30) {
    styleParts.push("centered, symmetrical, balanced composition, formal");
  } else if (pctComposition > 70) {
    styleParts.push("dynamic composition, rule of thirds, asymmetric, diagonal lines");
  }
  
  // Always add quality boosters
  styleParts.push("masterpiece", "high quality", "professional", "award-winning");
  
  const prompt = styleParts.join(", ");
  
  return prompt;
}
