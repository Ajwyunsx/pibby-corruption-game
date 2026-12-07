import * as THREE from 'three';
import { createGlitchLiquidMaterial, createFloorPoolMaterial } from './shaders.js';

/**
 * Creates the comprehensive 3D Black Corruption Liquid System (黑色错误化液体)
 * surrounding Pibby:
 * 1. Expanding bubbling floor glitch ocean
 * 2. 16 articulated writhing 3D black-liquid tendrils coiling around her body
 * 3. Orbiting glossy black liquid blobs & Pibby RGB glitch shards
 * 4. Creeping body-hugging liquid tendrils that wrap tightly during possession
 */
export function createGlitchLiquidSystem(scene) {
  const root = new THREE.Group();
  root.name = 'BlackGlitchLiquidSystem';

  // 1. Floor Corruption Ocean Pool
  const floorPoolMat = createFloorPoolMaterial();
  const floorPool = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6, 1, 1), floorPoolMat);
  floorPool.rotation.x = -Math.PI / 2;
  floorPool.position.y = 0.008;
  root.add(floorPool);

  // Shared Black Glitch Liquid Material for tendrils & floating blobs
  const tendrilMat = createGlitchLiquidMaterial({
    displacementScale: 0.015,
    glitchIntensity: 0.92
  });

  // 2. Articulated Rising Black Liquid Tendrils surrounding Pibby's body
  const TENDRIL_COUNT = 16;
  const SEGMENTS = 14;
  const tendrils = [];

  for (let i = 0; i < TENDRIL_COUNT; i++) {
    const angle = (i / TENDRIL_COUNT) * Math.PI * 2;
    const isInner = i < 8; // 8 inner tendrils hug/coil tightly around her body; 8 outer form a dramatic Matriarch halo
    const baseRadius = isInner ? 0.34 + (i % 3) * 0.08 : 0.68 + (i % 4) * 0.14;
    const maxHeight = isInner ? 1.15 + (i % 4) * 0.16 : 1.55 + (i % 3) * 0.28;
    const baseThick = isInner ? 0.042 : 0.058;

    // Build a tapered cylinder geometry we deform procedurally every frame along a writhing spine!
    const geo = new THREE.CylinderGeometry(baseThick * 0.14, baseThick, 1.0, 7, SEGMENTS, false);
    // Shift so base is at y=0, tip at y=1
    geo.translate(0, 0.5, 0);
    // Store rest local positions for super-fast zero-allocation deformation on mobile!
    const restPos = new Float32Array(geo.attributes.position.array);

    const mesh = new THREE.Mesh(geo, tendrilMat);
    mesh.frustumCulled = false;
    root.add(mesh);

    tendrils.push({
      mesh,
      geo,
      restPos,
      angle,
      isInner,
      baseRadius,
      maxHeight,
      phase: i * 1.17 + Math.random() * 2.0,
      speed: 1.2 + (i % 5) * 0.28,
      curlDir: i % 2 === 0 ? 1 : -1
    });
  }

  // 3. Orbiting Floating Glossy Black Liquid Globules around her body
  const BLOB_COUNT = 34;
  const blobs = [];
  const blobGeo = new THREE.IcosahedronGeometry(1.0, 2);
  const blobMat = createGlitchLiquidMaterial({
    displacementScale: 0.14,
    glitchIntensity: 0.85
  });

  for (let i = 0; i < BLOB_COUNT; i++) {
    const mesh = new THREE.Mesh(blobGeo, blobMat);
    const scale = 0.025 + Math.random() * 0.052;
    mesh.scale.set(scale, scale * (1.1 + Math.random() * 0.7), scale);
    root.add(mesh);
    blobs.push({
      mesh,
      baseScale: scale,
      angle: Math.random() * Math.PI * 2,
      radius: 0.26 + Math.random() * 0.62,
      yBase: 0.15 + Math.random() * 1.45,
      speed: (0.45 + Math.random() * 0.9) * (Math.random() > 0.5 ? 1 : -1),
      bobSpeed: 1.3 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2
    });
  }

  // 4. Flickering Pibby-Style Neon RGB Glitch Cubes bursting around her silhouette
  const CUBE_COUNT = 42;
  const cubes = [];
  const cubeGeo = new THREE.BoxGeometry(1, 1, 1);
  const glitchColors = [0x00f2ff, 0xff0d82, 0x39ff39, 0x7b1fff, 0x050508, 0xffffff];
  const cubeMats = glitchColors.map((hex) => new THREE.MeshBasicMaterial({ color: hex }));

  for (let i = 0; i < CUBE_COUNT; i++) {
    const mat = cubeMats[i % cubeMats.length];
    const mesh = new THREE.Mesh(cubeGeo, mat);
    root.add(mesh);
    cubes.push({
      mesh,
      angle: Math.random() * Math.PI * 2,
      radius: 0.28 + Math.random() * 0.85,
      yBase: 0.1 + Math.random() * 1.65,
      sx: 0.022 + Math.random() * 0.075,
      sy: 0.014 + Math.random() * 0.045,
      sz: 0.022 + Math.random() * 0.055,
      phase: Math.random() * 100
    });
  }

  scene.add(root);

  return {
    group: root,
    tendrilMat,
    update(time, state) {
      const {
        corruption,
        breath,
        surge,
        wrapIntensity = 0,
        cameraMode = 'third',
        pibbyOffsetY = 0,
        posX = 0,
        posZ = 0,
        bodyYaw = 0
      } = state;

      // Follow Pibby's movement seamlessly around the dark room!
      root.position.x = posX;
      root.position.z = posZ;
      root.rotation.y = bodyYaw;

      // Sync shared shader uniforms
      floorPoolMat.uniforms.uTime.value = time;
      floorPoolMat.uniforms.uCorruption.value = corruption;
      floorPoolMat.uniforms.uBreath.value = breath;
      floorPoolMat.uniforms.uSurge.value = surge;

      tendrilMat.uniforms.uTime.value = time;
      tendrilMat.uniforms.uCorruption.value = corruption;
      tendrilMat.uniforms.uBreath.value = breath;
      tendrilMat.uniforms.uSurge.value = surge;

      blobMat.uniforms.uTime.value = time;
      blobMat.uniforms.uCorruption.value = corruption;
      blobMat.uniforms.uBreath.value = breath;
      blobMat.uniforms.uSurge.value = surge;

      // Update articulated writhing tendrils
      const activeFactor = THREE.MathUtils.clamp(corruption * 1.15 + surge * 0.45, 0.06, 1.35);

      for (let i = 0; i < tendrils.length; i++) {
        const td = tendrils[i];
        const posAttr = td.geo.attributes.position;
        const arr = posAttr.array;
        const rest = td.restPos;
        const count = posAttr.count;

        // Height grows as corruption rises; surges dramatically on Black Liquid Surge!
        const height = td.maxHeight * THREE.MathUtils.clamp(activeFactor * (td.isInner ? 1.05 : 0.92), 0.04, 1.28);

        // During possession (wrapIntensity > 0), inner tendrils tighten tightly around Pibby's waist/chest/legs!
        // In 1st-person view, push the very front-facing tendrils slightly aside so they frame vision instead of blocking center screen
        const frontDot = Math.sin(td.angle); // note: +Z uses cos/sin below
        const fpPush = cameraMode === 'first' && td.isInner && Math.cos(td.angle) > 0.55 ? 0.22 : 0.0;

        for (let v = 0; v < count; v++) {
          const idx = v * 3;
          const rx = rest[idx];
          const ry = rest[idx + 1]; // 0 at floor -> 1 at tip
          const rz = rest[idx + 2];

          const yWorld = ry * height + pibbyOffsetY * ry * 0.45;
          // Spiral angle coils tighter during possession wrap!
          const spiral = ry * (1.25 + wrapIntensity * 2.6 + corruption * 0.7) * td.curlDir;
          const a = td.angle + spiral + Math.sin(time * 0.55 + td.phase) * 0.16;

          // Radius tapers inward toward Pibby's torso on inner tendrils, flares gracefully out at tips for outer Matriarch tendrils
          let r = td.baseRadius + fpPush;
          if (td.isInner) {
            const hug = THREE.MathUtils.lerp(0.24, 0.145, wrapIntensity);
            r = THREE.MathUtils.lerp(td.baseRadius + 0.08, hug + fpPush, Math.sin(ry * Math.PI * 0.85));
          } else {
            r = td.baseRadius + Math.sin(ry * Math.PI) * (0.18 + surge * 0.28) - ry * 0.12 * (1.0 - surge);
          }

          // Organic writhing wave along length
          const waveAmp = (0.04 + ry * 0.10 + surge * 0.08) * (0.5 + corruption * 0.6);
          const wx = Math.sin(time * td.speed * 1.4 - ry * 4.2 + td.phase) * waveAmp;
          const wz = Math.cos(time * td.speed * 1.2 - ry * 3.8 + td.phase) * waveAmp;

          const cx = Math.sin(a) * r + wx;
          const cz = Math.cos(a) * r + wz + 0.05;

          const thickScale = 0.65 + corruption * 0.45 + surge * 0.35;
          arr[idx] = cx + rx * thickScale;
          arr[idx + 1] = yWorld;
          arr[idx + 2] = cz + rz * thickScale;
        }
        posAttr.needsUpdate = true;
        td.geo.computeVertexNormals();
        td.mesh.visible = height > 0.08;
      }

      // Update orbiting black liquid globules
      const blobVisCount = Math.floor(THREE.MathUtils.clamp((corruption * 0.95 + surge * 0.45), 0.05, 1.0) * blobs.length);
      for (let i = 0; i < blobs.length; i++) {
        const b = blobs[i];
        const visible = i < blobVisCount;
        b.mesh.visible = visible;
        if (!visible) continue;

        const a = b.angle + time * b.speed * (0.55 + corruption * 0.65 + surge * 1.1);
        const rad = b.radius * (1.0 - wrapIntensity * 0.32 + surge * 0.25);
        const y = ((b.yBase + time * 0.18) % 1.65) + 0.08 + Math.sin(time * b.bobSpeed + b.phase) * 0.06;

        // Avoid sticking directly inside the 1st-person camera eye lens
        let x = Math.sin(a) * rad;
        let z = Math.cos(a) * rad + 0.05;
        if (cameraMode === 'first' && y > 1.05 && z > 0.05 && Math.abs(x) < 0.28) {
          x += x >= 0 ? 0.26 : -0.26;
        }

        b.mesh.position.set(x, y, z);
        b.mesh.rotation.set(time * 0.9 + b.phase, time * 1.1, 0);
        const s = b.baseScale * (0.75 + corruption * 0.4 + Math.sin(time * 3.0 + b.phase) * 0.16);
        b.mesh.scale.set(s, s * 1.35, s);
      }

      // Update snapping RGB glitch pixel cubes
      const cubeVisCount = Math.floor(THREE.MathUtils.clamp((corruption * 0.9 + surge * 0.7), 0.08, 1.0) * cubes.length);
      const snapTime = Math.floor(time * (10 + surge * 14));
      for (let i = 0; i < cubes.length; i++) {
        const c = cubes[i];
        const flickerOn = Math.sin(snapTime * 1.7 + c.phase) > (0.22 - corruption * 0.35 - surge * 0.45);
        c.mesh.visible = i < cubeVisCount && flickerOn;
        if (!c.mesh.visible) continue;

        const a = c.angle + snapTime * 0.06 * (i % 2 === 0 ? 1 : -1);
        const rad = c.radius * (0.85 + Math.sin(snapTime + c.phase) * 0.25 + surge * 0.25);
        const y = c.yBase + Math.sin(snapTime * 0.7 + c.phase) * 0.14;
        let x = Math.sin(a) * rad;
        let z = Math.cos(a) * rad + 0.05;
        if (cameraMode === 'first' && y > 1.05 && z > 0.05 && Math.abs(x) < 0.34) {
          x += x >= 0 ? 0.34 : -0.34;
        }
        c.mesh.position.set(x, y, z);
        c.mesh.scale.set(
          c.sx * (0.6 + surge * 0.9),
          c.sy * (0.6 + Math.abs(Math.sin(snapTime + i)) * 1.2),
          c.sz
        );
      }
    }
  };
}
