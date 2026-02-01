/**
 * GLSL Shaders for Visual DJ
 * 
 * Handles:
 * - 5-way style blending (anime ← abstract ← original → painterly → sketch)
 * - Deck A/B crossfade
 * - Emotion (contrast, color grading, noise)
 * - Detail (sharpen/blur)
 * - Position/Scale (jog wheels + volume faders)
 * - Scratch/Glitch effects
 */

export const vertexShader = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const fragmentShader = /* glsl */ `
precision highp float;

varying vec2 vUv;

// Video textures - Deck A
uniform sampler2D uDeckA;

// Video textures - Deck B  
uniform sampler2D uDeckB;

// Control uniforms (0.0 - 1.0)
uniform float uStyle;      // 0=anime, 0.25=abstract, 0.5=original, 0.75=painterly, 1=sketch
uniform float uEmotion;    // 0=calm, 1=chaos
uniform float uDetail;     // 0=soft, 1=sharp
uniform float uCrossfade;  // 0=Deck A, 1=Deck B
uniform float uPositionAX; // Deck A pan X: 0=left, 0.5=center, 1=right
uniform float uPositionAY; // Deck A pan Y: 0=top, 0.5=center, 1=bottom
uniform float uPositionBX; // Deck B pan X
uniform float uPositionBY; // Deck B pan Y
uniform float uScaleA;     // 0.5-2.0 zoom for Deck A (volume fader A)
uniform float uScaleB;     // 0.5-2.0 zoom for Deck B (volume fader B)
uniform float uScratch;    // 0-1 impulse
uniform float uGlitch;     // 0-1 impulse
uniform float uTime;

// ─────────────────────────────────────────────────────────────────────────────
// Utility functions
// ─────────────────────────────────────────────────────────────────────────────

float rand(vec2 co) {
  return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
}

vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

// ─────────────────────────────────────────────────────────────────────────────
// Style effects (simulate AI styles with shader effects)
// ─────────────────────────────────────────────────────────────────────────────

// Anime style: posterize + edge detection + saturation boost
vec3 animeStyle(vec3 color, vec2 uv, sampler2D tex) {
  // Posterize (reduce color levels)
  float levels = 8.0;
  vec3 posterized = floor(color * levels) / levels;
  
  // Boost saturation
  vec3 hsv = rgb2hsv(posterized);
  hsv.y = min(1.0, hsv.y * 1.4);
  hsv.z = min(1.0, hsv.z * 1.1);
  
  return hsv2rgb(hsv);
}

// Abstract style: color shift + blur + dreamlike
vec3 abstractStyle(vec3 color, vec2 uv) {
  vec3 hsv = rgb2hsv(color);
  
  // Shift hue slightly
  hsv.x = fract(hsv.x + 0.05);
  
  // Increase saturation dramatically
  hsv.y = min(1.0, hsv.y * 1.6);
  
  // Add color bleeding
  vec3 result = hsv2rgb(hsv);
  result = mix(result, vec3(result.r * 1.2, result.g * 0.9, result.b * 1.1), 0.3);
  
  return clamp(result, 0.0, 1.0);
}

// Painterly style: soft edges + warm tones
vec3 painterlyStyle(vec3 color, vec2 uv) {
  vec3 hsv = rgb2hsv(color);
  
  // Warm shift
  hsv.x = fract(hsv.x - 0.02);
  
  // Reduce saturation slightly for oil paint look
  hsv.y *= 0.85;
  
  // Boost midtones
  hsv.z = pow(hsv.z, 0.9);
  
  return hsv2rgb(hsv);
}

// Sketch style: edge detection + desaturation
vec3 sketchStyle(vec3 color, vec2 uv, sampler2D tex) {
  // Simple edge detection using luminance
  float px = 1.0 / 1280.0;
  float py = 1.0 / 720.0;
  
  vec3 left = texture2D(tex, uv + vec2(-px, 0.0)).rgb;
  vec3 right = texture2D(tex, uv + vec2(px, 0.0)).rgb;
  vec3 up = texture2D(tex, uv + vec2(0.0, -py)).rgb;
  vec3 down = texture2D(tex, uv + vec2(0.0, py)).rgb;
  
  float lumCenter = dot(color, vec3(0.299, 0.587, 0.114));
  float lumLeft = dot(left, vec3(0.299, 0.587, 0.114));
  float lumRight = dot(right, vec3(0.299, 0.587, 0.114));
  float lumUp = dot(up, vec3(0.299, 0.587, 0.114));
  float lumDown = dot(down, vec3(0.299, 0.587, 0.114));
  
  float edge = abs(lumLeft - lumRight) + abs(lumUp - lumDown);
  edge = smoothstep(0.05, 0.15, edge);
  
  // Sketch is white paper with dark lines
  vec3 paper = vec3(0.95);
  vec3 ink = vec3(0.1);
  
  return mix(paper, ink, edge);
}

// ─────────────────────────────────────────────────────────────────────────────
// Effect processing
// ─────────────────────────────────────────────────────────────────────────────

// Apply emotion (contrast, noise, color grading)
vec3 applyEmotion(vec3 color, float emotion) {
  // Increase contrast with emotion
  float contrast = mix(1.0, 1.4, emotion);
  color = (color - 0.5) * contrast + 0.5;
  
  // Add film grain
  float grain = (rand(vUv + uTime) - 0.5) * 0.1 * emotion;
  color += vec3(grain);
  
  // Shift towards warmer/cooler based on emotion
  color.r *= mix(1.0, 1.1, emotion);
  color.b *= mix(1.0, 0.95, emotion);
  
  return clamp(color, 0.0, 1.0);
}

// Apply detail (sharpen/blur)
vec3 applyDetail(vec3 color, vec2 uv, sampler2D tex, float detail) {
  float px = 1.0 / 1280.0;
  float py = 1.0 / 720.0;
  
  // Get neighbors
  vec3 left = texture2D(tex, uv + vec2(-px, 0.0)).rgb;
  vec3 right = texture2D(tex, uv + vec2(px, 0.0)).rgb;
  vec3 up = texture2D(tex, uv + vec2(0.0, -py)).rgb;
  vec3 down = texture2D(tex, uv + vec2(0.0, py)).rgb;
  
  // Blur
  vec3 blurred = (left + right + up + down) * 0.25;
  
  // Sharpen
  vec3 sharpened = color * 2.0 - blurred;
  
  // Detail controls blend: 0 = blur, 0.5 = original, 1 = sharpen
  if (detail < 0.5) {
    return mix(blurred, color, detail * 2.0);
  } else {
    return mix(color, sharpened, (detail - 0.5) * 2.0);
  }
}

// Transform UV with position offset and scale (zoom)
vec2 transformUV(vec2 uv, vec2 position, float scale) {
  // Center the UV, apply scale (zoom), then offset by position
  // position: 0.5 = center, 0 = offset left/up, 1 = offset right/down
  vec2 offset = (position - 0.5) * 0.5; // Convert 0-1 to -0.25 to 0.25 range
  uv = (uv - 0.5) / scale + 0.5;        // Scale around center
  uv -= offset;                          // Apply position offset
  return uv;
}

// Check if UV is within valid texture bounds (0-1 range)
bool isInBounds(vec2 uv) {
  return uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0;
}

// Apply scratch (temporary distortion)
vec2 applyScratch(vec2 uv, float scratch) {
  uv.x += sin(uv.y * 20.0 + uTime * 8.0) * 0.02 * scratch;
  uv.y += cos(uv.x * 15.0 + uTime * 6.0) * 0.015 * scratch;
  return uv;
}

// Apply glitch (RGB split + scanlines)
vec3 applyGlitch(vec3 color, vec2 uv, sampler2D tex, float glitch) {
  if (glitch < 0.01) return color;
  
  // RGB split
  float offset = glitch * 0.02;
  vec3 r = texture2D(tex, uv + vec2(offset, 0.0)).rgb;
  vec3 b = texture2D(tex, uv - vec2(offset, 0.0)).rgb;
  color = vec3(r.r, color.g, b.b);
  
  // Scanlines
  float scanline = sin(uv.y * 800.0) * 0.1 * glitch;
  color -= scanline;
  
  // Random blocks
  float blockNoise = rand(floor(uv * 10.0) + floor(uTime * 10.0)) * glitch;
  if (blockNoise > 0.95) {
    color = vec3(rand(uv + uTime));
  }
  
  return clamp(color, 0.0, 1.0);
}

// ─────────────────────────────────────────────────────────────────────────────
// Main
// ─────────────────────────────────────────────────────────────────────────────

vec3 processDeck(sampler2D tex, vec2 uv) {
  vec3 color = texture2D(tex, uv).rgb;
  
  // Apply style based on uStyle value
  // 0.00 = anime, 0.25 = abstract, 0.50 = original, 0.75 = painterly, 1.00 = sketch
  
  vec3 anime = animeStyle(color, uv, tex);
  vec3 abstract = abstractStyle(color, uv);
  vec3 original = color;
  vec3 painterly = painterlyStyle(color, uv);
  vec3 sketch = sketchStyle(color, uv, tex);
  
  vec3 styled;
  
  if (uStyle < 0.25) {
    // Blend anime → abstract
    float t = uStyle / 0.25;
    styled = mix(anime, abstract, t);
  } else if (uStyle < 0.5) {
    // Blend abstract → original
    float t = (uStyle - 0.25) / 0.25;
    styled = mix(abstract, original, t);
  } else if (uStyle < 0.75) {
    // Blend original → painterly
    float t = (uStyle - 0.5) / 0.25;
    styled = mix(original, painterly, t);
  } else {
    // Blend painterly → sketch
    float t = (uStyle - 0.75) / 0.25;
    styled = mix(painterly, sketch, t);
  }
  
  return styled;
}

void main() {
  vec2 baseUv = vUv;
  
  // Apply scratch distortion to base UV
  baseUv = applyScratch(baseUv, uScratch);
  
  // Transform UV for each deck with individual position and scale
  vec2 positionA = vec2(uPositionAX, uPositionAY);
  vec2 positionB = vec2(uPositionBX, uPositionBY);
  vec2 uvA = transformUV(baseUv, positionA, uScaleA);
  vec2 uvB = transformUV(baseUv, positionB, uScaleB);
  
  // Check bounds and render black outside the image
  bool inBoundsA = isInBounds(uvA);
  bool inBoundsB = isInBounds(uvB);
  
  // Process both decks with their transformed UVs (black if out of bounds)
  vec3 deckA = inBoundsA ? processDeck(uDeckA, uvA) : vec3(0.0);
  vec3 deckB = inBoundsB ? processDeck(uDeckB, uvB) : vec3(0.0);
  
  // Crossfade between decks
  vec3 color = mix(deckA, deckB, uCrossfade);
  
  // Apply emotion (only if we have valid pixels)
  if (inBoundsA || inBoundsB) {
    color = applyEmotion(color, uEmotion);
  }
  
  // Apply detail - select texture and UV based on crossfade
  if (uCrossfade < 0.5 && inBoundsA) {
    color = applyDetail(color, uvA, uDeckA, uDetail);
  } else if (inBoundsB) {
    color = applyDetail(color, uvB, uDeckB, uDetail);
  }
  
  // Apply glitch - select texture and UV based on crossfade
  if (uCrossfade < 0.5 && inBoundsA) {
    color = applyGlitch(color, uvA, uDeckA, uGlitch);
  } else if (inBoundsB) {
    color = applyGlitch(color, uvB, uDeckB, uGlitch);
  }
  
  gl_FragColor = vec4(color, 1.0);
}
`;
