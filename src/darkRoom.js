import * as THREE from 'three';

/**
 * Generates a procedural dark concrete / distressed wall texture on an offscreen canvas.
 */
function createDarkRoomTexture(baseHex = '#101018', accentHex = '#1a1626') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle gritty stains & vertical damp streaks
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 1 + Math.random() * 6;
    const h = 4 + Math.random() * 34;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(60,48,88,0.06)';
    ctx.fillRect(x, y, w, h);
  }

  // Subtle tile / concrete seams
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 256; k += 64) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, k);
    ctx.lineTo(256, k);
    ctx.stroke();
  }

  // Faint accent blotches
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.12;
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, 12 + Math.random() * 28, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

/**
 * Generates an animated CRT static / glitch canvas texture for background dark room monitors
 */
function createGlitchScreenTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;

  function redraw(time, corruption) {
    ctx.fillStyle = '#06050b';
    ctx.fillRect(0, 0, 128, 96);

    const blocks = Math.floor(14 + corruption * 38);
    const palette = ['#00f2ff', '#ff0f88', '#44ff44', '#8822ff', '#ffffff', '#050508'];
    for (let i = 0; i < blocks; i++) {
      ctx.fillStyle = palette[Math.floor(Math.random() * palette.length)];
      ctx.globalAlpha = 0.25 + Math.random() * 0.65;
      const w = 4 + Math.random() * 34;
      const h = 2 + Math.random() * 10;
      ctx.fillRect(Math.random() * 128 - 4, Math.random() * 96, w, h);
    }

    // Creepy text flicker when corrupted
    ctx.globalAlpha = 0.7 + Math.sin(time * 5.0) * 0.25;
    ctx.fillStyle = corruption > 0.7 ? '#ff1b8d' : '#7ae7ff';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    const label = corruption > 0.85 ? 'HOST: PIBBY' : corruption > 0.35 ? 'CORRUPTING...' : 'NO SIGNAL';
    ctx.fillText(label, 64, 52 + (Math.random() - 0.5) * 3);

    // Scanlines
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#000000';
    for (let y = 0; y < 96; y += 3) {
      ctx.fillRect(0, y, 128, 1);
    }
    ctx.globalAlpha = 1.0;
    tex.needsUpdate = true;
  }

  redraw(0, 0.2);
  return { texture: tex, redraw };
}

/**
 * Builds the immersive enclosed dark chamber (黑暗沉浸感房间)
 * with breathing spotlight, god-ray cone, wet floor, glitch monitors, dark walls,
 * hanging chains/cables, and floating dust motes.
 */
