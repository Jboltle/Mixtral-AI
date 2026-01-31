import { NextRequest, NextResponse } from "next/server";
import { fal } from "@fal-ai/client";
import { buildRemixPrompt } from "@/lib/fal";

// Configure fal for server-side
fal.config({
  credentials: process.env.FAL_KEY,
});

export async function POST(request: NextRequest) {
  try {
    // Check for FAL_KEY
    if (!process.env.FAL_KEY) {
      console.error("[Snapshot] FAL_KEY environment variable is not set!");
      return NextResponse.json(
        { error: "FAL_KEY not configured" },
        { status: 500 }
      );
    }

    const { imageA, imageB, crossfade, realism, medium, emotion, detail, lighting, color, texture, era } = await request.json();

    if (!imageA || !imageB) {
      return NextResponse.json(
        { error: "Both image URLs (imageA and imageB) are required" },
        { status: 400 }
      );
    }

    console.log("[Snapshot] Starting image-to-image transformation pipeline");
    console.log("[Snapshot] Image A:", imageA);
    console.log("[Snapshot] Image B:", imageB);
    
    // Validate URLs are accessible (must be http/https, not local paths)
    const isValidUrl = (url: string) => url.startsWith('http://') || url.startsWith('https://');
    if (!isValidUrl(imageA) || !isValidUrl(imageB)) {
      console.error("[Snapshot] Invalid URLs - must be http/https, got:", { imageA, imageB });
      return NextResponse.json(
        { error: "Images must be publicly accessible URLs (http/https)" },
        { status: 400 }
      );
    }
    
    const cf = crossfade ?? 0.5;

    // Get style knob values (0-1 range)
    const r = realism ?? 0.5;    // low=realistic, high=surreal
    const m = medium ?? 0.5;     // low=digital, high=traditional
    const e = emotion ?? 0.5;    // low=calm, high=intense
    const er = era ?? 0.5;       // low=retro, high=futuristic

    console.log("[Snapshot] Knobs - Realism:", r.toFixed(2), "Medium:", m.toFixed(2), 
                "Emotion:", e.toFixed(2), "Era:", er.toFixed(2));

    // Step 1: Blend the two images using dissolve
    console.log("[Snapshot] Step 1: Blending images (crossfade:", cf.toFixed(2), ")...");
    const dissolveResult = await fal.subscribe("fal-ai/post-processing/dissolve", {
      input: {
        image_url: imageA,
        dissolve_image_url: imageB,
        dissolve_factor: cf,
      },
      logs: true,
      onQueueUpdate: (update) => {
        if (update.status === "IN_PROGRESS") {
          console.log("[Snapshot] Dissolve processing...");
        }
      },
    });
    
    const dissolveData = (dissolveResult as any).data || dissolveResult;
    const blendedUrl = dissolveData?.images?.[0]?.url 
      || dissolveData?.image?.url 
      || dissolveData?.output?.url;
    
    if (!blendedUrl) {
      console.error("[Snapshot] Dissolve failed:", dissolveResult);
      return NextResponse.json(
        { error: "Failed to blend images" },
        { status: 500 }
      );
    }
    console.log("[Snapshot] Blended URL:", blendedUrl);

    // Step 2: Build a transformation prompt based on knobs
    const promptParts: string[] = [];
    
    // Core quality terms
    promptParts.push("masterpiece", "best quality", "highly detailed");
    
    // Realism spectrum: low = photorealistic, high = surreal/fantasy
    if (r < 0.3) {
      promptParts.push("photorealistic", "ultra realistic", "8k uhd", "dslr quality");
    } else if (r < 0.5) {
      promptParts.push("realistic", "detailed", "natural lighting");
    } else if (r < 0.7) {
      promptParts.push("stylized", "artistic interpretation", "enhanced colors");
    } else {
      promptParts.push("surreal", "dreamlike", "fantasy", "magical realism", "ethereal");
    }
    
    // Medium spectrum: low = digital/clean, high = traditional/textured
    if (m < 0.3) {
      promptParts.push("digital art", "clean lines", "sharp details", "modern");
    } else if (m < 0.5) {
      promptParts.push("digital painting", "polished", "refined");
    } else if (m < 0.7) {
      promptParts.push("painterly", "artistic", "textured brushstrokes");
    } else {
      promptParts.push("oil painting", "traditional media", "impasto", "visible brushwork");
    }
    
    // Emotion spectrum: low = calm/peaceful, high = dramatic/intense
    if (e < 0.3) {
      promptParts.push("peaceful", "serene", "tranquil", "soft lighting", "gentle");
    } else if (e < 0.5) {
      promptParts.push("calm", "balanced", "harmonious");
    } else if (e < 0.7) {
      promptParts.push("dynamic", "vibrant", "energetic");
    } else {
      promptParts.push("dramatic", "intense", "cinematic lighting", "epic", "powerful");
    }
    
    // Era spectrum: low = retro/vintage, high = futuristic/modern
    if (er < 0.3) {
      promptParts.push("vintage", "retro", "1970s aesthetic", "film grain", "nostalgic");
    } else if (er < 0.5) {
      promptParts.push("classic", "timeless", "elegant");
    } else if (er < 0.7) {
      promptParts.push("contemporary", "modern", "current");
    } else {
      promptParts.push("futuristic", "cyberpunk", "neon", "sci-fi", "high-tech");
    }

    const transformPrompt = promptParts.join(", ");
    console.log("[Snapshot] Transform prompt:", transformPrompt);

    // Step 3: Transform using Flux image-to-image
    // Strength controls how much the AI changes the image (lower = more preservation)
    // Calculate strength based on how extreme the knobs are from center
    const avgExtremity = (Math.abs(r - 0.5) + Math.abs(m - 0.5) + Math.abs(e - 0.5) + Math.abs(er - 0.5)) / 4;
    const strength = 0.35 + (avgExtremity * 0.4); // Range: 0.35 to 0.55 - preserve original
    
    console.log("[Snapshot] Step 2: Transforming with Flux (strength:", strength.toFixed(2), ")...");
    
    const transformResult = await fal.subscribe("fal-ai/flux/dev/image-to-image", {
      input: {
        image_url: blendedUrl,
        prompt: transformPrompt,
        strength: strength,
        num_inference_steps: 28,
        guidance_scale: 3.5,
      },
      logs: true,
      onQueueUpdate: (update) => {
        if (update.status === "IN_PROGRESS") {
          console.log("[Snapshot] Flux transform processing...");
        }
      },
    });
    
    const transformData = (transformResult as any).data || transformResult;
    let finalUrl = transformData?.images?.[0]?.url;
    
    // Fallback: if Flux fails, return the blended image
    if (!finalUrl) {
      console.log("[Snapshot] Flux transform failed, returning blended image");
      finalUrl = blendedUrl;
    }

    if (!finalUrl) {
      console.error("[Snapshot] All methods failed to produce an image");
      return NextResponse.json(
        { error: "Failed to generate fused image" },
        { status: 500 }
      );
    }

    console.log("[Snapshot] Success! Final URL:", finalUrl);

    return NextResponse.json({
      success: true,
      url: finalUrl,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;
    console.error("[Snapshot] Error:", errorMessage);
    console.error("[Snapshot] Stack:", errorStack);
    
    if (errorMessage.includes("FAL_KEY")) {
      console.error("[Snapshot] FAL_KEY not configured - check .env.local");
    }
    
    return NextResponse.json(
      { error: errorMessage || "Failed to process snapshot" },
      { status: 500 }
    );
  }
}
