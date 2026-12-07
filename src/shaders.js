import * as THREE from 'three';

/**
 * Custom Black Glitch Liquid Material (黑色错误化液体)
 * Glossy dark tar-like corruption fluid with Pibby-style RGB flickering static blocks,
 * animated surface undulations, and wet eerie rim sheen.
 */
export function createGlitchLiquidMaterial(options = {}) {
  const {
    pulseStrength = 1.0,
    glitchIntensity = 0.85,
    displacementScale = 0.018,
    opacity = 0.97,
    transparent = false
  } = options;

  return new THREE.ShaderMaterial({
    transparent,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uCorruption: { value: 0.25 },
      uBreath: { value: 0.5 },
      uSurge: { value: 0.0 },
      uGlitchIntensity: { value: glitchIntensity },
      uDisplacement: { value: displacementScale },
      uPulseStrength: { value: pulseStrength },
      uOpacity: { value: opacity }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uCorruption;
      uniform float uSurge;
      uniform float uDisplacement;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      varying float vWave;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vUv = uv;
        vec3 pos = position;
        float t = uTime * (1.6 + uSurge * 2.5);
        float w1 = sin(pos.x * 7.5 + t * 1.4) * cos(pos.y * 6.5 - t * 1.8);
        float w2 = sin(pos.z * 9.0 - t * 2.1 + pos.y * 4.0) * 0.5;
        float wave = (w1 + w2) * 0.5;
        vWave = wave;

        // Subtle organic liquid boil + glitch jitter
        float jitter = step(0.92, hash(floor(pos * 12.0) + floor(uTime * 14.0))) * (0.012 + uSurge * 0.025);
        pos += normal * (wave * uDisplacement * (0.6 + uCorruption * 0.8 + uSurge * 1.2) + jitter);

        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCorruption;
      uniform float uBreath;
      uniform float uSurge;
      uniform float uGlitchIntensity;
      uniform float uOpacity;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      varying float vWave;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

        // Overhead spotlight specular for wet black tar look
        vec3 L1 = normalize(vec3(0.0, 3.6, 0.6) - vWorldPos);
        vec3 H1 = normalize(L1 + V);
        float spec1 = pow(max(dot(N, H1), 0.0), 42.0);

        vec3 L2 = normalize(vec3(-1.4, 1.5, 1.8) - vWorldPos);
        vec3 H2 = normalize(L2 + V);
        float spec2 = pow(max(dot(N, H2), 0.0), 28.0) * 0.45;

        // Deep pitch-black oil base with subtle dark violet-indigo wet reflection
        vec3 baseCol = vec3(0.012, 0.010, 0.018);
        baseCol += vec3(0.06, 0.04, 0.11) * fresnel * (0.65 + uBreath * 0.55);
        baseCol += vec3(0.32, 0.28, 0.42) * (spec1 * 0.55 + spec2 * 0.35);

        // Pibby-signature RGB corrupted static blocks dancing inside the black liquid
        float tSnap = floor(uTime * (9.0 + uSurge * 12.0));
        vec2 blockUv = floor(vec2(vWorldPos.x * 16.0 + vWorldPos.z * 11.0, vWorldPos.y * 22.0 - uTime * 2.2));
        float rnd = hash21(blockUv + tSnap * 0.37);

        float stripUv = floor(vWorldPos.y * 36.0 - uTime * 4.5);
        float stripRnd = hash21(vec2(stripUv, tSnap * 0.19));

        float glitchThreshold = 0.945 - uGlitchIntensity * (0.045 + uCorruption * 0.035 + uSurge * 0.065);
        float pixelMask = step(glitchThreshold, rnd) * step(0.55, stripRnd + 0.35);

        // Classic Pibby glitch palette: cyan, hot magenta, acid green, electric blue, stark white
        vec3 glitchCol = vec3(0.0);
        float colorPick = hash21(blockUv * 1.7 + tSnap);
        if (colorPick < 0.25) glitchCol = vec3(0.08, 0.95, 1.0);
        else if (colorPick < 0.50) glitchCol = vec3(1.0, 0.08, 0.62);
        else if (colorPick < 0.72) glitchCol = vec3(0.32, 1.0, 0.24);
        else if (colorPick < 0.88) glitchCol = vec3(0.55, 0.15, 1.0);
        else glitchCol = vec3(0.96, 0.96, 1.0);

        // Dark flowing veins
        float vein = smoothstep(0.35, 0.9, sin(vWorldPos.y * 18.0 - uTime * 3.0 + vWave * 6.0) * 0.5 + 0.5);
        baseCol += vec3(0.03, 0.01, 0.06) * vein * uCorruption;

        vec3 col = mix(baseCol, glitchCol * (0.85 + uSurge * 0.5), pixelMask * 0.85);
        // Subtle edge magenta/cyan chromatic fringe on strong surge
        col += vec3(0.18, 0.04, 0.28) * fresnel * uSurge * 0.75;

        gl_FragColor = vec4(col, uOpacity);
      }
    `
  });
}

/**
 * Expanding Floor Corruption Ocean Shader (地面黑色错误化液池)
 */
export function createFloorPoolMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uCorruption: { value: 0.2 },
      uBreath: { value: 0.5 },
      uSurge: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCorruption;
      uniform float uBreath;
      uniform float uSurge;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float dist = length(centered);
        float angle = atan(centered.y, centered.x);

        // Organic creeping puddle edge
        float edgeNoise = noise(vec2(angle * 3.0, uTime * 0.35)) * 0.22
                        + noise(centered * 5.0 - uTime * 0.45) * 0.14;
        float maxRadius = mix(0.28, 0.96, pow(uCorruption, 0.72)) + uBreath * 0.03 + uSurge * 0.08;
        float alpha = 1.0 - smoothstep(maxRadius - 0.14, maxRadius + 0.04, dist - edgeNoise * 0.45);
        if (alpha < 0.01) discard;

        // Concentric dark ripples radiating from Pibby's feet
        float ripple = sin(dist * 28.0 - uTime * 3.2) * 0.5 + 0.5;
        float ripple2 = noise(centered * 11.0 + vec2(uTime * 0.6, -uTime * 0.4));

        vec3 col = vec3(0.008, 0.007, 0.013);
        // Glossy wet dark ripple highlight
        float wetGloss = smoothstep(0.72, 0.98, ripple * 0.6 + ripple2 * 0.5) * (1.0 - dist * 0.65);
        col += vec3(0.11, 0.09, 0.18) * wetGloss * (0.65 + uBreath * 0.55);

        // Flickering Pibby RGB glitch blocks inside the floor liquid
        float tSnap = floor(uTime * (8.0 + uSurge * 10.0));
        vec2 cell = floor(centered * 26.0 + vec2(0.0, uTime * 1.4));
        float r = hash(cell + tSnap * 0.41);
        float threshold = 0.962 - uCorruption * 0.03 - uSurge * 0.055;
        float glitch = step(threshold, r);

        vec3 gCol = vec3(0.06, 0.95, 1.0);
        float pick = hash(cell * 2.1 + tSnap);
        if (pick < 0.33) gCol = vec3(1.0, 0.06, 0.58);
        else if (pick < 0.62) gCol = vec3(0.35, 1.0, 0.28);
        else if (pick < 0.85) gCol = vec3(0.58, 0.18, 1.0);

        col = mix(col, gCol * 0.9, glitch * 0.8);

        // Glowing rim where corruption creeps outward
        float rim = smoothstep(maxRadius - 0.09, maxRadius - 0.01, dist - edgeNoise * 0.45) * alpha;
        col += vec3(0.24, 0.05, 0.38) * rim * (0.5 + uSurge * 0.9);

        gl_FragColor = vec4(col, alpha * 0.95);
      }
    `
  });
}

