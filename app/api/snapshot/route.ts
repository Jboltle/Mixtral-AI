import { NextRequest, NextResponse } from "next/server";
import { fal } from "@fal-ai/client";
import { getStylePrompt } from "@/lib/fal";
import fs from "fs/promises";
import path from "path";

// Configure fal for server-side
fal.config({
  credentials: process.env.FAL_KEY,
});

export async function POST(request: NextRequest) {
  try {
    const { imageData, styleValue } = await request.json();

    if (!imageData) {
      return NextResponse.json(
        { error: "No image data provided" },
        { status: 400 }
      );
    }

    const prompt = getStylePrompt(styleValue ?? 0.5);

    console.log("[Snapshot] Processing with prompt:", prompt);

    // Call Fal.ai
    const result = await fal.subscribe("fal-ai/fast-sdxl", {
      input: {
        image_url: imageData,
        prompt: prompt,
        negative_prompt: "blurry, low quality, distorted",
        strength: 0.65,
        num_inference_steps: 25,
        guidance_scale: 7.5,
      },
      logs: true,
      onQueueUpdate: (update) => {
        if (update.status === "IN_PROGRESS") {
          console.log("[Snapshot] Processing...");
        }
      },
    });

    // Get the generated image URL
    const generatedUrl = (result as any).images?.[0]?.url;

    if (!generatedUrl) {
      return NextResponse.json(
        { error: "No image generated" },
        { status: 500 }
      );
    }

    // Save to snapshots folder
    const timestamp = Date.now();
    const filename = `snapshot_${timestamp}.png`;
    const snapshotsDir = path.join(process.cwd(), "public", "snapshots");

    // Ensure directory exists
    await fs.mkdir(snapshotsDir, { recursive: true });

    // Download and save the image
    const imageResponse = await fetch(generatedUrl);
    const imageBuffer = await imageResponse.arrayBuffer();
    await fs.writeFile(
      path.join(snapshotsDir, filename),
      Buffer.from(imageBuffer)
    );

    console.log("[Snapshot] Saved:", filename);

    return NextResponse.json({
      success: true,
      url: generatedUrl,
      localPath: `/snapshots/${filename}`,
    });
  } catch (error) {
    console.error("[Snapshot] Error:", error);
    return NextResponse.json(
      { error: "Failed to process snapshot" },
      { status: 500 }
    );
  }
}