export function createDarkRoom(scene) {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'DarkImmersiveRoom';

  const wallTex = createDarkRoomTexture('#0c0b13', '#1c122a');
  const floorTex = createDarkRoomTexture('#09080f', '#141022');
  floorTex.repeat.set(5, 5);

  // Room dimensions: intimate oppressive dark chamber (7.6m x 4.4m x 7.6m)
  const roomW = 7.6;
  const roomH = 4.4;
  const roomD = 7.6;

  // Wet dark concrete floor
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: 0x1a1826,
    roughness: 0.34,
    metalness: 0.28
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  roomGroup.add(floor);

  // Enclosed dark walls (Back, Left, Right, Front behind camera, Ceiling)
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    color: 0x161422,
    roughness: 0.88,
    metalness: 0.08
  });

  const makeWall = (w, h, pos, rotY = 0, rotX = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.y = rotY;
    m.rotation.x = rotX;
    m.receiveShadow = true;
    roomGroup.add(m);
    return m;
  };

  makeWall(roomW, roomH, [0, roomH / 2, -roomD / 2], 0, 0);              // Back wall
  makeWall(roomW, roomH, [0, roomH / 2, roomD / 2], Math.PI, 0);         // Front wall (visible in 1st person looking up!)
  makeWall(roomD, roomH, [-roomW / 2, roomH / 2, 0], Math.PI / 2, 0);    // Left wall
  makeWall(roomD, roomH, [roomW / 2, roomH / 2, 0], -Math.PI / 2, 0);    // Right wall
  makeWall(roomW, roomD, [0, roomH, 0], 0, Math.PI / 2);                 // Ceiling

  // Baseboard molding + dark vertical corner pillars for rich architectural depth
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x0b0a12, roughness: 0.7, metalness: 0.25 });
  const corners = [
    [-roomW / 2 + 0.14, -roomD / 2 + 0.14],
    [roomW / 2 - 0.14, -roomD / 2 + 0.14],
    [-roomW / 2 + 0.14, roomD / 2 - 0.14],
    [roomW / 2 - 0.14, roomD / 2 - 0.14]
  ];
  for (const [cx, cz] of corners) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, roomH, 0.28), pillarMat);
    pillar.position.set(cx, roomH / 2, cz);
    roomGroup.add(pillar);
  }

  // Hanging overhead industrial cage lamp right above Pibby
  const lampGroup = new THREE.Group();
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 1.05, 8),
    new THREE.MeshStandardMaterial({ color: 0x0a0a0f, roughness: 0.9 })
  );
  cord.position.y = roomH - 0.52;
  lampGroup.add(cord);

  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.22, 16, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x14141d, roughness: 0.45, metalness: 0.6, side: THREE.DoubleSide })
  );
  shade.position.y = roomH - 1.06;
  lampGroup.add(shade);

  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xd8d6ff });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), bulbMat);
  bulb.position.y = roomH - 1.12;
  lampGroup.add(bulb);
  roomGroup.add(lampGroup);

  // Subtle Volumetric God-Ray Spotlight Cone descending onto Pibby
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uBreath: { value: 0.5 },
      uCorruption: { value: 0.2 },
      uColor: { value: new THREE.Color(0x9a8eff) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBreath;
      uniform float uCorruption;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float fadeY = smoothstep(0.0, 0.92, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float edge = pow(abs(dot(normalize(vNormal), normalize(vViewPos))), 1.8);
        float alpha = fadeY * edge * (0.048 + uBreath * 0.028) * (1.0 - uCorruption * 0.22);
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });
  const lightBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.65, 3.25, 24, 1, true), beamMat);
  lightBeam.position.set(0, 1.62, 0.08);
  roomGroup.add(lightBeam);

  // Flickering CRT Glitch TVs stacked in the back-left & front-right corners (visible in both 3rd & 1st person!)
  const crtScreen = createGlitchScreenTexture();
  const tvMat = new THREE.MeshStandardMaterial({ color: 0x0f0e16, roughness: 0.7, metalness: 0.2 });
  const screenMat = new THREE.MeshBasicMaterial({ map: crtScreen.texture });

  const makeCRT = (x, y, z, rotY, scale = 1.0) => {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.58, 0.56), tvMat);
    g.add(box);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.44), screenMat);
    scr.position.z = 0.285;
    g.add(scr);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.scale.setScalar(scale);
    roomGroup.add(g);
    return g;
  };

  makeCRT(-2.35, 0.30, -2.55, 0.58, 1.05);
  makeCRT(-2.22, 0.87, -2.50, 0.42, 0.82);
  // One in the front-left corner so when Pibby looks up/ahead in 1st-person she sees eerie static glow
  makeCRT(2.15, 0.34, 2.55, -2.55, 1.0);

  // Cracked eerie dark wall frame / static mirror directly on the front wall (+Z) for 1st-person immersion
  const mirrorFrame = new THREE.Group();
  const frameOuter = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, 2.25, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x100d18, roughness: 0.4, metalness: 0.65 })
  );
  mirrorFrame.add(frameOuter);
  const darkGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.16, 2.06),
    new THREE.MeshStandardMaterial({
      color: 0x07060d,
      emissive: 0x180928,
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.92
    })
  );
  darkGlass.position.z = -0.045;
  darkGlass.rotation.y = Math.PI;
  mirrorFrame.add(darkGlass);
  mirrorFrame.position.set(0, 1.35, roomD / 2 - 0.06);
  roomGroup.add(mirrorFrame);

  // Hanging dark cables/chains draped around the perimeter for claustrophobic depth
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x08070d, roughness: 0.55, metalness: 0.65 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const r = 2.65 + (i % 2) * 0.45;
    const pts = [];
    for (let s = 0; s <= 12; s++) {
      const f = s / 12;
      pts.push(new THREE.Vector3(
        Math.cos(a) * r + Math.sin(f * Math.PI * 2 + i) * 0.06,
        roomH * (1 - f * 0.72),
        Math.sin(a) * r + Math.cos(f * Math.PI * 2) * 0.06
      ));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.014, 6, false), cableMat);
    roomGroup.add(cable);
  }

  // Floating dark dust & glitch motes drifting in the breathing spotlight
  const moteCount = 130;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const r = 0.35 + Math.random() * 2.6;
    const th = Math.random() * Math.PI * 2;
    motePos[i * 3] = Math.cos(th) * r;
    motePos[i * 3 + 1] = 0.15 + Math.random() * 3.1;
    motePos[i * 3 + 2] = Math.sin(th) * r;
    motePhase[i] = Math.random() * Math.PI * 2;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xb7a8ff,
    size: 0.028,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  roomGroup.add(motes);

  // Lighting Setup (Dramatic Dark Immersive Chamber with Breathing Pulse)
  const ambientLight = new THREE.AmbientLight(0x221c34, 0.62);
  scene.add(ambientLight);

  // Main overhead dramatic spotlight casting shadows on Pibby
  const keySpot = new THREE.SpotLight(0xdad4ff, 11.5, 9.5, Math.PI * 0.27, 0.68, 1.35);
  keySpot.position.set(0.12, 3.45, 0.85);
  keySpot.target.position.set(0, 0.85, 0.05);
  keySpot.castShadow = true;
  keySpot.shadow.mapSize.set(1024, 1024);
  keySpot.shadow.bias = -0.0005;
  scene.add(keySpot);
  scene.add(keySpot.target);

  // Soft front fill so Pibby's face, pupil-less eyes, laughing mouth & black-silk stockings stay readable in the darkness
  const faceFill = new THREE.PointLight(0x9ea8ff, 1.9, 5.2, 1.6);
  faceFill.position.set(0.0, 1.35, 1.95);
  scene.add(faceFill);

  // Back rim light (violet/magenta shift as corruption intensifies!)
  const rimLight = new THREE.PointLight(0x7c2bff, 3.2, 6.0, 1.5);
  rimLight.position.set(-0.9, 1.6, -1.6);
  scene.add(rimLight);

  // Low cyan-magenta glitch bounce from the black floor liquid
  const glitchUnderLight = new THREE.PointLight(0x28c8ff, 1.2, 4.2, 1.8);
  glitchUnderLight.position.set(0.6, 0.28, 0.65);
  scene.add(glitchUnderLight);

  // Dark breathing fog
  scene.fog = new THREE.FogExp2(0x05040a, 0.145);
  scene.background = new THREE.Color(0x040308);
  scene.add(roomGroup);

  let crtTimer = 0;

  return {
    group: roomGroup,
    lights: { ambientLight, keySpot, faceFill, rimLight, glitchUnderLight },
    update(time, dt, state) {
      const { corruption, breath, surge, isPossessing, posX = 0, posZ = 0, bodyYaw = 0 } = state;

      // Track Pibby dynamically with spotlight, god-ray beam & fill/rim lights as she moves across the dark room!
      keySpot.target.position.set(posX, 0.85, posZ);
      keySpot.target.updateMatrixWorld();
      lightBeam.position.set(posX * 0.55, 1.62, posZ * 0.55 + 0.05);

      const fwdX = Math.sin(bodyYaw);
      const fwdZ = Math.cos(bodyYaw);
      faceFill.position.set(posX + fwdX * 1.55, 1.35, posZ + fwdZ * 1.55);
      rimLight.position.set(posX - fwdX * 1.45 - 0.5, 1.6, posZ - fwdZ * 1.45);
      glitchUnderLight.position.set(posX + fwdX * 0.45, 0.28, posZ + fwdZ * 0.45);

      // Breathing darkness in 3D space
      const flicker =
        (isPossessing || surge > 0.2) && Math.sin(time * 43.0) > 0.82
          ? 0.35 + Math.random() * 0.45
          : 1.0;

      keySpot.intensity = (9.5 + breath * 3.8 + surge * 4.0) * flicker;
      // Shift spotlight cooler/eerie violet as she becomes the Matriarch
      keySpot.color.setRGB(
        THREE.MathUtils.lerp(0.86, 0.78, corruption),
        THREE.MathUtils.lerp(0.85, 0.68, corruption),
        1.0
      );

      ambientLight.intensity = 0.48 + breath * 0.24 - corruption * 0.08;
      faceFill.intensity = (1.65 + breath * 0.45 + (state.cameraMode === 'first' ? 0.55 : 0)) * (0.85 + 0.15 * flicker);

      rimLight.intensity = 2.4 + corruption * 3.6 + breath * 1.4 + surge * 3.5;
      rimLight.color.setHSL(
        0.78 + Math.sin(time * 0.8) * 0.05 + surge * 0.08,
        0.85,
        0.48 + surge * 0.15
      );

      glitchUnderLight.intensity = 0.6 + corruption * 2.2 + Math.sin(time * 3.1) * 0.4 + surge * 2.5;
      glitchUnderLight.color.setHSL(
        0.52 + Math.sin(time * 1.7) * 0.25,
        0.95,
        0.52
      );

      // Fog density breathes with the screen atmosphere
      scene.fog.density = 0.135 + (1.0 - breath) * 0.045 + corruption * 0.025;

      // Update volumetric beam & bulb
      beamMat.uniforms.uBreath.value = breath;
      beamMat.uniforms.uCorruption.value = corruption;
      beamMat.uniforms.uColor.value.copy(keySpot.color);
      bulbMat.color.copy(keySpot.color).multiplyScalar(flicker);

      // Drift dust motes slowly upward/swirling
      const posAttr = moteGeo.attributes.position;
      for (let i = 0; i < moteCount; i++) {
        const idx = i * 3;
        posAttr.array[idx + 1] += dt * (0.045 + corruption * 0.05);
        posAttr.array[idx] += Math.sin(time * 0.5 + motePhase[i]) * dt * 0.04;
        if (posAttr.array[idx + 1] > 3.4) posAttr.array[idx + 1] = 0.15;
      }
      posAttr.needsUpdate = true;
      moteMat.opacity = 0.26 + breath * 0.22 + surge * 0.2;

      // Redraw CRT static monitors at ~12fps for crispy authentic glitch feel
      crtTimer += dt;
      if (crtTimer > 0.085) {
        crtTimer = 0;
        crtScreen.redraw(time, corruption);
      }
    }
  };
}
