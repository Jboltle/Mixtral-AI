"use client";

import { useRef, useEffect, useMemo } from "react";
import * as THREE from "three";
import { useMidiStore } from "./midiStore";
import { vertexShader, fragmentShader } from "./shaders";

export function WebGLCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.OrthographicCamera | null>(null);
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const videoARef = useRef<HTMLVideoElement | null>(null);
  const videoBRef = useRef<HTMLVideoElement | null>(null);
  const frameIdRef = useRef<number>(0);

  // Get state from store
  const style = useMidiStore((s) => s.style);
  const emotion = useMidiStore((s) => s.emotion);
  const detail = useMidiStore((s) => s.detail);
  const motion = useMidiStore((s) => s.motion);
  const crossfade = useMidiStore((s) => s.crossfade);
  const scratch = useMidiStore((s) => s.scratch);
  const glitch = useMidiStore((s) => s.glitch);
  const freeze = useMidiStore((s) => s.freeze);
  const activeClipA = useMidiStore((s) => s.activeClipA);
  const activeClipB = useMidiStore((s) => s.activeClipB);

  // Initialize Three.js
  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const width = container.clientWidth;
    const height = container.clientHeight;

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    sceneRef.current = scene;

    // Camera (orthographic for 2D)
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
    camera.position.z = 1;
    cameraRef.current = camera;

    // Create placeholder video textures
    const createVideoTexture = () => {
      const video = document.createElement("video");
      video.loop = true;
      video.muted = true;
      video.playsInline = true;
      video.crossOrigin = "anonymous";
      
      const texture = new THREE.VideoTexture(video);
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      
      return { video, texture };
    };

    const deckA = createVideoTexture();
    const deckB = createVideoTexture();
    videoARef.current = deckA.video;
    videoBRef.current = deckB.video;

    // Shader material
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uDeckA: { value: deckA.texture },
        uDeckB: { value: deckB.texture },
        uStyle: { value: 0.5 },
        uEmotion: { value: 0.5 },
        uDetail: { value: 0.5 },
        uMotion: { value: 0.5 },
        uCrossfade: { value: 0.5 },
        uScratch: { value: 0 },
        uGlitch: { value: 0 },
        uTime: { value: 0 },
      },
    });
    materialRef.current = material;

    // Fullscreen plane
    const geometry = new THREE.PlaneGeometry(2, 2);
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    // Handle resize
    const handleResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    // Animation loop
    const startTime = Date.now();
    const animate = () => {
      frameIdRef.current = requestAnimationFrame(animate);
      
      const elapsed = (Date.now() - startTime) / 1000;
      material.uniforms.uTime.value = elapsed;
      
      // Update video textures
      if (deckA.video.readyState >= deckA.video.HAVE_CURRENT_DATA) {
        deckA.texture.needsUpdate = true;
      }
      if (deckB.video.readyState >= deckB.video.HAVE_CURRENT_DATA) {
        deckB.texture.needsUpdate = true;
      }
      
      renderer.render(scene, camera);
    };
    animate();

    // Load a test pattern if no video
    loadTestPattern(deckA.texture);
    loadTestPattern(deckB.texture);

    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(frameIdRef.current);
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  // Update uniforms when values change
  useEffect(() => {
    if (!materialRef.current) return;
    const u = materialRef.current.uniforms;
    u.uStyle.value = style;
    u.uEmotion.value = emotion;
    u.uDetail.value = detail;
    u.uMotion.value = motion;
    u.uCrossfade.value = crossfade;
    u.uScratch.value = scratch;
    u.uGlitch.value = glitch;
    
    // Debug: log crossfade changes
    console.log(`[WebGL] Crossfade: ${crossfade.toFixed(2)}, Style: ${style.toFixed(2)}`);
  }, [style, emotion, detail, motion, crossfade, scratch, glitch]);

  // Handle freeze
  useEffect(() => {
    if (videoARef.current) {
      if (freeze) {
        videoARef.current.pause();
      } else {
        videoARef.current.play().catch(() => {});
      }
    }
    if (videoBRef.current) {
      if (freeze) {
        videoBRef.current.pause();
      } else {
        videoBRef.current.play().catch(() => {});
      }
    }
  }, [freeze]);

  // Load media when clip changes
  useEffect(() => {
    if (activeClipA && materialRef.current) {
      loadMedia(activeClipA, videoARef.current, materialRef.current.uniforms.uDeckA);
    }
  }, [activeClipA]);

  useEffect(() => {
    if (activeClipB && materialRef.current) {
      loadMedia(activeClipB, videoBRef.current, materialRef.current.uniforms.uDeckB);
    }
  }, [activeClipB]);

  return <div ref={containerRef} className="w-full h-full" />;
}

// Check if path is a video URL
function isVideoUrl(path: string): boolean {
  // Check for common video extensions or Pexels/Vimeo video URLs
  const videoExtensions = [".mp4", ".webm", ".mov", ".ogg"];
  const isVideoExt = videoExtensions.some((ext) => path.toLowerCase().includes(ext));
  const isPexelsVideo = path.includes("player.vimeo.com") || path.includes("/videos/");
  return isVideoExt || isPexelsVideo;
}

// Check if path is an image URL  
function isImageUrl(path: string): boolean {
  const imageExtensions = [".jpg", ".jpeg", ".png", ".webp", ".gif"];
  const isImageExt = imageExtensions.some((ext) => path.toLowerCase().includes(ext));
  const isPexelsPhoto = path.includes("images.pexels.com");
  return isImageExt || isPexelsPhoto;
}

// Load media (image or video) into texture
function loadMedia(
  path: string, 
  video: HTMLVideoElement | null, 
  uniform: { value: THREE.Texture }
) {
  // Check if it's a video first (more specific check)
  if (isVideoUrl(path)) {
    if (video) {
      // Direct video URL (e.g., from Pexels)
      video.src = path;
      video.crossOrigin = "anonymous";
      video.load();
      video.play().catch((e) => {
        console.log("[WebGL] Video autoplay blocked:", e);
      });
      console.log("[WebGL] Loading video:", path);
    }
  } else if (isImageUrl(path)) {
    // Load image
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    loader.load(
      path,
      (texture) => {
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        uniform.value = texture;
        console.log("[WebGL] Loaded image:", path);
      },
      undefined,
      (error) => {
        console.error("[WebGL] Failed to load image:", path, error);
      }
    );
    
    // Pause video if it was playing
    if (video) {
      video.pause();
      video.src = "";
    }
  } else if (video) {
    // Local folder path (e.g., /loops/loop_01)
    const videoPath = `${path}/original.mp4`;
    video.src = videoPath;
    video.load();
    video.play().catch((e) => {
      console.log("[WebGL] Video autoplay blocked");
    });
    console.log("[WebGL] Loading local video:", videoPath);
  }
}

// Create a test pattern texture when no video is loaded
function loadTestPattern(texture: THREE.Texture) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Gradient background
  const gradient = ctx.createLinearGradient(0, 0, 512, 512);
  gradient.addColorStop(0, "#1a1a2e");
  gradient.addColorStop(0.5, "#16213e");
  gradient.addColorStop(1, "#0f3460");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 512);

  // Grid pattern
  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.lineWidth = 1;
  for (let x = 0; x < 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y < 512; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Center text
  ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
  ctx.font = "bold 24px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("No Video Loaded", 256, 256);
  ctx.font = "14px system-ui";
  ctx.fillText("Press BROWSE to load media", 256, 290);

  // Update texture
  texture.image = canvas;
  texture.needsUpdate = true;
}

// Default export for dynamic import
export default WebGLCanvas;
