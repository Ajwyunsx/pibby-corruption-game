import * as THREE from 'three';

/**
 * Generates a delicate gothic lace alpha/color pattern texture for maid frills, apron trim & garters.
 */
function createLaceTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, 256, 128);
  // Crisp white lace base band
  ctx.fillStyle = '#f5f4fb';
  ctx.fillRect(0, 0, 256, 82);

  // Scalloped bottom lace arches
  for (let i = 0; i < 8; i++) {
    const cx = i * 32 + 16;
    ctx.beginPath();
    ctx.arc(cx, 82, 16, 0, Math.PI, false);
    ctx.fill();

    // Eyelet holes inside each scallop
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(cx, 78, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - 8, 60, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 8, 60, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  // Subtle ribbon line
  ctx.fillStyle = 'rgba(20, 15, 30, 0.25)';
  ctx.fillRect(0, 20, 256, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(5, 1);
  return tex;
}

/**
 * Helper to create a cute gothic satin bow (two loops + knot + dangling tails)
 */
function createSatinBow(mat, scale = 1.0) {
  const bow = new THREE.Group();
  const loopGeo = new THREE.SphereGeometry(1.0, 12, 10);
  loopGeo.scale(1.45, 0.85, 0.45);

  const leftLoop = new THREE.Mesh(loopGeo, mat);
  leftLoop.position.set(-1.15, 0.15, 0);
  leftLoop.rotation.z = 0.22;
  bow.add(leftLoop);

  const rightLoop = new THREE.Mesh(loopGeo, mat);
  rightLoop.position.set(1.15, 0.15, 0);
  rightLoop.rotation.z = -0.22;
  bow.add(rightLoop);

  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 10), mat);
  knot.scale.set(0.85, 0.9, 0.72);
  bow.add(knot);

  const tailGeo = new THREE.BoxGeometry(0.65, 2.4, 0.18);
  const leftTail = new THREE.Mesh(tailGeo, mat);
  leftTail.position.set(-0.62, -1.25, -0.05);
  leftTail.rotation.z = -0.24;
  bow.add(leftTail);

  const rightTail = new THREE.Mesh(tailGeo, mat);
  rightTail.position.set(0.62, -1.25, -0.05);
  rightTail.rotation.z = 0.24;
  bow.add(rightTail);

  bow.scale.setScalar(scale);
  return bow;
}

/**
 * Builds the complete 3D Gothic Black-Silk Maid Outfit (黑丝女仆装)
 * precisely fitted to Pibby's unscaled Armature.001 world coordinates,
 * then attached via `bone.attach()` to her live skeleton bones so every piece
 * moves seamlessly with breathing, struggling, curtsying, laughing, and 1st-person body viewing!
 */
