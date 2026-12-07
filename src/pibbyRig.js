import * as THREE from 'three';
import { ColladaLoader } from 'three/examples/jsm/loaders/ColladaLoader.js';
import { applyBodyCorruptionAndStockingsShader, applyCorruptionTintShader } from './shaders.js';
import { buildMaidOutfit } from './maidOutfit.js';

const PIBBY_SCALE = 0.025; // 60.5 units -> ~1.51m height in dark room

/**
 * Generates pure eerie pupil-less blank white eye texture (没有瞳孔)
 * with subtle dark perimeter vignette & faint glitch static.
 */
function createPupillessEyeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
  grad.addColorStop(0.0, '#ffffff');
  grad.addColorStop(0.75, '#eef3ff');
  grad.addColorStop(0.93, '#c8d2ec');
  grad.addColorStop(1.0, '#6e7694');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(120, 140, 200, 0.09)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 256, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an eerie glitch-flickering intermediate eye texture (dissolving pupil during possession)
 */
function createGlitchEyeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2f5ff';
  ctx.fillRect(0, 0, 256, 256);

  const colors = ['#050508', '#ff0088', '#00f2ff', '#ffffff'];
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(
      76 + (Math.random() - 0.5) * 110,
      58 + Math.random() * 140,
      8 + Math.random() * 44,
      3 + Math.random() * 10
    );
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a dramatic 3D Wide-Open Manic Laughing Mouth Rig (张开大笑)
 * fitted precisely to Pibby's lower face (center: 0, 43.8, 10.65 in unscaled upright space)
 * and attached cleanly to `bip_neck`!
 */
function buildLaughingMouthRig(bones, modelHolder, bodyLiquidMat) {
  const mouthGroup = new THREE.Group();
  mouthGroup.name = 'WideOpenLaughingMouth';
  mouthGroup.position.set(0, 43.8, 10.65);

  const shape = new THREE.Shape();
  shape.moveTo(-6.2, 1.35);
  shape.quadraticCurveTo(0, 2.35, 6.2, 1.35);
  shape.quadraticCurveTo(6.7, -3.9, 0, -4.45);
  shape.quadraticCurveTo(-6.7, -3.9, -6.2, 1.35);

  const cavityGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.8,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 0.22,
    bevelSegments: 3
  });
  const pos = cavityGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bend = -(x * x) * 0.048 - (y * y) * 0.025;
    pos.setZ(i, z - 1.55 + bend);
  }
  cavityGeo.computeVertexNormals();

  const voidMat = new THREE.MeshBasicMaterial({ color: 0x050208 });
  const cavityMesh = new THREE.Mesh(cavityGeo, voidMat);
  mouthGroup.add(cavityMesh);

  const rimShape = new THREE.Shape();
  rimShape.moveTo(-6.6, 1.65);
  rimShape.quadraticCurveTo(0, 2.72, 6.6, 1.65);
  rimShape.quadraticCurveTo(7.15, -4.35, 0, -4.92);
  rimShape.quadraticCurveTo(-7.15, -4.35, -6.6, 1.65);
  const rimGeo = new THREE.ShapeGeometry(rimShape, 20);
  const rPos = rimGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const y = rPos.getY(i);
    rPos.setZ(i, -0.05 - (x * x) * 0.048 - (y * y) * 0.025);
  }
  const rimMesh = new THREE.Mesh(rimGeo, new THREE.MeshBasicMaterial({ color: 0x0d0414, side: THREE.DoubleSide }));
  mouthGroup.add(rimMesh);

  const tongueGeo = new THREE.SphereGeometry(2.65, 14, 10);
  tongueGeo.scale(1.25, 0.55, 0.65);
  const tongueMat = new THREE.MeshStandardMaterial({
    color: 0x3a0826,
    emissive: 0x220416,
    emissiveIntensity: 0.65,
    roughness: 0.3
  });
  const tongue = new THREE.Mesh(tongueGeo, tongueMat);
  tongue.position.set(0, -2.55, 0.05);
  mouthGroup.add(tongue);

  const toothMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdde4ff,
    emissiveIntensity: 0.32,
    roughness: 0.25
  });

  const upperTeethGroup = new THREE.Group();
  const lowerTeethGroup = new THREE.Group();
  const toothCount = 7;
  for (let i = 0; i < toothCount; i++) {
    const f = (i / (toothCount - 1)) - 0.5;
    const tx = f * 9.8;
    const tz = 0.55 - (tx * tx) * 0.048;

    const uTooth = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.15, 0.55), toothMat);
    uTooth.position.set(tx, 1.25 - Math.abs(f) * 0.55, tz);
    uTooth.rotation.y = -f * 0.85;
    upperTeethGroup.add(uTooth);

    const lTooth = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.95, 0.5), toothMat);
    lTooth.position.set(tx * 0.88, -3.35 + Math.abs(f) * 1.25, tz - 0.25);
    lTooth.rotation.y = -f * 0.78;
    lowerTeethGroup.add(lTooth);
  }
  mouthGroup.add(upperTeethGroup);
  mouthGroup.add(lowerTeethGroup);

  const drips = [];
  if (bodyLiquidMat) {
    for (const side of [-1, 1]) {
      const drip = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 8), bodyLiquidMat);
      drip.scale.set(0.55, 2.8, 0.55);
      drip.position.set(side * 5.6, -1.6, -0.55);
      mouthGroup.add(drip);
      drips.push({ mesh: drip, side });
    }
    const chinDrip = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 8), bodyLiquidMat);
    chinDrip.scale.set(0.65, 2.2, 0.55);
    chinDrip.position.set(1.2, -4.4, -0.1);
    mouthGroup.add(chinDrip);
    drips.push({ mesh: chinDrip, side: 0 });
  }

  modelHolder.updateMatrixWorld(true);
  modelHolder.add(mouthGroup);
  mouthGroup.updateMatrixWorld(true);
  if (bones.bip_neck) {
    bones.bip_neck.attach(mouthGroup);
  }

  mouthGroup.visible = false;

  return {
    group: mouthGroup,
    update(laughAmount, time, isHiddenInFP) {
      if (isHiddenInFP || laughAmount < 0.05) {
        mouthGroup.visible = false;
        return;
      }
      mouthGroup.visible = true;
      const laughPulse = Math.sin(time * 13.5) * 0.14 + Math.sin(time * 6.75) * 0.08;
      const openScaleY = THREE.MathUtils.lerp(0.18, 1.18, laughAmount) * (1.0 + laughPulse * laughAmount);
      const openScaleX = THREE.MathUtils.lerp(0.45, 1.08, laughAmount) * (1.0 - laughPulse * 0.04);

      mouthGroup.scale.set(openScaleX, openScaleY, 1.0);
      lowerTeethGroup.position.y = -laughAmount * (0.35 + Math.max(0, laughPulse) * 1.15);

      for (const d of drips) {
        d.mesh.scale.y = (1.8 + laughAmount * 2.1) + Math.sin(time * 4.0 + d.side) * 0.45;
      }
    }
  };
}

