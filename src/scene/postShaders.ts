import * as THREE from 'three';

const FULLSCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const ANIME_CEL_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uBrightness: { value: 0.08 },
    uContrast: { value: 1.12 },
    uSaturation: { value: 1.30 },
    uHighlightThreshold: { value: 0.62 },
    uShadowThreshold: { value: 0.32 },
    uEdgeThreshold: { value: 0.16 },
    uOutlineColor: { value: new THREE.Color('#121421') },
  },
  vertexShader: FULLSCREEN_VERT,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uBrightness;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uHighlightThreshold;
    uniform float uShadowThreshold;
    uniform float uEdgeThreshold;
    uniform vec3 uOutlineColor;
    varying vec2 vUv;

    float calcLuma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    void main() {
      vec2 px = (vec2(1.0) / max(uResolution, vec2(1.0))) * 1.15;
      vec3 raw = texture2D(tDiffuse, vUv).rgb;

      // Boost exposure & contrast so anime cel never looks dark or muddy
      vec3 col = clamp((raw - 0.5) * uContrast + 0.5 + uBrightness, 0.0, 1.0);

      // Sobel edge detection using BOTH luminance and RGB color contrast
      vec3 tl = texture2D(tDiffuse, vUv + vec2(-px.x, -px.y)).rgb;
      vec3 tr = texture2D(tDiffuse, vUv + vec2( px.x, -px.y)).rgb;
      vec3 bl = texture2D(tDiffuse, vUv + vec2(-px.x,  px.y)).rgb;
      vec3 br = texture2D(tDiffuse, vUv + vec2( px.x,  px.y)).rgb;

      vec3 gxRgb = (tr + br) - (tl + bl);
      vec3 gyRgb = (bl + br) - (tl + tr);
      float lumaGrad = length(vec2(calcLuma(gxRgb), calcLuma(gyRgb)));
      float colorGrad = max(length(gxRgb), length(gyRgb)) * 0.65;
      float edge = smoothstep(uEdgeThreshold, uEdgeThreshold + 0.10, max(lumaGrad, colorGrad));

      // 3 distinct bright cel bands: highlight, mid-tone, soft lifted cool shadow
      float luma = calcLuma(col);
      float targetLuma;
      vec3 bandTint;
      if (luma >= uHighlightThreshold) {
        targetLuma = 0.94;
        bandTint = vec3(1.03, 1.02, 0.99);
      } else if (luma >= uShadowThreshold) {
        targetLuma = 0.68;
        bandTint = vec3(1.00, 1.01, 1.03);
      } else {
        targetLuma = 0.42;
        bandTint = vec3(0.90, 0.95, 1.08);
      }

      float ratio = targetLuma / max(luma, 0.08);
      vec3 cel = mix(col, col * ratio * bandTint, 0.72);

      // 1.3x vibrant anime color saturation
      float celLuma = calcLuma(cel);
      cel = mix(vec3(celLuma), cel, uSaturation);

      vec3 outCol = mix(cel, uOutlineColor, edge * 0.92);
      gl_FragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
    }
  `,
};

export const ANIMATED_PAINTERLY_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uColorSteps: { value: 7.0 },
    uQuantStrength: { value: 0.80 },
    uSaturation: { value: 1.18 },
    uSharpness: { value: 0.28 },
    uOutlineThreshold: { value: 0.24 },
    uOutlineOpacity: { value: 0.62 },
    uOutlineColor: { value: new THREE.Color('#1c1e29') },
  },
  vertexShader: FULLSCREEN_VERT,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uColorSteps;
    uniform float uQuantStrength;
    uniform float uSaturation;
    uniform float uSharpness;
    uniform float uOutlineThreshold;
    uniform float uOutlineOpacity;
    uniform vec3 uOutlineColor;
    varying vec2 vUv;

    float calcLuma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    void main() {
      vec2 px = (vec2(1.0) / max(uResolution, vec2(1.0))) * 0.9;
      vec3 c0 = texture2D(tDiffuse, vUv).rgb;
      vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, -px.y)).rgb;
      vec3 s = texture2D(tDiffuse, vUv + vec2(0.0,  px.y)).rgb;
      vec3 e = texture2D(tDiffuse, vUv + vec2( px.x, 0.0)).rgb;
      vec3 w = texture2D(tDiffuse, vUv + vec2(-px.x, 0.0)).rgb;

      // Crisp micro-contrast / rim sharpness (no blur!)
      vec3 avg = (n + s + e + w) * 0.25;
      vec3 sharp = clamp(c0 + (c0 - avg) * uSharpness, 0.0, 1.0);

      // Sharp 7-step stylized cartoon quantization
      vec3 quant = floor(sharp * uColorSteps + 0.5) / uColorSteps;
      vec3 toon = mix(sharp, quant, uQuantStrength);

      // Subtle warm daylight vibrancy (neutral white point, NO yellow wash)
      toon *= vec3(1.03, 1.01, 0.985);
      float luma = calcLuma(toon);
      toon = mix(vec3(luma), toon, uSaturation);

      // Thin clean hand-animated outlines
      vec3 gx = e - w;
      vec3 gy = s - n;
      float edgeMag = max(length(vec2(calcLuma(gx), calcLuma(gy))), max(length(gx), length(gy)) * 0.6);
      float edge = smoothstep(uOutlineThreshold, uOutlineThreshold + 0.12, edgeMag);

      vec3 outCol = mix(toon, uOutlineColor, edge * uOutlineOpacity);
      gl_FragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
    }
  `,
};

