"use client";

import { useRef, useEffect, useMemo } from "react";
import * as THREE from "three";
import { useMidiStore } from "./midiStore";
import { vertexShader, fragmentShader } from "./shaders";

// Module-level variables to survive component remounts (React StrictMode, navigation)
let lastProcessedSnapshot = 0;
let isProcessingGlobal = false;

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
  const realism = useMidiStore((s) => s.realism);
  const medium = useMidiStore((s) => s.medium);
  const emotion = useMidiStore((s) => s.emotion);
  const style = useMidiStore((s) => s.style);
  const crossfade = useMidiStore((s) => s.crossfade);
  const positionAX = useMidiStore((s) => s.positionAX);
  const positionAY = useMidiStore((s) => s.positionAY);
  const positionBX = useMidiStore((s) => s.positionBX);
  const positionBY = useMidiStore((s) => s.positionBY);
  const scaleA = useMidiStore((s) => s.scaleA);
  const scaleB = useMidiStore((s) => s.scaleB);
  // scratch is now used for composition (prompt only), not shader
  const glitch = useMidiStore((s) => s.glitch);
  const freeze = useMidiStore((s) => s.freeze);
  const activeClipA = useMidiStore((s) => s.activeClipA);
  const activeClipB = useMidiStore((s) => s.activeClipB);
  const playSnapshot = useMidiStore((s) => s.playSnapshot);
  const setLastRemixUrl = useMidiStore((s) => s.setLastRemixUrl);
  const setProcessing = useMidiStore((s) => s.setProcessing);
  const setRemixModalOpen = useMidiStore((s) => s.setRemixModalOpen);
  const setIsLoaded = useMidiStore((s) => s.setIsLoaded);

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
        uPositionAX: { value: 0.5 },
        uPositionAY: { value: 0.5 },
        uPositionBX: { value: 0.5 },
        uPositionBY: { value: 0.5 },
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
  // Map store values to shader uniforms for visual preview
  useEffect(() => {
    if (!materialRef.current) return;
    const u = materialRef.current.uniforms;
    // Map prompt controls to shader visual effects
    u.uStyle.value = realism;     // Realism controls shader style (anime ↔ sketch)
    u.uEmotion.value = emotion;   // Emotion controls shader mood
    u.uDetail.value = style;      // Style affects shader sharpness for visual feedback
    // Mixer controls
    u.uCrossfade.value = crossfade;
    u.uPositionAX.value = positionAX;
    u.uPositionAY.value = positionAY;
    u.uPositionBX.value = positionBX;
    u.uPositionBY.value = positionBY;
    u.uScaleA.value = scaleA;
    u.uScaleB.value = scaleB;
    // scratch is now used for composition (prompt only), so disable shader effect
    u.uScratch.value = 0;
    u.uGlitch.value = glitch;
  }, [realism, medium, emotion, style, crossfade, positionAX, positionAY, positionBX, positionBY, scaleA, scaleB, glitch]);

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
      loadMedia(activeClipA, videoARef.current, materialRef.current.uniforms.uDeckA, () => {
        setIsLoaded("A", true);
      });
    }
  }, [activeClipA, setIsLoaded]);

  useEffect(() => {
    if (activeClipB && materialRef.current) {
      loadMedia(activeClipB, videoBRef.current, materialRef.current.uniforms.uDeckB, () => {
        setIsLoaded("B", true);
      });
    }
  }, [activeClipB, setIsLoaded]);

  // Handle PLAY button press - send both deck images to AI for blending
  useEffect(() => {
    // Use module-level guard to prevent duplicates across remounts
    if (playSnapshot === 0) return;
    if (playSnapshot === lastProcessedSnapshot) return;
    if (isProcessingGlobal) return;

    // Update module-level state immediately to prevent race conditions
    lastProcessedSnapshot = playSnapshot;
    isProcessingGlobal = true;
    
    console.log("[WebGL] Starting AI remix...");

    const blendAndRemix = async () => {
      setProcessing(true);

      try {
        // Get current state from store
        const store = useMidiStore.getState();
        const imageA = store.activeClipA;
        const imageB = store.activeClipB;

        if (!imageA || !imageB) {
          console.error("[WebGL] Need both deck images loaded to remix");
          return;
        }

        console.log("[WebGL] Blending images with crossfade:", store.crossfade.toFixed(2));

        // Send both image URLs to API for blending + stylization
        const response = await fetch("/api/snapshot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageA,
            imageB,
            crossfade: store.crossfade,
            realism: store.realism,
            medium: store.medium,
            emotion: store.emotion,
            style: store.style,
            lighting: store.lighting,
            color: store.color,
            texture: store.texture,
            era: store.era,
            perspective: store.perspective,
            depth: store.depth,
            atmosphere: store.atmosphere,
            composition: store.composition,
          }),
        });

        const data = await response.json();

        if (data.url) {
          console.log("[WebGL] AI remix complete:", data.url);
          setLastRemixUrl(data.url);
          setRemixModalOpen(true);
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
  }, [playSnapshot, setLastRemixUrl, setProcessing, setRemixModalOpen]);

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
  uniform: { value: THREE.Texture },
  onLoaded?: () => void
) {
  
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
      
      video.play().catch(() => {});
      
      // Call onLoaded when video can play
      video.onloadeddata = () => {
        onLoaded?.();
      };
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
        texture.needsUpdate = true;
        uniform.value = texture;
        onLoaded?.();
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
    video.pause();
    const videoPath = `${path}/original.mp4`;
    video.src = videoPath;
    video.load();
    
    const videoTexture = new THREE.VideoTexture(video);
    videoTexture.minFilter = THREE.LinearFilter;
    videoTexture.magFilter = THREE.LinearFilter;
    videoTexture.generateMipmaps = false;
    uniform.value = videoTexture;
    
    video.play().catch(() => {});
    
    // Call onLoaded when video can play
    video.onloadeddata = () => {
      onLoaded?.();
    };
  }
}

// Default export for dynamic import
export default WebGLCanvas;