/**
 * Injects Sheer Black Stockings (黑丝) + Creeping Black Corruption Liquid Veins
 * directly into Pibby's rigged body material (mesh11) using bind-pose coordinates.
 * Zero clipping even during extreme knee/hip animations!
 */
export function applyBodyCorruptionAndStockingsShader(material, sharedUniforms) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uCorruption = sharedUniforms.uCorruption;
    shader.uniforms.uStockingProgress = sharedUniforms.uStockingProgress;
    shader.uniforms.uSurge = sharedUniforms.uSurge;
    shader.uniforms.uBreath = sharedUniforms.uBreath;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBindPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBindPos = position;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uCorruption;
        uniform float uStockingProgress;
        uniform float uSurge;
        uniform float uBreath;
        varying vec3 vBindPos;

        float bodyHash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // In mesh11 bind-pose: Y=0 is feet, Y=-17.5 is upper thigh, Y=-40.6 is neck/shoulders
        float heightUp = -vBindPos.y;
        float legZone = step(heightUp, 17.6);
        float sockHeight = 16.9 * uStockingProgress;
        float sockWave = sin(vBindPos.x * 2.4 + vBindPos.z * 2.4) * 0.22;
        float inStocking = legZone * (1.0 - smoothstep(sockHeight - 0.35, sockHeight + 0.15, heightUp + sockWave));

        // Sheer black nylon Fresnel ("黑丝透肉感")
        vec3 viewDirApprox = normalize(vViewPosition);
        vec3 surfNorm = normalize(vNormal);
        float ndotv = abs(dot(surfNorm, viewDirApprox));
        float nylonEdge = pow(1.0 - ndotv, 1.65);

        // Translucent smoky-black nylon over pale cyan skin: denser at grazing edges, sheerer at center
        vec3 skinTint = diffuseColor.rgb * vec3(0.42, 0.44, 0.50);
        vec3 nylonDark = vec3(0.025, 0.022, 0.036);
        vec3 nylonSheen = vec3(0.16, 0.14, 0.22) * pow(ndotv, 3.2) * 0.45;
        vec3 stockingCol = mix(skinTint * 0.52, nylonDark, clamp(0.62 + nylonEdge * 0.42, 0.0, 0.97)) + nylonSheen;

        // Subtle gothic diamond/micro-mesh weave + thigh lace cuff near top edge
        float weave = (sin(vBindPos.x * 16.0 + heightUp * 14.0) * sin(vBindPos.z * 16.0 - heightUp * 14.0)) * 0.018;
        stockingCol += vec3(weave);

        // Scalloped gothic lace band right at the top of the thigh-high stockings
        float distTop = abs(heightUp - (sockHeight - 0.55));
        float laceBand = smoothstep(0.65, 0.12, distTop) * step(0.15, uStockingProgress);
        float laceScallop = smoothstep(0.1, 0.7, sin(atan(vBindPos.z - 1.8, abs(vBindPos.x) - 4.0) * 14.0));
        stockingCol = mix(stockingCol, vec3(0.06, 0.05, 0.09) + vec3(0.75, 0.72, 0.82) * laceScallop * 0.35, laceBand * 0.85);

        diffuseColor.rgb = mix(diffuseColor.rgb, stockingCol, inStocking);

        // Creeping Black Corruption Liquid stains/veins climbing Pibby's body
        float corrClimb = mix(-2.0, 44.0, uCorruption);
        float corrNoise = sin(vBindPos.x * 0.85 + uTime * 1.4) * 2.2 + cos(vBindPos.z * 1.1 - uTime * 1.1) * 1.8;
        float stainMask = (1.0 - smoothstep(corrClimb - 6.0, corrClimb + 2.0, heightUp + corrNoise));
        float veinPattern = smoothstep(0.52, 0.82,
          sin(vBindPos.x * 1.35 + heightUp * 0.55 - uTime * 1.6) * 0.5 +
          cos(vBindPos.z * 1.45 - heightUp * 0.42 + uTime * 1.2) * 0.5 + 0.35
        );
        float blackLiquidMask = stainMask * veinPattern * smoothstep(0.05, 0.9, uCorruption) * 0.78;

        // Flickering Pibby RGB pixels inside the corruption veins on her skin
        float tSnap = floor(uTime * 10.0);
        vec2 gCell = floor(vec2(vBindPos.x * 1.4, heightUp * 1.4 - uTime * 2.0));
        float gRnd = bodyHash21(gCell + tSnap * 0.31);
        float gPixel = step(0.955 - uSurge * 0.05, gRnd) * blackLiquidMask;

        vec3 corrColor = vec3(0.015, 0.012, 0.022);
        vec3 neonCol = mix(vec3(0.08, 0.95, 1.0), vec3(1.0, 0.08, 0.65), step(0.5, bodyHash21(gCell * 1.9 + tSnap)));
        diffuseColor.rgb = mix(diffuseColor.rgb, corrColor, blackLiquidMask);
        diffuseColor.rgb = mix(diffuseColor.rgb, neonCol, gPixel * 0.9);`
      );
  };
  material.needsUpdate = true;
}

/**
 * Adds subtle creeping black glitch stains to head/hair when corruption rises.
 */
export function applyCorruptionTintShader(material, sharedUniforms, intensity = 0.45) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uCorruption = sharedUniforms.uCorruption;
    shader.uniforms.uSurge = sharedUniforms.uSurge;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocalPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocalPos = position;');

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uCorruption;
        uniform float uSurge;
        varying vec3 vLocalPos;
        float headHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 19.19);
          return fract(p.x * p.y);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Slightly desaturate & darken under oppressive corruption atmosphere
        float cAmt = smoothstep(0.25, 1.0, uCorruption);
        float drip = smoothstep(0.62, 0.92, sin(vLocalPos.x * 0.85 + uTime * 1.2) * cos(vLocalPos.y * 0.55 + uTime * 0.9) + 0.45);
        float darkMask = drip * cAmt * ${intensity.toFixed(2)};

        // Slight creepy pale-desaturated tint when corrupted
        float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum) * vec3(0.88, 0.90, 0.98), cAmt * 0.28);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.015, 0.012, 0.022), darkMask);

        float tSnap = floor(uTime * 11.0);
        float gr = headHash(floor(vLocalPos.xy * 1.2) + tSnap * 0.27);
        float gMask = step(0.972 - uSurge * 0.04, gr) * cAmt;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.12, 0.72), gMask * 0.65);`
      );
  };
  material.needsUpdate = true;
}