export const PENCIL_SKETCH_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uPaperColor: { value: new THREE.Color('#f1ebdf') },
    uInkColor: { value: new THREE.Color('#18181c') },
    uHatchDensity: { value: 280.0 },
    uEdgeSensitivity: { value: 0.12 },
  },
  vertexShader: FULLSCREEN_VERT,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform vec3 uPaperColor;
    uniform vec3 uInkColor;
    uniform float uHatchDensity;
    uniform float uEdgeSensitivity;
    varying vec2 vUv;

    float calcLuma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 px = (vec2(1.0) / max(uResolution, vec2(1.0))) * 1.15;
      float luma = calcLuma(texture2D(tDiffuse, vUv).rgb);

      float lN = calcLuma(texture2D(tDiffuse, vUv + vec2(0.0, -px.y)).rgb);
      float lS = calcLuma(texture2D(tDiffuse, vUv + vec2(0.0,  px.y)).rgb);
      float lE = calcLuma(texture2D(tDiffuse, vUv + vec2( px.x, 0.0)).rgb);
      float lW = calcLuma(texture2D(tDiffuse, vUv + vec2(-px.x, 0.0)).rgb);
      float edge = smoothstep(uEdgeSensitivity, uEdgeSensitivity + 0.14, abs(lE - lW) + abs(lS - lN));

      vec2 uvH = vUv * vec2(uHatchDensity * 1.65, uHatchDensity);
      float h1 = sin((uvH.x + uvH.y) * 3.14159);
      float h2 = sin((uvH.x - uvH.y) * 3.14159);
      float h3 = sin((uvH.y * 1.35 + uvH.x * 0.25) * 3.14159);

      float ink = 0.0;
      if (luma < 0.72) ink += smoothstep(0.55, 0.92, h1) * 0.36;
      if (luma < 0.48) ink += smoothstep(0.45, 0.88, h2) * 0.44;
      if (luma < 0.26) ink += smoothstep(0.35, 0.85, h3) * 0.54;

      float grain = (hash21(floor(vUv * vec2(1280.0, 720.0))) - 0.5) * 0.07;
      float stroke = clamp(ink + edge * 0.94, 0.0, 1.0);
      vec3 col = mix(uPaperColor + grain, uInkColor, stroke);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};
