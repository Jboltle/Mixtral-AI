"use client";

import { useRef, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import * as THREE from "three";
import { useMidiStore } from "./midiStore";
import { vertexShader, fragmentShader } from "./shaders";

// Module-level variables to survive component remounts (React StrictMode, navigation)
let lastProcessedSnapshot = 0;
let isProcessingGlobal = false;

export function WebGLCanvas() {
  console.log("[WebGL] WebGLCanvas component mounted");
  const router = useRouter();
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
  const crossfade = useMidiStore((s) => s.crossfade);
  const positionX = useMidiStore((s) => s.positionX);
  const positionY = useMidiStore((s) => s.positionY);
  const scaleA = useMidiStore((s) => s.scaleA);
  const scaleB = useMidiStore((s) => s.scaleB);
  const scratch = useMidiStore((s) => s.scratch);
  const glitch = useMidiStore((s) => s.glitch);
  const freeze = useMidiStore((s) => s.freeze);
  const activeClipA = useMidiStore((s) => s.activeClipA);
  const activeClipB = useMidiStore((s) => s.activeClipB);
  const playSnapshot = useMidiStore((s) => s.playSnapshot);
  const setLastRemixUrl = useMidiStore((s) => s.setLastRemixUrl);
  const setProcessing = useMidiStore((s) => s.setProcessing);

  // Initialize Three.js
  useEffect(() => {
    console.log("[WebGL] useEffect running, containerRef:", containerRef.current);
    if (!containerRef.current) return;

    const container = containerRef.current;
    const width = container.clientWidth;
    const height = container.clientHeight;
    console.log("[WebGL] Container size:", width, "x", height);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    console.log("[WebGL] Renderer created");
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

    // Create video elements for later use
    const createVideoElement = () => {
      const video = document.createElement("video");
      video.loop = true;
      video.muted = true;
      video.playsInline = true;
      video.crossOrigin = "anonymous";
      return video;
    };

    videoARef.current = createVideoElement();
    videoBRef.current = createVideoElement();

    // Create initial textures from canvas (test pattern)
    const createTestPatternTexture = (label: string) => {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext("2d");
      if (ctx) {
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
        ctx.fillText(`Deck ${label}`, 256, 240);
        ctx.font = "14px system-ui";
        ctx.fillText("Press B to browse media", 256, 280);
      }
      
      const texture = new THREE.CanvasTexture(canvas);
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      return texture;
    };

    const textureA = createTestPatternTexture("A");
    const textureB = createTestPatternTexture("B");

    // Shader material
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uDeckA: { value: textureA },
        uDeckB: { value: textureB },
        uStyle: { value: 0.5 },
        uEmotion: { value: 0.5 },
        uDetail: { value: 0.5 },
        uCrossfade: { value: 0.5 },
        uPositionX: { value: 0.5 },
        uPositionY: { value: 0.5 },
        uScaleA: { value: 1.0 },
        uScaleB: { value: 1.0 },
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
      
      // Update video textures if they're VideoTextures with data
      const uDeckA = material.uniforms.uDeckA.value;
      const uDeckB = material.uniforms.uDeckB.value;
      
      if (uDeckA instanceof THREE.VideoTexture && videoARef.current) {
        if (videoARef.current.readyState >= videoARef.current.HAVE_CURRENT_DATA) {
          uDeckA.needsUpdate = true;
        }
      }
      if (uDeckB instanceof THREE.VideoTexture && videoBRef.current) {
        if (videoBRef.current.readyState >= videoBRef.current.HAVE_CURRENT_DATA) {
          uDeckB.needsUpdate = true;
        }
      }
      
      renderer.render(scene, camera);
    };
    animate();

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
    u.uCrossfade.value = crossfade;
    u.uPositionX.value = positionX;
    u.uPositionY.value = positionY;
    u.uScaleA.value = scaleA;
    u.uScaleB.value = scaleB;
    u.uScratch.value = scratch;
    u.uGlitch.value = glitch;
    
    // Debug: log crossfade changes
    console.log(`[WebGL] Crossfade: ${crossfade.toFixed(2)}, PosX: ${positionX.toFixed(2)}, PosY: ${positionY.toFixed(2)}, ScaleA: ${scaleA.toFixed(2)}, ScaleB: ${scaleB.toFixed(2)}`);
  }, [style, emotion, detail, crossfade, positionX, positionY, scaleA, scaleB, scratch, glitch]);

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
      console.log("[WebGL] Loading Deck A:", activeClipA);
      loadMedia(activeClipA, videoARef.current, materialRef.current.uniforms.uDeckA);
    }
  }, [activeClipA]);

  useEffect(() => {
    if (activeClipB && materialRef.current) {
      console.log("[WebGL] Loading Deck B:", activeClipB);
      loadMedia(activeClipB, videoBRef.current, materialRef.current.uniforms.uDeckB);
    }
  }, [activeClipB]);

  // Handle PLAY button press - send both deck images to AI for blending
  useEffect(() => {
    // Use module-level guard to prevent duplicates across remounts
    console.log("[WebGL] playSnapshot effect:", playSnapshot, "lastGlobal:", lastProcessedSnapshot, "processingGlobal:", isProcessingGlobal);
    
    if (playSnapshot === 0) return;
    if (playSnapshot === lastProcessedSnapshot) {
      console.log("[WebGL] Skipping - already processed this snapshot");
      return;
    }
    if (isProcessingGlobal) {
      console.log("[WebGL] Skipping - already processing globally");
      return;
    }

    // Update module-level state immediately to prevent race conditions
    lastProcessedSnapshot = playSnapshot;
    isProcessingGlobal = true;
    
    console.log("[WebGL] Starting new remix for playSnapshot:", playSnapshot);

    const blendAndRemix = async () => {
      setProcessing(true);

      try {
        // Get current state from store
        const store = useMidiStore.getState();
        const imageA = store.activeClipA;
        const imageB = store.activeClipB;
        const currentCrossfade = store.crossfade;
        const currentStyle = store.style;
        const currentEmotion = store.emotion;
        const currentDetail = store.detail;

        console.log("[WebGL] PLAY pressed - blending two images");
        console.log("[WebGL] Image A:", imageA);
        console.log("[WebGL] Image B:", imageB);
        console.log("[WebGL] Crossfade:", currentCrossfade);

        if (!imageA || !imageB) {
          console.error("[WebGL] Need both deck images loaded to remix");
          return;
        }

        // Send both image URLs to API for blending + stylization
        const response = await fetch("/api/snapshot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageA,
            imageB,
            crossfade: currentCrossfade,
            style: currentStyle,
            emotion: currentEmotion,
            detail: currentDetail,
          }),
        });

        const data = await response.json();

        if (data.url) {
          console.log("[WebGL] AI remix complete:", data.url);
          setLastRemixUrl(data.url);
          router.push("/gallery");
        } else if (data.error) {
          console.error("[WebGL] AI remix error:", data.error);
        }
      } catch (error) {
        console.error("[WebGL] Failed to blend/remix:", error);
      } finally {
        isProcessingGlobal = false;
        setProcessing(false);
      }
    };

    blendAndRemix();
  }, [playSnapshot, setLastRemixUrl, setProcessing, router]);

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
  console.log("[WebGL] loadMedia called with path:", path);
  console.log("[WebGL] isVideoUrl:", isVideoUrl(path), "isImageUrl:", isImageUrl(path));
  
  // Check if it's a video first (more specific check)
  if (isVideoUrl(path)) {
    if (video) {
      // Pause any existing video
      video.pause();
      
      // Set up video source
      video.src = path;
      video.crossOrigin = "anonymous";
      video.load();
      
      // Create a VideoTexture from the video element
      const videoTexture = new THREE.VideoTexture(video);
      videoTexture.minFilter = THREE.LinearFilter;
      videoTexture.magFilter = THREE.LinearFilter;
      videoTexture.generateMipmaps = false;
      
      // Assign the video texture to the uniform
      uniform.value = videoTexture;
      
      video.play().catch((e) => {
        console.log("[WebGL] Video autoplay blocked:", e);
      });
      console.log("[WebGL] Loading video:", path);
    }
  } else if (isImageUrl(path)) {
    // Load image
    console.log("[WebGL] Creating TextureLoader for image...");
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    loader.load(
      path,
      (texture) => {
        console.log("[WebGL] Image texture created successfully");
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.needsUpdate = true;
        uniform.value = texture;
        console.log("[WebGL] Loaded image and set uniform:", path);
      },
      (progress) => {
        console.log("[WebGL] Loading progress:", progress);
      },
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
    video.pause();
    const videoPath = `${path}/original.mp4`;
    video.src = videoPath;
    video.load();
    
    const videoTexture = new THREE.VideoTexture(video);
    videoTexture.minFilter = THREE.LinearFilter;
    videoTexture.magFilter = THREE.LinearFilter;
    videoTexture.generateMipmaps = false;
    uniform.value = videoTexture;
    
    video.play().catch((e) => {
      console.log("[WebGL] Video autoplay blocked");
    });
    console.log("[WebGL] Loading local video:", videoPath);
  }
}

// Default export for dynamic import
export default WebGLCanvas;
