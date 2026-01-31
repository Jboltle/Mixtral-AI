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

    console.log("[Snapshot] Starting style transfer pipeline");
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

    // Get knob values with defaults
    const r = realism ?? 0.5;
    const m = medium ?? 0.5;
    const e = emotion ?? 0.5;
    const er = era ?? 0.5;

    console.log("[Snapshot] Knob values - Realism:", r.toFixed(2), "Medium:", m.toFixed(2), "Emotion:", e.toFixed(2), "Era:", er.toFixed(2));

    // Step 1: Blend the two images using dissolve
    console.log("[Snapshot] Step 1: Dissolving images (crossfade:", cf.toFixed(2), ")...");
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
      || dissolveData?.output?.url
      || dissolveData?.url;
    
    if (!blendedUrl) {
      console.error("[Snapshot] Dissolve failed:", dissolveResult);
      return NextResponse.json(
        { error: "Failed to blend images" },
        { status: 500 }
      );
    }
    console.log("[Snapshot] Blended URL:", blendedUrl);

    // Step 2: Select style based on knob positions
    // Available styles: anime_character, cartoon_3d, hand_drawn_animation, cyberpunk_future,
    // anime_game_style, comic_book_animation, animated_series, cartoon_animation, lofi_aesthetic,
    // cottagecore, dark_academia, y2k, vaporwave, liminal_space, weirdcore, dreamcore, synthwave,
    // outrun, photorealistic, hyperrealistic, digital_art, concept_art, impressionist, anime, pixel_art, claymation
    
    // Determine style based on the most extreme knob
    type StyleType = "anime_character" | "cartoon_3d" | "hand_drawn_animation" | "cyberpunk_future" |
      "anime_game_style" | "comic_book_animation" | "animated_series" | "cartoon_animation" |
      "lofi_aesthetic" | "cottagecore" | "dark_academia" | "y2k" | "vaporwave" | "liminal_space" |
      "weirdcore" | "dreamcore" | "synthwave" | "outrun" | "photorealistic" | "hyperrealistic" |
      "digital_art" | "concept_art" | "impressionist" | "anime" | "pixel_art" | "claymation";
    
    let targetStyle: StyleType = "digital_art"; // default
    
    // Find the most extreme knob (furthest from 0.5)
    const knobExtremity = [
      { name: "realism", value: r, distance: Math.abs(r - 0.5) },
      { name: "medium", value: m, distance: Math.abs(m - 0.5) },
      { name: "emotion", value: e, distance: Math.abs(e - 0.5) },
      { name: "era", value: er, distance: Math.abs(er - 0.5) },
    ];
    
    const mostExtreme = knobExtremity.reduce((a, b) => a.distance > b.distance ? a : b);
    
    // Map knob values to styles
    if (mostExtreme.name === "realism") {
      if (r < 0.25) targetStyle = "hyperrealistic";
      else if (r < 0.4) targetStyle = "photorealistic";
      else if (r > 0.75) targetStyle = "dreamcore";
      else if (r > 0.6) targetStyle = "weirdcore";
    } else if (mostExtreme.name === "medium") {
      if (m < 0.25) targetStyle = "digital_art";
      else if (m < 0.4) targetStyle = "concept_art";
      else if (m > 0.75) targetStyle = "impressionist";
      else if (m > 0.6) targetStyle = "hand_drawn_animation";
    } else if (mostExtreme.name === "emotion") {
      if (e < 0.25) targetStyle = "lofi_aesthetic";
      else if (e < 0.4) targetStyle = "cottagecore";
      else if (e > 0.75) targetStyle = "dark_academia";
      else if (e > 0.6) targetStyle = "liminal_space";
    } else if (mostExtreme.name === "era") {
      if (er < 0.25) targetStyle = "y2k";
      else if (er < 0.4) targetStyle = "vaporwave";
      else if (er > 0.75) targetStyle = "cyberpunk_future";
      else if (er > 0.6) targetStyle = "synthwave";
    }
    
    // Special overrides for cartoon styles when multiple knobs align
    if (m > 0.7 && r > 0.6) targetStyle = "cartoon_3d";
    if (m > 0.7 && e < 0.3) targetStyle = "anime_character";
    if (r > 0.8) targetStyle = "pixel_art";
    if (m > 0.85) targetStyle = "claymation";
    
    console.log("[Snapshot] Step 2: Applying style transfer -", targetStyle);
    
    // Apply style transfer
    const styleResult = await fal.subscribe("fal-ai/image-apps-v2/style-transfer", {
      input: {
        image_url: blendedUrl,
        target_style: targetStyle,
      },
      logs: true,
      onQueueUpdate: (update) => {
        if (update.status === "IN_PROGRESS") {
          console.log("[Snapshot] Style transfer processing...");
        }
      },
    });
    
    const styleData = (styleResult as any).data || styleResult;
    let finalUrl = styleData?.images?.[0]?.url;
    
    // If style transfer fails, try cartoonify as fallback for cartoon styles
    if (!finalUrl && (m > 0.6 || r > 0.6)) {
      console.log("[Snapshot] Style transfer failed, trying cartoonify...");
      const cartoonResult = await fal.subscribe("fal-ai/cartoonify", {
        input: {
          image_url: blendedUrl,
          scale: 1 + (m * 0.5), // More cartoon effect when medium is high
          guidance_scale: 3.5,
          num_inference_steps: 28,
        },
        logs: true,
      });
      const cartoonData = (cartoonResult as any).data || cartoonResult;
      finalUrl = cartoonData?.images?.[0]?.url;
    }
    
    // Ultimate fallback: return blended image
    if (!finalUrl) {
      console.log("[Snapshot] All style methods failed, returning blended image");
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
