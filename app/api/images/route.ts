import { NextRequest, NextResponse } from "next/server";

const PEXELS_API_KEY = process.env.PEXELS_API_KEY;
const PEXELS_PHOTOS_URL = "https://api.pexels.com/v1";
const PEXELS_VIDEOS_URL = "https://api.pexels.com/videos";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface MediaResult {
  id: string;
  name: string;
  type: "image" | "video";
  url: string;
  thumbnail: string;
  width: number;
  height: number;
  photographer?: string;
  photographerUrl?: string;
  duration?: number;
  pexelsUrl: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// GET: Fetch photos or videos from Pexels
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query") || "nature";
  const page = parseInt(searchParams.get("page") || "1");
  const perPage = Math.min(parseInt(searchParams.get("per_page") || "10"), 80);
  const mediaType = searchParams.get("type") || "photos"; // "photos" or "videos"
  const curated = searchParams.get("curated") === "true";

  // If no Pexels API key, use Lorem Picsum fallback for photos
  if (!PEXELS_API_KEY) {
    console.log("[Pexels] No API key, using Lorem Picsum fallback");
    return NextResponse.json(fallbackImages(page, perPage));
  }

  try {
    if (mediaType === "videos") {
      return NextResponse.json(await fetchPexelsVideos(query, page, perPage));
    } else {
      return NextResponse.json(await fetchPexelsPhotos(query, page, perPage, curated));
    }
  } catch (error) {
    console.error("[Pexels] API error:", error);
    return NextResponse.json(fallbackImages(page, perPage));
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Fetch Pexels Photos
// ─────────────────────────────────────────────────────────────────────────────

async function fetchPexelsPhotos(query: string, page: number, perPage: number, curated: boolean) {
  const endpoint = curated
    ? `${PEXELS_PHOTOS_URL}/curated?per_page=${perPage}&page=${page}`
    : `${PEXELS_PHOTOS_URL}/search?query=${encodeURIComponent(query)}&per_page=${perPage}&page=${page}`;

  const response = await fetch(endpoint, {
    headers: { Authorization: PEXELS_API_KEY! },
  });

  if (!response.ok) {
    throw new Error(`Pexels API error: ${response.status}`);
  }

  const data = await response.json();

  const media: MediaResult[] = data.photos.map((photo: any) => ({
    id: `pexels-photo-${photo.id}`,
    name: photo.alt || `Photo ${photo.id}`,
    type: "image" as const,
    url: photo.src.large2x,
    thumbnail: photo.src.medium,
    width: photo.width,
    height: photo.height,
    photographer: photo.photographer,
    photographerUrl: photo.photographer_url,
    pexelsUrl: photo.url,
  }));

  return {
    media,
    total: data.total_results,
    page,
    perPage,
    source: "pexels",
    type: "photos",
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Fetch Pexels Videos
// ─────────────────────────────────────────────────────────────────────────────

async function fetchPexelsVideos(query: string, page: number, perPage: number) {
  const endpoint = `${PEXELS_VIDEOS_URL}/search?query=${encodeURIComponent(query)}&per_page=${perPage}&page=${page}`;

  const response = await fetch(endpoint, {
    headers: { Authorization: PEXELS_API_KEY! },
  });

  if (!response.ok) {
    throw new Error(`Pexels Videos API error: ${response.status}`);
  }

  const data = await response.json();

  const media: MediaResult[] = data.videos.map((video: any) => {
    // Find the best quality video file (prefer HD)
    const hdFile = video.video_files.find((f: any) => f.quality === "hd" && f.width >= 1280);
    const sdFile = video.video_files.find((f: any) => f.quality === "sd");
    const videoFile = hdFile || sdFile || video.video_files[0];

    return {
      id: `pexels-video-${video.id}`,
      name: `Video ${video.id}`,
      type: "video" as const,
      url: videoFile?.link || "",
      thumbnail: video.image,
      width: video.width,
      height: video.height,
      photographer: video.user?.name,
      photographerUrl: video.user?.url,
      duration: video.duration,
      pexelsUrl: video.url,
    };
  });

  return {
    media,
    total: data.total_results,
    page,
    perPage,
    source: "pexels",
    type: "videos",
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Fallback (Lorem Picsum) when no API key
// ─────────────────────────────────────────────────────────────────────────────

function fallbackImages(page: number, perPage: number) {
  const media: MediaResult[] = [];
  const startId = (page - 1) * perPage + 1;

  for (let i = 0; i < perPage; i++) {
    const id = startId + i;
    media.push({
      id: `picsum-${id}`,
      name: `Photo ${id}`,
      type: "image",
      url: `https://picsum.photos/id/${id}/1920/1080`,
      thumbnail: `https://picsum.photos/id/${id}/400/300`,
      width: 1920,
      height: 1080,
      photographer: "Lorem Picsum",
      pexelsUrl: "",
    });
  }

  return {
    media,
    total: 1000,
    page,
    perPage,
    source: "picsum",
    type: "photos",
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// POST: Search with category mapping
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  const { category, type } = await request.json();

  const categoryQueries: Record<string, string> = {
    portrait: "portrait face closeup",
    landscape: "landscape nature scenic",
    abstract: "abstract art colorful",
    city: "city urban street night",
    dance: "dance dancer movement",
    nature: "nature forest water",
    ocean: "ocean waves beach",
    sky: "sky clouds sunset",
  };

  const query = categoryQueries[category] || category || "art";

  const url = new URL(request.url);
  url.searchParams.set("query", query);
  url.searchParams.set("per_page", "10");
  if (type) url.searchParams.set("type", type);

  return GET(new NextRequest(url));
}
