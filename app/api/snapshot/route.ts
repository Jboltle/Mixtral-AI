import { NextRequest, NextResponse } from "next/server";
import { fal } from "@fal-ai/client";
import { buildRemixPrompt } from "@/lib/fal";
import { readFile } from "fs/promises";
import { join } from "path";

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

    const { 
      imageA, imageB, crossfade, realism, medium, emotion, style, lighting, color, texture, era,
      perspective, depth, atmosphere, composition
    } = await request.json();

    if (!imageA || !imageB) {
      return NextResponse.json(
        { error: "Both image URLs (imageA and imageB) are required" },
        { status: 400 }
      );
    }

    console.log("[Snapshot] Starting FLUX.2 multi-image combination pipeline");
    console.log("[Snapshot] Image A:", imageA);
    console.log("[Snapshot] Image B:", imageB);
    
    // Helper to get a publicly accessible URL for an image
    // If local path, upload to FAL storage first
    const getAccessibleUrl = async (url: string): Promise<string> => {
      if (url.startsWith('http://') || url.startsWith('https://')) {
        return url;
      }
      
      // Local path - read file and upload to FAL storage
      console.log("[Snapshot] Uploading local image to FAL storage:", url);
      try {
        // Remove leading slash and construct path to public folder
        const relativePath = url.startsWith('/') ? url.slice(1) : url;
        const filePath = join(process.cwd(), 'public', relativePath);
        
        // Read the file
        const fileBuffer = await readFile(filePath);
        const blob = new Blob([fileBuffer], { type: 'image/jpeg' });
        
        // Upload to FAL storage
        const falUrl = await fal.storage.upload(blob);
        console.log("[Snapshot] Uploaded to FAL storage:", falUrl);
        return falUrl;
      } catch (error) {
        console.error("[Snapshot] Failed to upload local image:", error);
        throw new Error(`Failed to upload local image: ${url}`);
      }
    };
    
    // Get accessible URLs for both images
    let fullImageA: string;
    let fullImageB: string;
    
    try {
      [fullImageA, fullImageB] = await Promise.all([
        getAccessibleUrl(imageA),
        getAccessibleUrl(imageB),
      ]);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return NextResponse.json(
        { error: errorMessage },
        { status: 400 }
      );
    }
    
    console.log("[Snapshot] Final URL A:", fullImageA);
    console.log("[Snapshot] Final URL B:", fullImageB);
    
    const cf = crossfade ?? 0.5;

    // Get style knob values (0-1 range)
    const r = realism ?? 0.5;    // low=realistic, high=surreal
    const m = medium ?? 0.5;     // low=digital, high=traditional
    const e = emotion ?? 0.5;    // low=calm, high=intense
    const er = era ?? 0.5;       // low=retro, high=futuristic
    const st = style ?? 0.5;     // low=sketch, mid=drawing/cartoon, high=anime
    // New scene knobs
    const persp = perspective ?? 0.5;  // low=close-up, high=wide
    const dep = depth ?? 0.5;          // low=flat, high=3D
    const atmo = atmosphere ?? 0.5;    // low=minimal, high=complex
    const comp = composition ?? 0.5;   // low=centered, high=dynamic

    console.log("[Snapshot] Knobs - Realism:", r.toFixed(2), "Medium:", m.toFixed(2), 
                "Emotion:", e.toFixed(2), "Era:", er.toFixed(2), "Style:", st.toFixed(2), "Crossfade:", cf.toFixed(2));
    console.log("[Snapshot] Scene Knobs - Perspective:", persp.toFixed(2), "Depth:", dep.toFixed(2),
                "Atmosphere:", atmo.toFixed(2), "Composition:", comp.toFixed(2));

    // Build a combination prompt based on knobs
    // This tells FLUX.2 how to combine the two images
    const promptParts: string[] = [];
    
    // Core instruction - tell the model to combine both images
    // Crossfade determines which image is more dominant
    if (cf < 0.3) {
      promptParts.push("Create a new image that combines elements from both reference images. Use image 1 as the primary scene and incorporate key elements from image 2 into the background or as secondary elements.");
    } else if (cf > 0.7) {
      promptParts.push("Create a new image that combines elements from both reference images. Use image 2 as the primary scene and incorporate key elements from image 1 into the background or as secondary elements.");
    } else {
      promptParts.push("Create a new image that seamlessly blends elements from both reference images into a cohesive scene. Merge the subjects and backgrounds naturally.");
    }
    
    // Realism spectrum
    if (r < 0.3) {
      promptParts.push("Make it photorealistic with ultra-realistic details, 8K quality, like a professional photograph.");
    } else if (r < 0.5) {
      promptParts.push("Keep it realistic with natural lighting and believable details.");
    } else if (r < 0.7) {
      promptParts.push("Make it stylized with artistic interpretation and enhanced colors.");
    } else {
      promptParts.push("Make it surreal and dreamlike with fantasy elements, magical realism, and ethereal atmosphere.");
    }
    
    // Medium spectrum
    if (m < 0.3) {
      promptParts.push("Render in clean digital art style with sharp details.");
    } else if (m < 0.5) {
      promptParts.push("Render in polished digital painting style.");
    } else if (m < 0.7) {
      promptParts.push("Render with painterly brushstrokes and artistic texture.");
    } else {
      promptParts.push("Render as an oil painting with visible brushwork and impasto texture.");
    }
    
    // Style spectrum (sketch → normal → cartoon → anime)
    if (st < 0.25) {
      promptParts.push("Render in rough pencil sketch style with visible hatching, loose lines, and unfinished edges.");
    } else if (st < 0.6) {
      // Normal - no special style instruction, let other parameters drive the look
    } else if (st < 0.85) {
      promptParts.push("Render in vibrant cartoon style with bold outlines, flat colors, and exaggerated features.");
    } else {
      promptParts.push("Render in Japanese anime style with large expressive eyes, dynamic poses, cel shading, and vivid colors.");
    }
    
    // Emotion spectrum
    if (e < 0.3) {
      promptParts.push("The mood should be peaceful, serene, and tranquil with soft lighting.");
    } else if (e < 0.5) {
      promptParts.push("The mood should be calm, balanced, and harmonious.");
    } else if (e < 0.7) {
      promptParts.push("The mood should be dynamic, vibrant, and energetic.");
    } else {
      promptParts.push("The mood should be dramatic and intense with cinematic lighting and epic atmosphere.");
    }
    
    // Era spectrum
    if (er < 0.3) {
      promptParts.push("Give it a vintage retro aesthetic with film grain and nostalgic 1970s feel.");
    } else if (er < 0.5) {
      promptParts.push("Give it a classic, timeless, elegant quality.");
    } else if (er < 0.7) {
      promptParts.push("Give it a contemporary modern look.");
    } else {
      promptParts.push("Give it a futuristic cyberpunk aesthetic with neon lighting and sci-fi elements.");
    }
    
    // Perspective spectrum
    if (persp < 0.3) {
      promptParts.push("Frame as a close-up or macro shot, showing intimate detail.");
    } else if (persp > 0.7) {
      promptParts.push("Frame as a wide panoramic shot, showing the full landscape or environment.");
    }
    
    // Depth spectrum
    if (dep < 0.3) {
      promptParts.push("Use flat, 2D-like composition with minimal depth.");
    } else if (dep > 0.7) {
      promptParts.push("Create deep 3D perspective with volumetric layers, foreground and background separation.");
    }
    
    // Atmosphere spectrum
    if (atmo < 0.3) {
      promptParts.push("Keep the composition minimal and clean with negative space.");
    } else if (atmo > 0.7) {
      promptParts.push("Make the scene complex and busy with rich environmental details.");
    }
    
    // Composition spectrum
    if (comp < 0.3) {
      promptParts.push("Use centered, symmetrical composition.");
    } else if (comp > 0.7) {
      promptParts.push("Use dynamic, asymmetric composition with rule of thirds.");
    }
    
    promptParts.push("High quality, masterpiece, professionally composed. Landscape orientation, 16:9 aspect ratio, widescreen cinematic format.");

    const combinationPrompt = promptParts.join(" ");
    console.log("[Snapshot] Combination prompt:", combinationPrompt);

    // Use FLUX.2 [flex] to combine both images
    console.log("[Snapshot] Calling FLUX.2 [flex] with both images...");
    
    const flexResult = await fal.subscribe("fal-ai/flux-2-flex/edit", {
      input: {
        prompt: combinationPrompt,
        image_urls: [fullImageA, fullImageB],
        image_size: {
          width: 1920,
          height: 1080,
        },
        guidance_scale: 3.5,
        num_inference_steps: 28,
        enable_prompt_expansion: true,
      },
      logs: true,
      onQueueUpdate: (update) => {
        if (update.status === "IN_PROGRESS") {
          console.log("[Snapshot] FLUX.2 [flex] processing...");
        }
      },
    });
    
    const flexData = (flexResult as any).data || flexResult;
    let finalUrl = flexData?.images?.[0]?.url;
    
    // Fallback: if FLUX.2 fails, try dissolve as last resort
    if (!finalUrl) {
      console.log("[Snapshot] FLUX.2 [flex] failed, falling back to dissolve...");
      const dissolveResult = await fal.subscribe("fal-ai/post-processing/dissolve", {
        input: {
          image_url: fullImageA,
          dissolve_image_url: fullImageB,
          dissolve_factor: cf,
        },
        logs: true,
      });
      const dissolveData = (dissolveResult as any).data || dissolveResult;
      finalUrl = dissolveData?.images?.[0]?.url;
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
