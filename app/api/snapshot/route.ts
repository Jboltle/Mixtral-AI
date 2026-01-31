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

    console.log("[Snapshot] Starting two-image blend + stylize pipeline");
    console.log("[Snapshot] Image A:", imageA);
    console.log("[Snapshot] Image B:", imageB);
    console.log("[Snapshot] Crossfade (dissolve factor):", crossfade);
    console.log("[Snapshot] Knob values - Realism:", realism, "Medium:", medium, "Emotion:", emotion, "Detail:", detail, "Lighting:", lighting, "Color:", color, "Texture:", texture, "Era:", era);

    // Step 1: Blend the two images using dissolve
    console.log("[Snapshot] Step 1: Blending images with dissolve...");
    const dissolveResult = await fal.subscribe("fal-ai/post-processing/dissolve", {
      input: {
        image_url: imageA,
        dissolve_image_url: imageB,
        dissolve_factor: crossfade ?? 0.5, // Use crossfader value as blend factor
      },
      logs: true,
      onQueueUpdate: (update) => {
        if (update.status === "IN_PROGRESS") {
          console.log("[Snapshot] Dissolve processing...");
        }
      },
    });

    // Log full response to understand structure
    console.log("[Snapshot] Dissolve result keys:", Object.keys(dissolveResult as object));
    console.log("[Snapshot] Dissolve result:", JSON.stringify(dissolveResult, null, 2));

    // The fal.subscribe returns { data, requestId } - the actual result is in data
    const dissolveData = (dissolveResult as any).data || dissolveResult;
    const blendedUrl = dissolveData?.images?.[0]?.url 
      || dissolveData?.image?.url 
      || dissolveData?.output?.url
      || dissolveData?.url;
    console.log("[Snapshot] Blended image URL:", blendedUrl);

    if (!blendedUrl) {
      console.error("[Snapshot] Dissolve failed - no blended image in response");
      console.error("[Snapshot] Full dissolve response:", dissolveResult);
      return NextResponse.json(
        { error: "Failed to blend images - unexpected response format" },
        { status: 500 }
      );
    }

    // Step 2: Apply AI stylization to the blended image
    console.log("[Snapshot] Step 2: Applying AI stylization...");
    const prompt = buildRemixPrompt({
      realism: realism ?? 0.5,
      medium: medium ?? 0.5,
      emotion: emotion ?? 0.5,
      detail: detail ?? 0.5,
      lighting: lighting ?? 0.5,
      color: color ?? 0.5,
      texture: texture ?? 0.5,
      era: era ?? 0.5,
    });
    console.log("[Snapshot] Style prompt:", prompt);

    const stylizeResult = await fal.subscribe("fal-ai/fast-sdxl/image-to-image", {
      input: {
        image_url: blendedUrl,
        prompt: prompt,
        negative_prompt: "blurry, low quality, distorted, ugly, deformed",
        strength: 0.65,
        num_inference_steps: 25,
        guidance_scale: 7.5,
      },
      logs: true,
      onQueueUpdate: (update) => {
        if (update.status === "IN_PROGRESS") {
          console.log("[Snapshot] Stylize processing...");
        }
      },
    });

    console.log("[Snapshot] Stylize result keys:", Object.keys(stylizeResult as object));
    
    // Handle both { data, requestId } and direct result formats
    const stylizeData = (stylizeResult as any).data || stylizeResult;
    const finalUrl = stylizeData?.images?.[0]?.url;
    console.log("[Snapshot] Final styled URL:", finalUrl);

    if (!finalUrl) {
      console.error("[Snapshot] Stylize failed - no output image");
      console.error("[Snapshot] Full stylize response:", stylizeResult);
      return NextResponse.json(
        { error: "Failed to stylize blended image" },
        { status: 500 }
      );
    }

    console.log("[Snapshot] Success! Two-stage pipeline complete");

    return NextResponse.json({
      success: true,
      url: finalUrl,
      blendedUrl: blendedUrl, // Also return intermediate result if useful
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
