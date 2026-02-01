/**
 * GLSL Shaders for Visual DJ
 * 
 * Handles:
 * - Deck A/B crossfade
 * - Position/Scale (jog wheels + volume faders)
 * 
 * Note: All style knobs only affect AI prompts, not real-time shaders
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

// Video textures
uniform sampler2D uDeckA;
uniform sampler2D uDeckB;

// Control uniforms (0.0 - 1.0)
uniform float uCrossfade;  // 0=Deck A, 1=Deck B
uniform float uPositionAX; // Deck A pan X: 0=left, 0.5=center, 1=right
uniform float uPositionAY; // Deck A pan Y: 0=top, 0.5=center, 1=bottom
uniform float uPositionBX; // Deck B pan X
uniform float uPositionBY; // Deck B pan Y
uniform float uScaleA;     // 0.5-2.0 zoom for Deck A (volume fader A)
uniform float uScaleB;     // 0.5-2.0 zoom for Deck B (volume fader B)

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

void main() {
  vec2 baseUv = vUv;
  
  // Transform UV for each deck with individual position and scale
  vec2 positionA = vec2(uPositionAX, uPositionAY);
  vec2 positionB = vec2(uPositionBX, uPositionBY);
  vec2 uvA = transformUV(baseUv, positionA, uScaleA);
  vec2 uvB = transformUV(baseUv, positionB, uScaleB);
  
  // Check bounds and render black outside the image
  bool inBoundsA = isInBounds(uvA);
  bool inBoundsB = isInBounds(uvB);
  
  // Sample both decks (black if out of bounds)
  vec3 deckA = inBoundsA ? texture2D(uDeckA, uvA).rgb : vec3(0.0);
  vec3 deckB = inBoundsB ? texture2D(uDeckB, uvB).rgb : vec3(0.0);
  
  // Crossfade between decks
  vec3 color = mix(deckA, deckB, uCrossfade);
  
  gl_FragColor = vec4(color, 1.0);
}
`;