export function buildMaidOutfit(bones, modelHolder, bodyLiquidMat) {
  const laceTex = createLaceTexture();

  // Materials
  const blackVelvetMat = new THREE.MeshStandardMaterial({
    color: 0x0d0b14,
    roughness: 0.58,
    metalness: 0.12,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0
  });

  const satinBowMat = new THREE.MeshStandardMaterial({
    color: 0x160c22,
    emissive: 0x12041c,
    emissiveIntensity: 0.35,
    roughness: 0.28,
    metalness: 0.32,
    transparent: true,
    opacity: 0
  });

  const whiteFabricMat = new THREE.MeshStandardMaterial({
    color: 0xf0eef8,
    roughness: 0.65,
    metalness: 0.04,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0
  });

  const whiteLaceMat = new THREE.MeshStandardMaterial({
    map: laceTex,
    color: 0xf7f5ff,
    roughness: 0.55,
    metalness: 0.05,
    side: THREE.DoubleSide,
    transparent: true,
    alphaTest: 0.15,
    opacity: 0
  });

  const shoeLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x09080f,
    roughness: 0.16,
    metalness: 0.45,
    transparent: true,
    opacity: 0
  });

  const accentGemMat = new THREE.MeshStandardMaterial({
    color: 0xd81b78,
    emissive: 0x800a44,
    emissiveIntensity: 0.7,
    roughness: 0.18,
    metalness: 0.5,
    transparent: true,
    opacity: 0
  });

  const allMaterials = [
    blackVelvetMat,
    satinBowMat,
    whiteFabricMat,
    whiteLaceMat,
    shoeLeatherMat,
    accentGemMat
  ];

  // Ensure world matrices are fresh before world-space bone attachment
  // modelHolder is upright (+Y up, facing +Z, unscaled) so every coordinate maps 1:1 to Pibby!
  modelHolder.updateMatrixWorld(true);

  const attachedPieces = [];
  const headPieces = []; // Hidden in 1st-person view so headband doesn't clip camera

  const attachToBone = (boneName, obj, isHead = false) => {
    const bone = bones[boneName];
    if (!bone) return;
    modelHolder.add(obj);
    obj.updateMatrixWorld(true);
    bone.attach(obj);
    attachedPieces.push(obj);
    if (isHead) headPieces.push(obj);
  };

  // =========================================================================
  // 1. MULTI-LAYERED PLEATED BLACK MAID SKIRT + WHITE PETTICOAT + APRON (bip_spine01 / Root)
  // Waist: Y=23.2 (rx=7.3, rz=5.7) -> Hem: Y=12.4 (rx=14.4, rz=12.0), center Z=1.95
  // =========================================================================
  const skirtGroup = new THREE.Group();
  skirtGroup.name = 'MaidSkirtGroup';
  skirtGroup.position.set(0, 22.8, 1.95);

  // Outer pleated black velvet maid skirt (custom radially-pleated open cone!)
  const skirtSegs = 64;
  const skirtGeo = new THREE.CylinderGeometry(7.35, 13.8, 10.6, skirtSegs, 6, true);
  const sPos = skirtGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const y = sPos.getY(i); // +5.3 at waist, -5.3 at hem
    const z = sPos.getZ(i);
    const t = THREE.MathUtils.clamp((5.3 - y) / 10.6, 0, 1); // 0=waist, 1=hem
    const angle = Math.atan2(z, x);
    // Elliptical fit (slightly narrower front-to-back at waist, puffy round flare at bottom)
    const zScale = THREE.MathUtils.lerp(0.79, 0.88, t);
    // 18 crisp gothic pleats deepening toward hem
    const pleat = Math.sin(angle * 18.0) * (0.18 + t * 0.95);
    const bellFlare = Math.sin(t * Math.PI * 0.65) * 1.15;
    const rad = Math.hypot(x, z) + pleat + bellFlare;
    sPos.setXYZ(i, Math.cos(angle) * rad, y, Math.sin(angle) * rad * zScale);
  }
  skirtGeo.computeVertexNormals();
  const blackSkirt = new THREE.Mesh(skirtGeo, blackVelvetMat);
  blackSkirt.position.y = -5.1;
  blackSkirt.castShadow = true;
  skirtGroup.add(blackSkirt);

  // Crisp white lace trim along bottom edge of black skirt
  const hemLaceGeo = new THREE.CylinderGeometry(13.2, 14.8, 2.2, 48, 1, true);
  hemLaceGeo.scale(1.0, 1.0, 0.88);
  const hemLace = new THREE.Mesh(hemLaceGeo, whiteLaceMat);
  hemLace.position.y = -10.4;
  skirtGroup.add(hemLace);

  // Inner puffy white petticoat peeking out underneath
  const petticoatGeo = new THREE.CylinderGeometry(7.0, 12.6, 10.8, 36, 2, true);
  petticoatGeo.scale(1.0, 1.0, 0.86);
  const petticoat = new THREE.Mesh(petticoatGeo, whiteFabricMat);
  petticoat.position.y = -5.45;
  skirtGroup.add(petticoat);

  // Waistband cinch belt
  const waistBandGeo = new THREE.CylinderGeometry(7.65, 7.75, 2.0, 32, 1, false);
  waistBandGeo.scale(1.0, 1.0, 0.80);
  const waistBand = new THREE.Mesh(waistBandGeo, whiteFabricMat);
  waistBand.position.y = 0.2;
  skirtGroup.add(waistBand);

  // Front White Frilled Maid Apron (弧形围裙 — faces +Z! Directly visible when looking down in 1st-person!)
  const apronGeo = new THREE.CylinderGeometry(
    7.85,
    14.3,
    9.2,
    24,
    4,
    true,
    -Math.PI * 0.34,
    Math.PI * 0.68
  );
  // Three.js CylinderGeometry theta=0 is at +Z! So -0.34*PI to +0.34*PI centers right on +Z (front)!
  const aPos = apronGeo.attributes.position;
  for (let i = 0; i < aPos.count; i++) {
    const x = aPos.getX(i);
    const y = aPos.getY(i);
    const z = aPos.getZ(i);
    const t = THREE.MathUtils.clamp((4.6 - y) / 9.2, 0, 1);
    const ang = Math.atan2(x, z);
    const zScale = THREE.MathUtils.lerp(0.81, 0.90, t);
    const ruffle = Math.sin(ang * 22.0) * (0.1 + t * 0.42);
    const rad = Math.hypot(x, z) + ruffle + 0.45 + Math.sin(t * Math.PI * 0.6) * 0.95;
    aPos.setXYZ(i, Math.sin(ang) * rad, y, Math.cos(ang) * rad * zScale);
  }
  apronGeo.computeVertexNormals();
  const frontApron = new THREE.Mesh(apronGeo, whiteFabricMat);
  frontApron.position.y = -4.55;
  skirtGroup.add(frontApron);

  // Frilled lace border around the apron hem
  const apronLaceGeo = new THREE.CylinderGeometry(
    13.8,
    15.1,
    1.85,
    24,
    1,
    true,
    -Math.PI * 0.35,
    Math.PI * 0.70
  );
  apronLaceGeo.scale(1.0, 1.0, 0.90);
  const apronLace = new THREE.Mesh(apronLaceGeo, whiteLaceMat);
  apronLace.position.y = -9.25;
  skirtGroup.add(apronLace);

  // Big Gothic White/Black Satin Maid Bow at the back waist (-Z)
  const backBow = createSatinBow(whiteFabricMat, 2.35);
  backBow.position.set(0, -0.3, -6.5);
  backBow.rotation.y = Math.PI;
  skirtGroup.add(backBow);

  // Dripping black glitch sludge ribbons clinging to the maid skirt hem!
  if (bodyLiquidMat) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const drop = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), bodyLiquidMat);
      drop.scale.set(0.85, 2.2, 0.75);
      drop.position.set(Math.sin(a) * 12.6, -9.2 - (i % 2) * 1.1, Math.cos(a) * 11.1);
      skirtGroup.add(drop);
    }
  }

  attachToBone('Root', skirtGroup);

  // =========================================================================
  // 2. BLACK VELVET MAID BODICE + WHITE BIB + RUFFLED COLLAR + BOW (bip_spine02)
  // Chest: Y=23.2..37.6, center (0, 30.8, 1.97), rx=7.3, rz=6.1
  // =========================================================================
  const bodiceGroup = new THREE.Group();
  bodiceGroup.name = 'MaidBodiceGroup';
  bodiceGroup.position.set(0, 30.5, 1.97);

  // Main black velvet torso dress bodice
  const bodiceGeo = new THREE.CylinderGeometry(7.75, 7.55, 14.2, 32, 4, false);
  bodiceGeo.scale(1.0, 1.0, 0.85);
  const bodiceMesh = new THREE.Mesh(bodiceGeo, blackVelvetMat);
  bodiceMesh.castShadow = true;
  bodiceGroup.add(bodiceMesh);

  // Front crisp white apron bib (square/heart shaped panel over chest +Z)
  const bibGeo = new THREE.CylinderGeometry(7.92, 7.72, 11.4, 18, 2, true, -0.44, 0.88);
  bibGeo.scale(1.0, 1.0, 0.86);
  const bibMesh = new THREE.Mesh(bibGeo, whiteFabricMat);
  bibMesh.position.y = -0.6;
  bodiceGroup.add(bibMesh);

  // Left & Right vertical shoulder ruffle straps (frilled white lace over shoulders!)
  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(6.85, 0.72, 8, 24, Math.PI * 0.95), whiteLaceMat);
    strap.position.set(side * 3.8, 0.6, 0.0);
    strap.rotation.y = Math.PI / 2;
    strap.scale.set(0.95, 1.05, 0.65);
    bodiceGroup.add(strap);
  }

  // High gothic ruffled maid collar around the neck
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.9, 2.6, 28, 1, true), whiteLaceMat);
  collar.position.set(0, 7.3, 0.15);
  collar.scale.set(1.0, 1.0, 0.92);
  bodiceGroup.add(collar);

  const choker = new THREE.Mesh(new THREE.TorusGeometry(5.55, 0.52, 8, 24), blackVelvetMat);
  choker.position.set(0, 7.6, 0.15);
  choker.rotation.x = Math.PI / 2;
  choker.scale.set(1.0, 0.92, 1.0);
  bodiceGroup.add(choker);

  // Satin maid neck bow tie + glowing crimson-pink gothic brooch gem
  const neckBow = createSatinBow(satinBowMat, 1.45);
  neckBow.position.set(0, 5.4, 6.95);
  bodiceGroup.add(neckBow);

  const brooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 1), accentGemMat);
  brooch.position.set(0, 5.55, 7.42);
  brooch.scale.set(0.85, 1.1, 0.5);
  bodiceGroup.add(brooch);

  // Cute decorative white buttons down front bib
  for (let b = 0; b < 3; b++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), blackVelvetMat);
    btn.position.set(0, 2.2 - b * 2.4, 6.82);
    bodiceGroup.add(btn);
  }

  attachToBone('bip_spine02', bodiceGroup);

  // =========================================================================
  // 3. PUFFY BLACK MAID SLEEVES & WHITE LACE WRIST CUFFS (bip_armL/R 02 & 03)
  // Arms: X = ±8.5..±23.5, Y = 38.0, Z = 2.39
  // =========================================================================
  for (const [side, upperBone, lowerBone] of [
    [1, 'bip_armL02', 'bip_armL03'],
    [-1, 'bip_armR02', 'bip_armR03']
  ]) {
    // Puffy gothic upper sleeve
    const sleeveGroup = new THREE.Group();
    sleeveGroup.position.set(side * 10.6, 38.0, 2.39);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(3.75, 16, 12), blackVelvetMat);
    puff.scale.set(1.15, 0.96, 1.05);
    sleeveGroup.add(puff);

    const sleeveRuffle = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.65, 8, 20), whiteLaceMat);
    sleeveRuffle.position.set(side * 3.1, 0, 0);
    sleeveRuffle.rotation.y = Math.PI / 2;
    sleeveGroup.add(sleeveRuffle);

    attachToBone(upperBone, sleeveGroup);

    // Lower arm fitted sheer-black sleevelet + crisp white ruffled lace wrist cuff!
    const cuffGroup = new THREE.Group();
    cuffGroup.position.set(side * 18.6, 38.0, 2.44);

    const wristCuff = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 3.35, 2.5, 20, 1, true), whiteLaceMat);
    wristCuff.rotation.z = side * Math.PI / 2;
    cuffGroup.add(wristCuff);

    const wristRibbon = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.42, 8, 20), blackVelvetMat);
    wristRibbon.rotation.y = Math.PI / 2;
    wristRibbon.position.x = -side * 0.8;
    cuffGroup.add(wristRibbon);

    const tinyBow = createSatinBow(satinBowMat, 0.65);
    tinyBow.position.set(-side * 0.7, 2.95, 0.3);
    cuffGroup.add(tinyBow);

    attachToBone(lowerBone, cuffGroup);
  }

  // =========================================================================
  // 4. BLACK-SILK THIGH LACE GARTERS (黑丝蕾丝腿环 + 蝴蝶结) & MARY JANE MAID SHOES
  // Thighs: (±3.85, 15.8, 1.95), Feet/Ankles: (±4.05, 1.4, 1.8)
  // =========================================================================
  for (const [side, thighBone, calfBone] of [
    [1, 'bip_legL01', 'bip_legL02'],
    [-1, 'bip_legR01', 'bip_legR02']
  ]) {
    // Sculpted 3D lace garter band + gothic bow at upper thigh (where sheer black stockings end!)
    const garterGroup = new THREE.Group();
    garterGroup.position.set(side * 3.85, 15.9, 1.92);

    const garterBand = new THREE.Mesh(new THREE.CylinderGeometry(2.68, 2.74, 1.55, 22, 1, true), whiteLaceMat);
    garterBand.scale.set(1.0, 1.0, 1.15);
    garterGroup.add(garterBand);

    const garterRibbon = new THREE.Mesh(new THREE.TorusGeometry(2.70, 0.28, 8, 22), blackVelvetMat);
    garterRibbon.rotation.x = Math.PI / 2;
    garterRibbon.scale.set(1.0, 1.15, 1.0);
    garterGroup.add(garterRibbon);

    const thighBow = createSatinBow(accentGemMat, 0.68);
    thighBow.position.set(side * 1.4, 0.0, 2.85);
    thighBow.rotation.y = side * 0.42;
    garterGroup.add(thighBow);

    attachToBone(thighBone, garterGroup);

    // Glossy Black Mary Jane Maid Shoes + Ankle Strap + White Lace Ankle Trim
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(side * 4.08, 1.5, 1.95);

    const shoeSole = new THREE.Mesh(new THREE.SphereGeometry(2.65, 16, 12), shoeLeatherMat);
    shoeSole.scale.set(0.96, 0.62, 1.42);
    shoeSole.position.set(0, -0.2, 0.85);
    shoeGroup.add(shoeSole);

    const ankleStrap = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.34, 8, 20), shoeLeatherMat);
    ankleStrap.rotation.x = Math.PI / 2;
    ankleStrap.position.set(0, 1.35, 0.05);
    ankleStrap.scale.set(1.0, 1.22, 1.0);
    shoeGroup.add(ankleStrap);

    const ankleFrill = new THREE.Mesh(new THREE.CylinderGeometry(2.48, 2.68, 1.2, 20, 1, true), whiteLaceMat);
    ankleFrill.position.set(0, 2.15, -0.05);
    ankleFrill.scale.set(1.0, 1.0, 1.2);
    shoeGroup.add(ankleFrill);

    attachToBone(calfBone, shoeGroup);
  }

  // =========================================================================
  // 5. GOTHIC LACE MAID HEADBAND (女仆蕾丝发箍) ON TOP OF HEAD (bip_neck)
  // Head center (0, 50.14, 1.40), top Y=60.4
  // =========================================================================
  const headbandGroup = new THREE.Group();
  headbandGroup.name = 'MaidHeadband';
  headbandGroup.position.set(0, 51.0, 2.2);

  // Curved black velvet headband arch resting snugly on Pibby's crown
  const bandArch = new THREE.Mesh(
    new THREE.TorusGeometry(10.55, 0.72, 10, 28, Math.PI * 0.82),
    blackVelvetMat
  );
  bandArch.rotation.z = Math.PI * 0.09;
  bandArch.position.y = 0.2;
  headbandGroup.add(bandArch);

  // Ruffled white lace fan crowning the maid headband!
  const ruffleCount = 13;
  for (let i = 0; i < ruffleCount; i++) {
    const f = (i / (ruffleCount - 1)) - 0.5; // -0.5 .. +0.5
    const ang = Math.PI / 2 + f * Math.PI * 0.68;
    const frill = new THREE.Mesh(new THREE.CircleGeometry(2.35, 12), whiteFabricMat);
    frill.position.set(Math.cos(ang) * 11.4, Math.sin(ang) * 11.4 + 0.3, 0.45 + Math.sin(i * 1.9) * 0.25);
    frill.rotation.z = ang - Math.PI / 2;
    frill.rotation.y = Math.sin(i * 2.1) * 0.28;
    headbandGroup.add(frill);
  }

  // Side gothic ribbons on the headband
  for (const side of [-1, 1]) {
    const sideBow = createSatinBow(satinBowMat, 0.95);
    sideBow.position.set(side * 9.8, 5.2, 1.1);
    sideBow.rotation.z = -side * 0.55;
    headbandGroup.add(sideBow);
  }

  attachToBone('bip_neck', headbandGroup, true);

  let currentProgress = 0;
  let headHidden = false;

  return {
    allMaterials,
    setProgress(progress) {
      currentProgress = THREE.MathUtils.clamp(progress, 0, 1);
      const vis = currentProgress > 0.02;
      for (const m of allMaterials) {
        m.opacity = currentProgress;
        m.depthWrite = currentProgress > 0.85;
      }
      for (const piece of attachedPieces) {
        const isHead = headPieces.includes(piece);
        piece.visible = vis && !(headHidden && isHead);
      }
    },
    setHeadHidden(hidden) {
      headHidden = hidden;
      const vis = currentProgress > 0.02;
      for (const piece of headPieces) {
        piece.visible = vis && !headHidden;
      }
    }
  };
}