/**
 * Loads the actual rigged Pibby model (/models/pibby/pibby.dae),
 * repairs Blender Collada bindMatrix/boneInverse mismatch so all 8 meshes remain 100% unified,
 * uses gimbal-free local Quaternion bone animation, adds locomotion + manual pose controls,
 * pupil-less eyes, wide-open laughing mouth, and 3D gothic black-silk maid outfit!
 */
export async function loadPibbyRig(scene, bodyLiquidMat) {
  const loader = new ColladaLoader();
  const collada = await loader.loadAsync('./models/pibby/pibby.dae');

  const pibbyRoot = new THREE.Group();
  pibbyRoot.name = 'PibbyRoot';

  const modelHolder = new THREE.Group();
  modelHolder.name = 'PibbyModelHolder';
  // Keep identity scale (1,1,1) while repairing skinning bind matrices and attaching outfit!
  modelHolder.add(collada.scene);
  pibbyRoot.add(modelHolder);
  scene.add(pibbyRoot);

  // CRITICAL FIX FOR MODEL DETACHMENT:
  // Blender exported `Armature.001` with a ~90° X rotation and `bind_shape_matrix = Identity`,
  // while exporting `INV_BIND_MATRIX` in world space (`(Armature * bone)^-1`).
  // Re-binding every SkinnedMesh with `bindMatrix = mesh.matrixWorld` and recomputing
  // `skeleton.calculateInverses()` in exact upright rest space guarantees 0.00mm separation!
  pibbyRoot.updateMatrixWorld(true);
  const repairedSkeletons = new Set();
  collada.scene.traverse((obj) => {
    if (obj.isSkinnedMesh) {
      obj.bindMode = THREE.AttachedBindMode;
      obj.bindMatrix.copy(obj.matrixWorld);
      obj.bindMatrixInverse.copy(obj.bindMatrix).invert();
      if (obj.skeleton && !repairedSkeletons.has(obj.skeleton)) {
        obj.skeleton.calculateInverses();
        repairedSkeletons.add(obj.skeleton);
      }
    }
  });

  // Shared shader uniforms updated every frame
  const sharedUniforms = {
    uTime: { value: 0 },
    uCorruption: { value: 0 },
    uStockingProgress: { value: 0 },
    uSurge: { value: 0 },
    uBreath: { value: 0.5 }
  };

  // Collect bones & exact rest Quaternions (avoids Euler gimbal lock completely!)
  const bones = {};
  const restQuat = {};
  const restPos = {};

  const eyeMaterials = [];
  let normalEyeTex = null;
  const pupillessEyeTex = createPupillessEyeTexture();
  const glitchEyeTex = createGlitchEyeTexture();
  const headMeshesForFPMask = [];
  const bodySludgePieces = [];

  collada.scene.traverse((obj) => {
    if (obj.isBone) {
      bones[obj.name] = obj;
      restQuat[obj.name] = obj.quaternion.clone();
      restPos[obj.name] = obj.position.clone();
    }

    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = false;

      const fullName = `${obj.name || ''} ${obj.parent?.name || ''}`;
      const oldMats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const matNames = oldMats.map((m) => (m?.name || '')).join(' ');

      const isEye =
        matNames.includes('Material.001') ||
        matNames.includes('Material.002') ||
        fullName.includes('mesh0_') ||
        fullName.includes('mesh1_');
      const isTeeth = matNames.includes('teeths') || fullName.includes('mesh2_');
      const isHead = matNames.includes('head.') || fullName.includes('mesh4_');
      const isBrow = matNames.includes('black.') || fullName.includes('mesh6_');
      const isHair = matNames.includes('pink.') || fullName.includes('mesh7_');
      const isYellow = matNames.includes('yellow.') || fullName.includes('mesh10_');
      const isBody = matNames.includes('Material.004') || fullName.includes('mesh11_');

      if (isEye || isTeeth || isHead || isBrow || isHair || isYellow) {
        headMeshesForFPMask.push(obj);
      }

      const newMats = oldMats.map((oldMat) => {
        const mat = new THREE.MeshStandardMaterial({
          map: oldMat?.map || null,
          color: 0xffffff,
          roughness: isEye ? 0.18 : 0.62,
          metalness: 0.05
        });

        if (isEye) {
          if (mat.map) {
            mat.map.colorSpace = THREE.SRGBColorSpace;
            normalEyeTex = mat.map;
          }
          mat.emissive = new THREE.Color(0x000000);
          mat.emissiveIntensity = 0.0;
          eyeMaterials.push(mat);
        } else if (isBrow) {
          mat.color.setHex(0x111018);
          mat.roughness = 0.8;
        } else if (isYellow) {
          mat.color.setHex(0xf8d53a);
          mat.roughness = 0.45;
        } else if (isTeeth) {
          mat.color.setHex(0xf9f9ff);
          mat.roughness = 0.3;
        } else if (isBody) {
          if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.roughness = 0.48;
          applyBodyCorruptionAndStockingsShader(mat, sharedUniforms);
        } else if (isHead || isHair) {
          if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
          applyCorruptionTintShader(mat, sharedUniforms, isHair ? 0.52 : 0.32);
        }
        return mat;
      });

      obj.material = Array.isArray(obj.material) ? newMats : newMats[0];
    }
  });

  // Build 3D Gothic Black-Silk Maid Outfit attached to skeleton bones in upright unscaled space!
  const maidOutfit = buildMaidOutfit(bones, modelHolder, bodyLiquidMat);

  // Build 3D Wide-Open Manic Laughing Mouth Rig attached to bip_neck!
  const laughMouth = buildLaughingMouthRig(bones, modelHolder, bodyLiquidMat);

  // Attach dripping glossy black corruption sludge patches directly onto Pibby's shoulders/arms/legs!
  if (bodyLiquidMat) {
    modelHolder.updateMatrixWorld(true);
    const sludgeSpecs = [
      { bone: 'bip_spine02', pos: [6.8, 36.2, 3.8], scale: [2.2, 3.6, 2.0] },
      { bone: 'bip_spine02', pos: [-6.5, 35.4, 3.2], scale: [1.9, 3.2, 1.8] },
      { bone: 'bip_armL02', pos: [12.5, 36.8, 2.4], scale: [1.8, 2.8, 1.8] },
      { bone: 'bip_armR02', pos: [-12.5, 36.5, 2.4], scale: [1.7, 2.9, 1.7] },
      { bone: 'bip_legL01', pos: [4.2, 13.8, 3.6], scale: [1.25, 2.6, 1.1] },
      { bone: 'bip_legR01', pos: [-4.2, 12.2, 3.4], scale: [1.3, 2.8, 1.1] }
    ];
    for (const sp of sludgeSpecs) {
      const b = bones[sp.bone];
      if (!b) continue;
      const glob = new THREE.Mesh(new THREE.SphereGeometry(1.0, 10, 8), bodyLiquidMat);
      glob.position.set(...sp.pos);
      glob.scale.set(...sp.scale);
      modelHolder.add(glob);
      glob.updateMatrixWorld(true);
      b.attach(glob);
      bodySludgePieces.push({ mesh: glob, baseScale: new THREE.Vector3(...sp.scale) });
    }
  }

  // Scale the entire unified character + maid outfit + mouth to room scale (~1.51m)!
  modelHolder.scale.setScalar(PIBBY_SCALE);

  // Lightweight invisible capsule hit-proxy attached to pibbyRoot for instant zero-lag mobile tap detection
  const hitProxy = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.36, 0.92, 4, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.set(0, 0.82, 0.04);
  pibbyRoot.add(hitProxy);

  // Gimbal-free local Quaternion bone offset helper!
  const currentPose = {};
  const deltaEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  const deltaQuat = new THREE.Quaternion();

  const setBoneOffset = (name, rx, ry, rz, lerpFactor = 1.0) => {
    const b = bones[name];
    const rq = restQuat[name];
    if (!b || !rq) return;
    if (!currentPose[name]) currentPose[name] = { x: 0, y: 0, z: 0 };
    const p = currentPose[name];
    p.x = THREE.MathUtils.lerp(p.x, rx, lerpFactor);
    p.y = THREE.MathUtils.lerp(p.y, ry, lerpFactor);
    p.z = THREE.MathUtils.lerp(p.z, rz, lerpFactor);
    deltaEuler.set(p.x, p.y, p.z, 'XYZ');
    deltaQuat.setFromEuler(deltaEuler);
    b.quaternion.copy(rq).multiply(deltaQuat);
  };

  let isFirstPersonHidden = false;
  let flinchTimer = 0;
  let walkPhase = 0;

  const eyeWorldPos = new THREE.Vector3();
  const chestWorldPos = new THREE.Vector3();

  return {
    root: pibbyRoot,
    bones,
    hitTestMeshes: [hitProxy],
    triggerFlinch() {
      flinchTimer = 0.55;
    },
    setFirstPersonMask(hidden) {
      isFirstPersonHidden = hidden;
      for (const m of headMeshesForFPMask) {
        m.visible = !hidden;
      }
      maidOutfit.setHeadHidden(hidden);
    },
    /**
     * Returns exact world-space eye position right between Pibby's eyes
     * so 1st-person view looks naturally down at her own maid body & black-silk legs
     * no matter where she walks or rotates in the dark room!
     */
    getFirstPersonEyePosition(out = eyeWorldPos) {
      pibbyRoot.updateMatrixWorld(true);
      if (bones.bip_neck) {
        out.set(-8.6, -9.5, 0.0);
        bones.bip_neck.localToWorld(out);
      } else {
        out.set(pibbyRoot.position.x, pibbyRoot.position.y + 1.24, pibbyRoot.position.z + 0.26);
      }
      return out;
    },
    getChestWorldPosition(out = chestWorldPos) {
      pibbyRoot.updateMatrixWorld(true);
      if (bones.bip_spine02) {
        out.set(0, 0, 0);
        bones.bip_spine02.localToWorld(out);
      } else {
        out.set(pibbyRoot.position.x, pibbyRoot.position.y + 0.85, pibbyRoot.position.z);
      }
      return out;
    },
    update(time, dt, state) {
      const {
        corruption,
        breath,
        surge,
        poseMode,
        stockingProgress,
        outfitProgress,
        eyeVoidAmount,
        laughAmount,
        posX = 0,
        posZ = 0,
        bodyYaw = 0,
        moveSpeed = 0,
        manualPose = null
      } = state;

      // Move & turn Pibby's root cleanly across the dark room!
      pibbyRoot.position.x = posX;
      pibbyRoot.position.z = posZ;
      pibbyRoot.rotation.y = bodyYaw;

      // Update shaders
      sharedUniforms.uTime.value = time;
      sharedUniforms.uCorruption.value = corruption;
      sharedUniforms.uStockingProgress.value = stockingProgress;
      sharedUniforms.uSurge.value = surge;
      sharedUniforms.uBreath.value = breath;

      // Update Maid Outfit visibility/dissolve
      maidOutfit.setProgress(outfitProgress);

      // Update body-clinging black sludge globs
      const sludgeScale = THREE.MathUtils.smoothstep(corruption, 0.15, 0.95) * (0.85 + surge * 0.45);
      for (let i = 0; i < bodySludgePieces.length; i++) {
        const sp = bodySludgePieces[i];
        sp.mesh.visible = sludgeScale > 0.04;
        if (sp.mesh.visible) {
          const drip = 1.0 + Math.sin(time * 2.8 + i * 1.3) * 0.18;
          sp.mesh.scale.set(
            sp.baseScale.x * sludgeScale,
            sp.baseScale.y * sludgeScale * drip,
            sp.baseScale.z * sludgeScale
          );
        }
      }

      // Update Eyes: Normal -> Glitch Flicker -> Pure Empty White (没有瞳孔!)
      for (const em of eyeMaterials) {
        if (eyeVoidAmount > 0.72) {
          em.map = pupillessEyeTex;
          em.emissive.setHex(0xc8d8ff);
          em.emissiveIntensity = 0.42 + breath * 0.18 + surge * 0.35;
        } else if (eyeVoidAmount > 0.18) {
          const flick = Math.sin(time * 42.0) > 0;
          em.map = flick ? pupillessEyeTex : glitchEyeTex;
          em.emissive.setHex(flick ? 0xdde8ff : 0xff2299);
          em.emissiveIntensity = 0.55;
        } else {
          em.map = normalEyeTex;
          em.emissive.setHex(0x000000);
          em.emissiveIntensity = 0.0;
        }
        em.needsUpdate = true;
      }

      // Update Wide-Open Manic Laughing Mouth (张开大笑)
      laughMouth.update(laughAmount, time, isFirstPersonHidden);

      if (flinchTimer > 0) flinchTimer = Math.max(0, flinchTimer - dt);
      const flinch = flinchTimer > 0 ? Math.sin(flinchTimer * 36.0) * flinchTimer * 0.35 : 0;

      // Advance walk stride phase when moving Pibby!
      const moveAmt = THREE.MathUtils.clamp(moveSpeed, 0, 1);
      let stepped = false;
      if (moveAmt > 0.04) {
        const prevStep = Math.floor(walkPhase / Math.PI);
        walkPhase += dt * (4.6 + moveAmt * 4.4);
        if (Math.floor(walkPhase / Math.PI) !== prevStep) {
          stepped = true;
        }
      }

      // =====================================================================
      // GIMBAL-FREE LOCAL QUATERNION SKELETAL ANIMATION ENGINE
      // Verified exact local axes:
      //   Root/spine01/spine02: +Z forward lean, -Z arch back; +Y yaw left; +X roll
      //   bip_neck: +Z nod down, -Z tilt back; +X yaw right; +Y head tilt sideways
      //   bip_armR02: +Z lowers arm from T-pose; +X swings forward
      //   bip_armL02: +Z lowers arm from T-pose; -X swings forward
      //   bip_legL01/R01: -Z swings leg forward, +Z swings back; +X moves L outward / R inward
      //   bip_legL02/R02: +Z bends knee backward
      // =====================================================================
      const lerpAmt = Math.min(1, dt * 7.5);
      const breathWave = Math.sin(time * 1.45);
      const fastTwitch =
        (corruption > 0.5 || poseMode.startsWith('possession')) && Math.sin(time * 27.0) > 0.91
          ? (Math.random() - 0.5) * 0.2
          : 0;

      let rootY = 0;
      let rootRx = 0, rootRy = 0, rootRz = 0;
      let sp1Rx = 0, sp1Ry = 0, sp1Rz = 0;
      let sp2Rx = 0, sp2Ry = 0, sp2Rz = 0;
      let neckRx = 0, neckRy = 0, neckRz = 0;
      let armLRx = 0, armLRy = 0, armLRz = 1.05;
      let armL3Rx = 0, armL3Rz = 0;
      let armRRx = 0, armRRy = 0, armRRz = 1.05;
      let armR3Rx = 0, armR3Rz = 0;
      let legLRx = 0, legLRz = 0, kneeLRz = 0;
      let legRRx = 0, legRRz = 0, kneeRRz = 0;
      let hairBounce = 0.08;

      if (poseMode === 'scared_idle') {
        const shiver = Math.sin(time * 16.0) * (0.012 + corruption * 0.032);
        rootRx = Math.sin(time * 0.9) * 0.03;
        sp1Rz = 0.05 + breathWave * 0.025;
        sp2Rz = 0.06 + breathWave * 0.035;
        neckRx = Math.sin(time * 0.72) * 0.22;
        neckRy = Math.sin(time * 1.1) * 0.08 + shiver;
        neckRz = 0.06 + Math.sin(time * 1.45) * 0.04;
        armLRz = 1.08 + breathWave * 0.04;
        armLRx = -0.32 + shiver;
        armL3Rx = -0.48;
        armRRz = 1.08 + breathWave * 0.04;
        armRRx = 0.32 - shiver;
        armR3Rx = 0.48;
        legLRx = 0.03;
        legRRx = -0.03;
      } else if (poseMode === 'resisting') {
        const tremble = Math.sin(time * 28.0) * 0.055;
        rootRx = tremble * 0.65;
        sp1Rz = 0.14 + Math.sin(time * 8.0) * 0.05;
        sp2Rz = 0.16 + Math.sin(time * 10.0) * 0.06;
        neckRx = Math.sin(time * 11.0) * 0.16;
        neckRy = tremble * 1.4;
        neckRz = 0.18 + Math.sin(time * 9.0) * 0.07;
        armLRz = 0.85 + Math.sin(time * 12.0) * 0.11;
        armLRx = -0.58;
        armL3Rx = -0.68;
        armRRz = 0.85 - Math.sin(time * 12.0) * 0.11;
        armRRx = 0.58;
        armR3Rx = 0.68;
        legLRz = -0.06;
        kneeLRz = 0.14;
        legRRz = 0.04;
        kneeRRz = 0.10;
        hairBounce = 0.24;
      } else if (poseMode === 'possession_wrap') {
        const convulse = Math.sin(time * 32.0) * 0.075;
        rootY = 0.14 + Math.sin(time * 4.5) * 0.03;
        sp1Rz = -0.18;
        sp2Rz = -0.24 + convulse;
        neckRz = -0.34 + Math.sin(time * 18.0) * 0.08;
        neckRy = convulse * 2.0;
        armLRz = 0.42 + Math.sin(time * 14.0) * 0.16;
        armLRx = 0.22;
        armRRz = 0.42 - Math.sin(time * 14.0) * 0.16;
        armRRx = -0.22;
        legLRz = 0.12;
        kneeLRz = 0.36;
        legRRz = -0.08;
        kneeRRz = 0.26;
        hairBounce = 0.38;
      } else if (poseMode === 'possession_break') {
        const spasm = Math.sin(time * 42.0) * 0.12;
        rootY = 0.22 + Math.sin(time * 6.0) * 0.04;
        rootRy = Math.sin(time * 19.0) * 0.12;
        sp1Rz = -0.24;
        sp2Rz = -0.32 + spasm;
        neckRz = -0.48 + spasm;
        neckRy = 0.32 + Math.cos(time * 31.0) * 0.20;
        armLRz = -0.12 + spasm;
        armLRx = 0.15;
        armRRz = -0.12 - spasm;
        armRRx = -0.15;
        legLRz = 0.16;
        kneeLRz = 0.42;
        legRRz = 0.06;
        kneeRRz = 0.30;
        hairBounce = 0.52;
      } else if (poseMode === 'possession_transform') {
        rootY = 0.20 + Math.sin(time * 2.4) * 0.04;
        sp1Rz = -0.12 + breathWave * 0.04;
        sp2Rz = -0.14 + breathWave * 0.05;
        neckRz = -0.18 + Math.sin(time * 11.0) * 0.06;
        neckRy = 0.22 * Math.sin(time * 1.8);
        armLRz = 0.28 + Math.sin(time * 2.2) * 0.08;
        armLRx = -0.18;
        armL3Rx = -0.22;
        armRRz = 0.28 + Math.sin(time * 2.2) * 0.08;
        armRRx = 0.18;
        armR3Rx = 0.22;
        legLRz = 0.08;
        kneeLRz = 0.22;
        legRRz = -0.05;
        kneeRRz = 0.12;
        hairBounce = 0.30;
      } else if (poseMode === 'matriarch_idle') {
        rootY = 0.06 + Math.sin(time * 1.45) * 0.035;
        rootRx = Math.sin(time * 0.85) * 0.05;
        rootRy = Math.sin(time * 0.55) * 0.07;
        sp1Rz = -0.04 + breathWave * 0.04;
        sp2Rz = 0.05 + breathWave * 0.05;
        neckRy = 0.20 + Math.sin(time * 0.9) * 0.10 + fastTwitch;
        neckRz = -0.04 + Math.sin(time * 12.0) * 0.025 + breathWave * 0.04;
        neckRx = Math.sin(time * 0.65) * 0.10;
        armLRz = 0.72 + Math.sin(time * 1.45) * 0.08;
        armLRx = -0.45 + Math.sin(time * 1.1) * 0.08;
        armL3Rx = -0.42;
        armRRz = 0.78 + Math.cos(time * 1.45) * 0.08;
        armRRx = 0.42 + Math.cos(time * 1.1) * 0.08;
        armR3Rx = 0.38;
        legLRx = 0.06;
        legRRx = -0.06;
        kneeLRz = 0.08 + Math.max(0, breathWave) * 0.06;
        kneeRRz = 0.05;
        hairBounce = 0.18;
      } else if (poseMode === 'manic_laugh') {
        const laughShake = Math.sin(time * 14.0);
        rootY = 0.12 + Math.abs(laughShake) * 0.032;
        sp1Rz = -0.14 + laughShake * 0.05;
        sp2Rz = -0.18 + laughShake * 0.075;
        neckRz = -0.34 + laughShake * 0.11;
        neckRy = 0.25 * Math.sin(time * 2.5) + fastTwitch;
        armLRz = 0.18 + laughShake * 0.10;
        armLRx = -0.22;
        armL3Rx = -0.34;
        armRRz = 0.18 - laughShake * 0.10;
        armRRx = 0.22;
        armR3Rx = 0.34;
        legLRx = 0.08;
        legRRx = -0.08;
        kneeLRz = 0.16;
        kneeRRz = 0.12;
        hairBounce = 0.40;
      } else if (poseMode === 'dominant_gaze') {
        rootY = 0.03 + Math.sin(time * 1.6) * 0.02;
        sp1Rz = 0.16 + breathWave * 0.03;
        sp2Rz = 0.20 + breathWave * 0.04;
        neckRz = -0.26 + Math.sin(time * 11.0) * 0.025;
        neckRy = 0.28 + Math.sin(time * 1.3) * 0.09 + fastTwitch;
        armLRz = 0.62 + Math.sin(time * 2.2) * 0.06;
        armLRx = -0.78;
        armL3Rx = -0.35 + Math.sin(time * 3.5) * 0.12;
        armRRz = 0.68 + Math.cos(time * 2.2) * 0.06;
        armRRx = 0.72;
        armR3Rx = 0.35 + Math.cos(time * 3.5) * 0.12;
        legLRz = -0.08;
        kneeLRz = 0.12;
        legRRz = 0.06;
        hairBounce = 0.18;
      } else if (poseMode === 'maid_curtsy') {
        const sway = Math.sin(time * 1.8);
        rootY = -0.05 + Math.abs(sway) * 0.025;
        rootRx = sway * 0.11;
        rootRy = sway * 0.22;
        sp1Rz = 0.12;
        sp2Rz = 0.08 + breathWave * 0.03;
        neckRy = -sway * 0.22 + 0.18;
        neckRz = -0.08 + Math.sin(time * 10.0) * 0.02;
        armLRz = 0.88 + sway * 0.06;
        armLRx = -0.28;
        armL3Rx = -0.22;
        armRRz = 0.88 - sway * 0.06;
        armRRx = 0.28;
        armR3Rx = 0.22;
        legLRz = -0.22;
        kneeLRz = 0.34;
        legLRx = 0.08;
        legRRz = 0.18;
        kneeRRz = 0.28;
        legRRx = -0.08;
        hairBounce = 0.24;
      } else if (poseMode === 'liquid_surge') {
        const surgePulse = Math.sin(time * 9.0);
        rootY = 0.24 + Math.sin(time * 3.2) * 0.05;
        sp1Rz = -0.16;
        sp2Rz = -0.20 + surgePulse * 0.04;
        neckRz = -0.28 + surgePulse * 0.06;
        neckRy = Math.sin(time * 3.8) * 0.18 + fastTwitch;
        armLRz = -0.45 + surgePulse * 0.08;
        armLRx = -0.18;
        armRRz = -0.45 - surgePulse * 0.08;
        armRRx = 0.18;
        legLRz = 0.12;
        kneeLRz = 0.32;
        legRRz = -0.06;
        kneeRRz = 0.18;
        hairBounce = 0.48;
      }

      // =====================================================================
      // BLEND PROCEDURAL WALKING / GLIDING LOCOMOTION WHEN PLAYER MOVES PIBBY!
      // =====================================================================
      if (moveAmt > 0.02 && !poseMode.startsWith('possession')) {
        const s = Math.sin(walkPhase);
        const c = Math.cos(walkPhase);
        // Alternating leg stride (-Z swings forward, +Z swings backward, +Z knee bends back)
        const stride = 0.56 * moveAmt;
        legLRz = THREE.MathUtils.lerp(legLRz, -s * stride, moveAmt);
        legRRz = THREE.MathUtils.lerp(legRRz, s * stride, moveAmt);
        kneeLRz = THREE.MathUtils.lerp(kneeLRz, Math.max(0, c) * 0.68 * moveAmt + 0.08 * moveAmt, moveAmt);
        kneeRRz = THREE.MathUtils.lerp(kneeRRz, Math.max(0, -c) * 0.68 * moveAmt + 0.08 * moveAmt, moveAmt);
        legLRx *= 1.0 - moveAmt * 0.5;
        legRRx *= 1.0 - moveAmt * 0.5;

        // Hip bob + natural walking sway + forward lean
        rootY += Math.abs(s) * 0.055 * moveAmt;
        rootRx += s * 0.085 * moveAmt;
        rootRy += s * 0.14 * moveAmt;
        sp1Rz += 0.12 * moveAmt;
        sp2Ry -= s * 0.10 * moveAmt;

        // Counter-swing arms naturally while walking
        armLRx += s * 0.42 * moveAmt;
        armRRx += s * 0.42 * moveAmt; // Note: +X swings R forward, -X swings L forward, so same sign s is opposite stride!
        hairBounce += 0.24 * moveAmt;
      }

      // =====================================================================
      // LAYER MANUAL BODY POSE OVERRIDES (操控身体姿态微调)
      // =====================================================================
      if (manualPose && !poseMode.startsWith('possession')) {
        rootY += manualPose.floatHeight || 0;
        sp1Rz += (manualPose.torsoLean || 0) * 0.55;
        sp2Rz += (manualPose.torsoLean || 0) * 0.65;
        neckRz += manualPose.headPitch || 0;
        neckRy += manualPose.headTilt || 0;
        armLRz -= (manualPose.armLift || 0) * 1.15;
        armRRz -= (manualPose.armLift || 0) * 1.15;
      }

      // Apply root levitation offset smoothly
      pibbyRoot.position.y = THREE.MathUtils.lerp(pibbyRoot.position.y, rootY, lerpAmt);

      // Apply all skeletal offsets via gimbal-free local Quaternions
      setBoneOffset('Root', rootRx + flinch * 0.5, rootRy, rootRz, lerpAmt);
      setBoneOffset('bip_spine01', sp1Rx, sp1Ry, sp1Rz + flinch * 0.4, lerpAmt);
      setBoneOffset('bip_spine02', sp2Rx, sp2Ry, sp2Rz, lerpAmt);
      setBoneOffset('bip_neck', neckRx, neckRy + flinch, neckRz, lerpAmt);

      setBoneOffset('bip_armL02', armLRx, armLRy, armLRz, lerpAmt);
      setBoneOffset('bip_armL03', armL3Rx, 0, armL3Rz, lerpAmt);
      setBoneOffset('bip_armR02', armRRx, armRRy, armRRz, lerpAmt);
      setBoneOffset('bip_armR03', armR3Rx, 0, armR3Rz, lerpAmt);

      setBoneOffset('bip_legL01', legLRx, 0, legLRz, lerpAmt);
      setBoneOffset('bip_legL02', 0, 0, kneeLRz, lerpAmt);
      setBoneOffset('bip_legR01', legRRx, 0, legRRz, lerpAmt);
      setBoneOffset('bip_legR02', 0, 0, kneeRRz, lerpAmt);

      // Lively secondary physics on all 12 pink hair pigtail/bun bones
      const hairChains = [
        ['L_ihair1', 'L_ihair2', 'L_ihair3', 1],
        ['L_dhair1', 'L_dhair2', 'L_dhair3', 1.2],
        ['R_ihair1', 'R_ihair2', 'R_ihair3', -1],
        ['R_dhair1', 'R_dhair2', 'R_dhair3', -1.2]
      ];
      for (const [h1, h2, h3, dir] of hairChains) {
        const w1 = Math.sin(time * 2.6 + dir) * hairBounce;
        const w2 = Math.sin(time * 2.6 + dir - 0.7) * hairBounce * 1.3;
        const w3 = Math.sin(time * 2.6 + dir - 1.4) * hairBounce * 1.6;
        setBoneOffset(h1, w1 * 0.5, 0, w1, lerpAmt);
        setBoneOffset(h2, w2 * 0.5, 0, w2, lerpAmt);
        setBoneOffset(h3, w3 * 0.5, 0, w3, lerpAmt);
      }

      return { rootY, stepped };
    }
  };
}
