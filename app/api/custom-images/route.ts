import { NextResponse } from "next/server";
import { readdir, stat } from "fs/promises";
import path from "path";

interface CustomImageItem {
  id: string;
  name: string;
  type: "image";
  url: string;
  thumbnail: string;
  width: number;
  height: number;
  photographer?: string;
  size: number;
  createdAt: number;
}

const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".gif", ".webp"];

export async function GET() {
  try {
    const imagesDir = path.join(process.cwd(), "public", "images");
    
    let files: string[] = [];
    try {
      files = await readdir(imagesDir);
    } catch {
      // Directory doesn't exist yet, return empty list
      return NextResponse.json({ media: [] });
    }

    // Filter to only image files
    const imageFiles = files.filter((file) => {
      const ext = path.extname(file).toLowerCase();
      return IMAGE_EXTENSIONS.includes(ext);
    });

    // Get file info for each image
    const mediaItems: CustomImageItem[] = await Promise.all(
      imageFiles.map(async (filename) => {
        const filepath = path.join(imagesDir, filename);
        const fileStats = await stat(filepath);
        
        // Extract timestamp and name from filename (format: timestamp_name.ext)
        const baseName = path.basename(filename, path.extname(filename));
        const parts = baseName.split("_");
        const timestamp = parseInt(parts[0]) || fileStats.mtimeMs;
        const name = parts.slice(1).join("_") || baseName;

        return {
          id: timestamp.toString(),
          name,
          type: "image" as const,
          url: `/images/${filename}`,
          thumbnail: `/images/${filename}`,
          width: 0, // Would need image processing to get actual dimensions
          height: 0,
          photographer: "Custom Upload",
          size: fileStats.size,
          createdAt: timestamp,
        };
      })
    );

    // Sort by creation time, newest first
    mediaItems.sort((a, b) => b.createdAt - a.createdAt);

    console.log("[CustomImages] Returning", mediaItems.length, "images");

    return NextResponse.json({ media: mediaItems });
  } catch (error) {
    console.error("[CustomImages] Error:", error);
    return NextResponse.json(
      { error: "Failed to list custom images", media: [] },
      { status: 500 }
    );
  }
}
