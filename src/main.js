import * as THREE from 'three';
import { createDarkRoom } from './darkRoom.js';
import { createGlitchLiquidSystem } from './glitchLiquid.js';
import { loadPibbyRig } from './pibbyRig.js';
import { CorruptionAudio } from './audio.js';

// =========================================================================
// DOM References
// =========================================================================
const canvas = document.getElementById('scene-canvas');
const loadingScreen = document.getElementById('loading-screen');
const loadingStatus = document.getElementById('loading-status');
const loadingBar = document.getElementById('loading-bar');

const stageBadge = document.getElementById('stage-badge');
const stageLabel = document.getElementById('stage-label');
const corruptionFill = document.getElementById('corruption-fill');
const corruptionPct = document.getElementById('corruption-pct');
const glitchFlash = document.getElementById('glitch-flash');

const cinematicBanner = document.getElementById('cinematic-banner');
const cinematicKicker = document.getElementById('cinematic-kicker');
const cinematicText = document.getElementById('cinematic-text');

const fpHint = document.getElementById('fp-hint');
const btnFpLookToggle = document.getElementById('btn-fp-look-toggle');

const joystickWrap = document.getElementById('joystick-wrap');
const joystickBase = document.getElementById('joystick-base');
const joystickKnob = document.getElementById('joystick-knob');

const btnCameraMode = document.getElementById('btn-camera-mode');
const cameraModeText = document.getElementById('camera-mode-text');
const btnAudio = document.getElementById('btn-audio');
const btnDrawer = document.getElementById('btn-drawer');
const btnCloseDrawer = document.getElementById('btn-close-drawer');
const sideDrawer = document.getElementById('side-drawer');

const corruptionSlider = document.getElementById('corruption-slider');
const sliderVal = document.getElementById('slider-val');

const poseTorsoLean = document.getElementById('pose-torso-lean');
const poseHeadPitch = document.getElementById('pose-head-pitch');
const poseHeadTilt = document.getElementById('pose-head-tilt');
const poseArmLift = document.getElementById('pose-arm-lift');
const poseFloatH = document.getElementById('pose-float-h');
const btnResetBody = document.getElementById('btn-reset-body');

const phaseCorruptUI = document.getElementById('phase-corrupt-ui');
const phaseMatriarchUI = document.getElementById('phase-matriarch-ui');
const btnInject = document.getElementById('btn-inject');
const btnFastPossess = document.getElementById('btn-fast-possess');
const btnInstantPossess = document.getElementById('btn-instant-possess');
const btnInstantMatriarch = document.getElementById('btn-instant-matriarch');
const btnResetClean = document.getElementById('btn-reset-clean');
const cmdButtons = Array.from(document.querySelectorAll('.cmd-btn'));
const presetButtons = Array.from(document.querySelectorAll('.preset-btn[data-preset]'));

// =========================================================================
// Three.js Renderer, Scene & Camera
// =========================================================================
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.04, 30);

const darkRoom = createDarkRoom(scene);
const glitchLiquid = createGlitchLiquidSystem(scene);
const audio = new CorruptionAudio();

// =========================================================================
// Core Game State
// =========================================================================
const ROOM_BOUND = 2.85; // Keep Pibby cleanly inside the 7.6m x 7.6m dark chamber walls

const state = {
  phase: 'corrupting', // 'corrupting' | 'possessing' | 'matriarch'
  corruption: 0.08,
  targetCorruption: 0.08,
  isInjecting: false,
  isPossessing: false,
  possessionTimer: 0,
  possessionDuration: 9.2,

  // Visual morph channels (0..1)
  stockingProgress: 0,
  outfitProgress: 0,
  eyeVoidAmount: 0,
  laughAmount: 0,
  wrapIntensity: 0,

  // Pose & Effects
  poseMode: 'scared_idle',
  matriarchCommand: 'matriarch_idle',
  breath: 0.5,
  surge: 0,
  cameraShake: 0,
  pibbyOffsetY: 0,

  // Pibby Body Movement State (操控身体在暗室中自由移动!)
  posX: 0,
  posZ: 0,
  bodyYaw: 0,          // 0 = facing +Z
  targetBodyYaw: 0,
  moveSpeed: 0,        // smoothed 0..1 locomotion blend
  joyX: 0,             // -1..+1 right/left input
  joyY: 0,             // -1..+1 forward/back input (+1 = push UP/forward)

  // Manual Body Posture Fine-Tuning Sliders
  manualPose: {
    torsoLean: 0,
    headPitch: 0,
    headTilt: 0,
    armLift: 0,
    floatHeight: 0
  },

  // Camera Mode: 'third' | 'first'
  cameraMode: 'third',

  // Third-person orbit (tracks Pibby's posX, posZ!)
  orbit: {
    theta: 0.06,
    phi: 1.44,
    radius: 2.38,
    targetTheta: 0.06,
    targetPhi: 1.44,
    targetRadius: 2.38,
    focusY: 0.86,
    targetFocusY: 0.86,
    followX: 0,
    followZ: 0
  },

  // First-person look angles relative to Pibby's bodyYaw
  fp: {
    yaw: 0,
    pitch: -0.92,
    targetYaw: 0,
    targetPitch: -0.92,
    lookingDown: true
  }
};

let pibbyRig = null;

function vibrate(pattern) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore
    }
  }
}

function triggerGlitchFlash(durationMs = 110) {
  glitchFlash.classList.add('active');
  setTimeout(() => glitchFlash.classList.remove('active'), durationMs);
}

/** Shortest-angle interpolation for smooth turning */
function lerpAngle(current, target, t) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * t;
}

// =========================================================================
// Camera Mode Switching (第三视角 <-> 第一视角看向自己身体)
// =========================================================================
function setCameraMode(mode, silent = false) {
  state.cameraMode = mode;
  const isFP = mode === 'first';

  if (pibbyRig) {
    pibbyRig.setFirstPersonMask(isFP);
  }

  camera.fov = isFP ? 68 : 48;
  camera.updateProjectionMatrix();

  cameraModeText.textContent = isFP ? '第一视角' : '第三视角';
  btnCameraMode.classList.toggle('fp-active', isFP);
  fpHint.classList.toggle('hidden', !isFP);

  if (isFP) {
    state.fp.targetYaw = 0;
    state.fp.targetPitch = -0.96;
    state.fp.lookingDown = true;
    if (!silent) audio.playGlitchBurst(0.35);
  } else {
    // Align 3rd person camera nicely in front of whichever direction Pibby currently faces
    state.orbit.targetTheta = state.bodyYaw + 0.08;
    if (!silent) audio.playGlitchBurst(0.25);
  }
}

// =========================================================================
// Possession Cinematic Sequence (附身过程动画 · 加强支配感)
// =========================================================================
function startPossessionSequence() {
  audio.init();
  state.phase = 'possessing';
  state.isPossessing = true;
  state.possessionTimer = 0;
  state.isInjecting = false;
  btnInject.classList.remove('holding');

  setCameraMode('third', true);
  phaseCorruptUI.classList.add('hidden');
  phaseMatriarchUI.classList.add('hidden');
  joystickWrap.classList.add('hidden');
  cinematicBanner.classList.remove('hidden');

  audio.playDominanceDrop();
  vibrate([60, 40, 120, 40, 180]);
  triggerGlitchFlash(180);
  syncHUD();
}

function finishPossessionToMatriarch() {
  state.isPossessing = false;
  state.phase = 'matriarch';
  state.corruption = 1.0;
  state.targetCorruption = 1.0;
  state.stockingProgress = 1.0;
  state.outfitProgress = 1.0;
  state.eyeVoidAmount = 1.0;
  state.laughAmount = 1.0;
  state.wrapIntensity = 0.25;
  state.matriarchCommand = 'manic_laugh';
  state.poseMode = 'manic_laugh';

  cinematicBanner.classList.add('hidden');
  phaseCorruptUI.classList.add('hidden');
  phaseMatriarchUI.classList.remove('hidden');
  joystickWrap.classList.remove('hidden');

  cmdButtons.forEach((b) => b.classList.toggle('active', b.dataset.cmd === 'manic_laugh'));

  state.orbit.targetTheta = state.bodyYaw + 0.08;
  state.orbit.targetPhi = 1.44;
  state.orbit.targetRadius = 2.35;
  state.orbit.targetFocusY = 0.88;

  audio.playManicLaugh();
  triggerGlitchFlash(150);
  syncHUD();
}

function jumpInstantMatriarch() {
  audio.init();
  setCameraMode('third', true);
  finishPossessionToMatriarch();
}

function resetToClean() {
  audio.init();
  state.isPossessing = false;
  state.phase = 'corrupting';
  state.corruption = 0.06;
  state.targetCorruption = 0.06;
  state.stockingProgress = 0;
  state.outfitProgress = 0;
  state.eyeVoidAmount = 0;
  state.laughAmount = 0;
  state.wrapIntensity = 0;
  state.poseMode = 'scared_idle';
  state.surge = 0;

  cinematicBanner.classList.add('hidden');
  phaseMatriarchUI.classList.add('hidden');
  phaseCorruptUI.classList.remove('hidden');
  joystickWrap.classList.remove('hidden');

  state.orbit.targetTheta = state.bodyYaw + 0.06;
  state.orbit.targetPhi = 1.44;
  state.orbit.targetRadius = 2.38;
  state.orbit.targetFocusY = 0.86;
  syncHUD();
}

function resetBodyAndPose() {
  state.posX = 0;
  state.posZ = 0;
  state.bodyYaw = 0;
  state.targetBodyYaw = 0;
  state.manualPose.torsoLean = 0;
  state.manualPose.headPitch = 0;
  state.manualPose.headTilt = 0;
  state.manualPose.armLift = 0;
  state.manualPose.floatHeight = 0;

  poseTorsoLean.value = '0';
  poseHeadPitch.value = '0';
  poseHeadTilt.value = '0';
  poseArmLift.value = '0';
  poseFloatH.value = '0';

  if (state.cameraMode === 'third') {
    state.orbit.targetTheta = 0.06;
    state.orbit.targetPhi = 1.44;
    state.orbit.targetRadius = 2.38;
    state.orbit.targetFocusY = 0.86;
  } else {
    state.fp.targetYaw = 0;
    state.fp.targetPitch = -0.96;
  }
}

let lastBeatIndex = -1;
function updatePossessionCinematic(dt) {
  state.possessionTimer += dt;
  const t = state.possessionTimer;
  const dur = state.possessionDuration;
  const p = THREE.MathUtils.clamp(t / dur, 0, 1);

  state.corruption = THREE.MathUtils.clamp(0.45 + p * 0.65, 0, 1);
  state.targetCorruption = state.corruption;
  const baseYaw = state.bodyYaw;

  if (t < 2.4) {
    const b = t / 2.4;
    if (lastBeatIndex !== 1) {
      lastBeatIndex = 1;
      cinematicKicker.textContent = 'PHASE 01 // ENCROACHMENT';
      cinematicText.textContent = '黑液缠绕 · 无法逃脱';
      audio.playGlitchBurst(0.8);
      vibrate([40, 30, 70]);
    }
    state.poseMode = 'possession_wrap';
    state.wrapIntensity = THREE.MathUtils.smoothstep(b, 0, 1);
    state.stockingProgress = THREE.MathUtils.smoothstep(b, 0.2, 1.0);
    state.outfitProgress = 0;
    state.eyeVoidAmount = b * 0.35;
    state.laughAmount = 0;
    state.surge = 0.55 + b * 0.3;
    state.cameraShake = 0.014;

    state.orbit.targetTheta = baseYaw - 0.45 + b * 0.9;
    state.orbit.targetPhi = 1.56 - b * 0.14;
    state.orbit.targetRadius = 2.05 - b * 0.32;
    state.orbit.targetFocusY = 0.62 + b * 0.38;
  } else if (t < 5.0) {
    const b = (t - 2.4) / 2.6;
    if (lastBeatIndex !== 2) {
      lastBeatIndex = 2;
      cinematicKicker.textContent = 'PHASE 02 // MIND OVERWRITE';
      cinematicText.textContent = '放弃抵抗 · 交出意识';
      audio.playDominanceDrop();
      audio.playGlitchBurst(1.0);
      triggerGlitchFlash(210);
      vibrate([90, 30, 110, 30, 140]);
    }
    state.poseMode = 'possession_break';
    state.wrapIntensity = 1.0;
    state.stockingProgress = 1.0;
    state.outfitProgress = THREE.MathUtils.smoothstep(b, 0.25, 0.95);
    state.eyeVoidAmount = 0.35 + b * 0.65;
    state.laughAmount = THREE.MathUtils.smoothstep(b, 0.55, 1.0) * 0.55;
    state.surge = 1.0;
    state.cameraShake = 0.032;

    state.orbit.targetTheta = baseYaw + Math.sin(b * Math.PI * 2) * 0.22;
    state.orbit.targetPhi = 1.40;
    state.orbit.targetRadius = THREE.MathUtils.lerp(1.55, 1.02, Math.sin(b * Math.PI * 0.7));
    state.orbit.targetFocusY = 1.24;

    if (Math.random() < 0.08) {
      triggerGlitchFlash(70);
      audio.playGlitchBurst(0.75);
    }
  } else if (t < 7.4) {
    const b = (t - 5.0) / 2.4;
    if (lastBeatIndex !== 3) {
      lastBeatIndex = 3;
      cinematicKicker.textContent = 'PHASE 03 // VESSEL REBORN';
      cinematicText.textContent = '黑丝女仆 · 成为错误化母体';
      audio.playManicLaugh();
      triggerGlitchFlash(160);
      vibrate([120, 40, 120]);
    }
    state.poseMode = 'possession_transform';
    state.wrapIntensity = THREE.MathUtils.lerp(1.0, 0.35, b);
    state.stockingProgress = 1.0;
    state.outfitProgress = 1.0;
    state.eyeVoidAmount = 1.0;
    state.laughAmount = THREE.MathUtils.lerp(0.55, 1.0, b);
    state.surge = THREE.MathUtils.lerp(1.0, 0.65, b);
    state.cameraShake = 0.012 * (1 - b);

    state.orbit.targetTheta = baseYaw + THREE.MathUtils.lerp(0.35, -0.18, b);
    state.orbit.targetPhi = THREE.MathUtils.lerp(1.62, 1.40, b);
    state.orbit.targetRadius = THREE.MathUtils.lerp(1.55, 2.48, b);
    state.orbit.targetFocusY = THREE.MathUtils.lerp(0.68, 0.92, b);
  } else if (t < dur) {
    const b = (t - 7.4) / (dur - 7.4);
    if (lastBeatIndex !== 4) {
      lastBeatIndex = 4;
      cinematicKicker.textContent = 'CORRUPTION COMPLETE // 100%';
      cinematicText.textContent = '「哈哈哈哈…现在，由我支配」';
      audio.playManicLaugh();
      triggerGlitchFlash(140);
    }
    state.poseMode = 'manic_laugh';
    state.wrapIntensity = 0.25;
    state.stockingProgress = 1.0;
    state.outfitProgress = 1.0;
    state.eyeVoidAmount = 1.0;
    state.laughAmount = 1.0;
    state.surge = 0.5 + Math.sin(b * Math.PI) * 0.45;
    state.cameraShake = 0.008;

    state.orbit.targetTheta = baseYaw + THREE.MathUtils.lerp(-0.18, 0.06, b);
    state.orbit.targetPhi = 1.42;
    state.orbit.targetRadius = 2.28;
    state.orbit.targetFocusY = 0.92;
  } else {
    lastBeatIndex = -1;
    finishPossessionToMatriarch();
  }
}

// =========================================================================
// HUD Synchronization
// =========================================================================
function syncHUD() {
  const pct = Math.round(state.corruption * 100);
  corruptionFill.style.width = `${pct}%`;
  corruptionPct.textContent = `${pct}%`;
  corruptionSlider.value = String(pct);
  sliderVal.textContent = `${pct}%`;

  if (state.phase === 'possessing') {
    stageBadge.classList.add('matriarch');
    stageLabel.textContent = '附身夺舍中 · 支配侵蚀';
  } else if (state.phase === 'matriarch') {
    stageBadge.classList.add('matriarch');
    stageLabel.textContent = '错误化母体 · 已完全控制';
  } else if (pct >= 55) {
    stageBadge.classList.remove('matriarch');
    stageLabel.textContent = '暗室侵蚀 · 意识崩溃边缘';
  } else if (pct >= 20) {
    stageBadge.classList.remove('matriarch');
    stageLabel.textContent = '黑液渗透 · 正在抵抗';
  } else {
    stageBadge.classList.remove('matriarch');
    stageLabel.textContent = '暗室初遇 · 未侵蚀';
  }
}

// =========================================================================
// Mobile Virtual Joystick + Desktop WASD / Arrow Keys
// =========================================================================
let joystickPointerId = null;
const JOY_MAX_DIST = 34;

function updateJoystickFromClient(clientX, clientY) {
  const rect = joystickBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > JOY_MAX_DIST) {
    dx = (dx / dist) * JOY_MAX_DIST;
    dy = (dy / dist) * JOY_MAX_DIST;
  }
  joystickKnob.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
  state.joyX = dx / JOY_MAX_DIST;
  state.joyY = -dy / JOY_MAX_DIST; // Push UP = +1 forward!
}

function resetJoystick() {
  joystickPointerId = null;
  state.joyX = 0;
  state.joyY = 0;
  joystickKnob.style.transform = 'translate3d(0, 0, 0)';
}

joystickBase.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  audio.init();
  joystickPointerId = e.pointerId;
  joystickBase.setPointerCapture(e.pointerId);
  updateJoystickFromClient(e.clientX, e.clientY);
});

joystickBase.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joystickPointerId) return;
  e.stopPropagation();
  updateJoystickFromClient(e.clientX, e.clientY);
});

joystickBase.addEventListener('pointerup', (e) => {
  if (e.pointerId !== joystickPointerId) return;
  e.stopPropagation();
  resetJoystick();
});
joystickBase.addEventListener('pointercancel', (e) => {
  if (e.pointerId !== joystickPointerId) return;
  resetJoystick();
});

// Desktop keyboard WASD / Arrow movement fallback
const keys = new Set();
window.addEventListener('keydown', (e) => keys.add(e.code));
window.addEventListener('keyup', (e) => keys.delete(e.code));

function updateBodyMovement(dt) {
  if (state.isPossessing) {
    state.moveSpeed = THREE.MathUtils.lerp(state.moveSpeed, 0, Math.min(1, dt * 8));
    return;
  }

  let ix = state.joyX;
  let iy = state.joyY;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iy += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iy -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;

  const mag = Math.hypot(ix, iy);
  if (mag > 0.08) {
    const clampedMag = Math.min(1, mag);
    const nx = ix / mag;
    const ny = iy / mag;

    let moveWorldX = 0;
    let moveWorldZ = 0;

    if (state.cameraMode === 'third') {
      // Move relative to 3rd-person camera facing!
      // Camera is at (+sin(theta), +cos(theta)) looking toward Pibby -> forward is (-sin(theta), -cos(theta))
      const camFwdX = -Math.sin(state.orbit.theta);
      const camFwdZ = -Math.cos(state.orbit.theta);
      const camRightX = Math.cos(state.orbit.theta);
      const camRightZ = -Math.sin(state.orbit.theta);

      moveWorldX = camFwdX * ny + camRightX * nx;
      moveWorldZ = camFwdZ * ny + camRightZ * nx;

      // Turn Pibby's body smoothly toward her walking direction!
      state.targetBodyYaw = Math.atan2(moveWorldX, moveWorldZ);
      state.bodyYaw = lerpAngle(state.bodyYaw, state.targetBodyYaw, Math.min(1, dt * 9.5));
    } else {
      // First-Person View: move relative to Pibby's current head/body facing!
      const lookYaw = state.bodyYaw + state.fp.yaw;
      const fwdX = Math.sin(lookYaw);
      const fwdZ = Math.cos(lookYaw);
      const rightX = -Math.cos(lookYaw);
      const rightZ = Math.sin(lookYaw);

      moveWorldX = fwdX * ny + rightX * nx;
      moveWorldZ = fwdZ * ny + rightZ * nx;

      // Gently align Pibby's body toward camera yaw when walking in 1st-person so legs walk straight beneath you!
      if (Math.abs(state.fp.yaw) > 0.02) {
        const turnStep = state.fp.yaw * Math.min(1, dt * 5.0);
        state.bodyYaw += turnStep;
        state.targetBodyYaw = state.bodyYaw;
        state.fp.yaw -= turnStep;
        state.fp.targetYaw -= turnStep;
      }
    }

    const walkSpeed = state.phase === 'matriarch' ? 1.55 : 1.18;
    state.posX = THREE.MathUtils.clamp(state.posX + moveWorldX * walkSpeed * clampedMag * dt, -ROOM_BOUND, ROOM_BOUND);
    state.posZ = THREE.MathUtils.clamp(state.posZ + moveWorldZ * walkSpeed * clampedMag * dt, -ROOM_BOUND, ROOM_BOUND);
    state.moveSpeed = THREE.MathUtils.lerp(state.moveSpeed, clampedMag, Math.min(1, dt * 10));
  } else {
    state.moveSpeed = THREE.MathUtils.lerp(state.moveSpeed, 0, Math.min(1, dt * 8));
  }
}

// =========================================================================
// Touch / Pointer Controls (Canvas Orbit, Pinch-Zoom, 1st-Person Look & Tap-to-Corrupt)
// =========================================================================
const pointers = new Map();
let lastPinchDist = 0;
let dragMoved = 0;
let downTime = 0;

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function handleTapOnPibby(clientX, clientY) {
  if (!pibbyRig || state.isPossessing) return;
  audio.init();
  ndc.x = (clientX / window.innerWidth) * 2 - 1;
  ndc.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(pibbyRig.hitTestMeshes, false);

  if (hits.length > 0) {
    pibbyRig.triggerFlinch();
    state.surge = Math.min(1.0, state.surge + 0.45);
    triggerGlitchFlash(85);
    audio.playGlitchBurst(0.65);
    vibrate(35);

    if (state.phase === 'corrupting') {
      state.targetCorruption = Math.min(1.0, state.targetCorruption + 0.14);
      if (state.targetCorruption >= 0.98) {
        startPossessionSequence();
      }
    } else if (state.phase === 'matriarch') {
      audio.playManicLaugh();
    }
  }
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerId === joystickPointerId) return;
  audio.init();
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  dragMoved = 0;
  downTime = performance.now();

  if (pointers.size === 2) {
    const pts = Array.from(pointers.values());
    lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  const prev = pointers.get(e.pointerId);
  const dx = e.clientX - prev.x;
  const dy = e.clientY - prev.y;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  dragMoved += Math.hypot(dx, dy);

  if (state.isPossessing) return;

  if (pointers.size === 1) {
    if (state.cameraMode === 'third') {
      state.orbit.targetTheta -= dx * 0.0075;
      state.orbit.targetPhi = THREE.MathUtils.clamp(state.orbit.targetPhi - dy * 0.006, 0.55, 1.98);
    } else {
      // First-Person: swipe left/right to turn body/head, swipe up/down to look down at own black-silk body!
      state.fp.targetYaw -= dx * 0.0058;
      // If user turns far left/right in 1st-person, smoothly rotate Pibby's whole body too so you can turn 360°!
      if (Math.abs(state.fp.targetYaw) > 0.85) {
        const overflow = state.fp.targetYaw - Math.sign(state.fp.targetYaw) * 0.85;
        state.bodyYaw += overflow;
        state.targetBodyYaw = state.bodyYaw;
        state.fp.targetYaw -= overflow;
        state.fp.yaw -= overflow;
      }
      state.fp.targetPitch = THREE.MathUtils.clamp(state.fp.targetPitch - dy * 0.0058, -1.36, 0.58);
      state.fp.lookingDown = state.fp.targetPitch < -0.4;
    }
  } else if (pointers.size === 2 && state.cameraMode === 'third') {
    const pts = Array.from(pointers.values());
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    const delta = dist - lastPinchDist;
    lastPinchDist = dist;
    state.orbit.targetRadius = THREE.MathUtils.clamp(state.orbit.targetRadius - delta * 0.008, 0.95, 3.35);
  }
});

const endPointer = (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  if (pointers.size === 0 && dragMoved < 14 && performance.now() - downTime < 320) {
    handleTapOnPibby(e.clientX, e.clientY);
  }
};
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

canvas.addEventListener(
  'wheel',
  (e) => {
    if (state.cameraMode !== 'third' || state.isPossessing) return;
    state.orbit.targetRadius = THREE.MathUtils.clamp(state.orbit.targetRadius + e.deltaY * 0.002, 0.95, 3.35);
  },
  { passive: true }
);

// =========================================================================
// UI Button & Body-Pose Slider Bindings
// =========================================================================
btnCameraMode.addEventListener('click', () => {
  audio.init();
  if (state.isPossessing) return;
  setCameraMode(state.cameraMode === 'third' ? 'first' : 'third');
});

btnFpLookToggle.addEventListener('click', () => {
  audio.init();
  state.fp.lookingDown = !state.fp.lookingDown;
  state.fp.targetYaw = 0;
  state.fp.targetPitch = state.fp.lookingDown ? -1.04 : -0.04;
});

btnAudio.addEventListener('click', () => {
  audio.init();
  audio.setEnabled(!audio.enabled);
  btnAudio.textContent = audio.enabled ? '🔊' : '🔇';
});

btnDrawer.addEventListener('click', () => {
  audio.init();
  sideDrawer.classList.toggle('hidden');
});

btnCloseDrawer.addEventListener('click', () => {
  sideDrawer.classList.add('hidden');
});

// Body Posture Fine-Control Sliders
poseTorsoLean.addEventListener('input', () => {
  state.manualPose.torsoLean = (Number(poseTorsoLean.value) / 60) * 0.55;
});
poseHeadPitch.addEventListener('input', () => {
  state.manualPose.headPitch = (Number(poseHeadPitch.value) / 60) * 0.6;
});
poseHeadTilt.addEventListener('input', () => {
  state.manualPose.headTilt = (Number(poseHeadTilt.value) / 60) * 0.65;
});
poseArmLift.addEventListener('input', () => {
  state.manualPose.armLift = Number(poseArmLift.value) / 100;
});
poseFloatH.addEventListener('input', () => {
  state.manualPose.floatHeight = Number(poseFloatH.value) / 100;
});
btnResetBody.addEventListener('click', () => {
  audio.init();
  resetBodyAndPose();
});

// Press-and-hold "注入黑色错误液" button
const startInject = (e) => {
  e.preventDefault();
  audio.init();
  if (state.phase !== 'corrupting') return;
  state.isInjecting = true;
  btnInject.classList.add('holding');
  audio.playGlitchBurst(0.5);
  vibrate(25);
};
const stopInject = () => {
  state.isInjecting = false;
  btnInject.classList.remove('holding');
};
btnInject.addEventListener('pointerdown', startInject);
window.addEventListener('pointerup', stopInject);
window.addEventListener('pointercancel', stopInject);

btnFastPossess.addEventListener('click', () => startPossessionSequence());
btnInstantPossess.addEventListener('click', () => {
  sideDrawer.classList.add('hidden');
  startPossessionSequence();
});
btnInstantMatriarch.addEventListener('click', () => {
  sideDrawer.classList.add('hidden');
  jumpInstantMatriarch();
});
btnResetClean.addEventListener('click', () => {
  sideDrawer.classList.add('hidden');
  resetToClean();
});

corruptionSlider.addEventListener('input', () => {
  audio.init();
  const val = Number(corruptionSlider.value) / 100;
  state.isPossessing = false;
  cinematicBanner.classList.add('hidden');
  joystickWrap.classList.remove('hidden');
  state.corruption = val;
  state.targetCorruption = val;

  if (val >= 0.99) {
    finishPossessionToMatriarch();
  } else {
    state.phase = 'corrupting';
    phaseMatriarchUI.classList.add('hidden');
    phaseCorruptUI.classList.remove('hidden');
    syncHUD();
  }
});

presetButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.init();
    const p = btn.dataset.preset;
    sideDrawer.classList.add('hidden');
    if (p === 'fp_body') {
      setCameraMode('first');
      state.fp.targetYaw = 0;
      state.fp.targetPitch = -1.02;
    } else {
      setCameraMode('third');
      if (p === 'full') {
        state.orbit.targetTheta = state.bodyYaw + 0.08;
        state.orbit.targetPhi = 1.44;
        state.orbit.targetRadius = 2.42;
        state.orbit.targetFocusY = 0.86;
      } else if (p === 'face') {
        state.orbit.targetTheta = state.bodyYaw + 0.04;
        state.orbit.targetPhi = 1.42;
        state.orbit.targetRadius = 1.05;
        state.orbit.targetFocusY = 1.24;
      } else if (p === 'legs') {
        state.orbit.targetTheta = state.bodyYaw + 0.22;
        state.orbit.targetPhi = 1.62;
        state.orbit.targetRadius = 1.32;
        state.orbit.targetFocusY = 0.44;
      }
    }
  });
});

cmdButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.init();
    const cmd = btn.dataset.cmd;
    if (cmd === 'replay_possession') {
      startPossessionSequence();
      return;
    }
    state.matriarchCommand = cmd;
    state.poseMode = cmd;
    cmdButtons.forEach((b) => b.classList.toggle('active', b === btn));
    state.surge = cmd === 'liquid_surge' ? 1.0 : 0.45;
    triggerGlitchFlash(95);
    vibrate(cmd === 'liquid_surge' ? [45, 30, 80] : 30);

    if (cmd === 'manic_laugh') {
      audio.playManicLaugh();
      if (state.cameraMode === 'third') {
        state.orbit.targetTheta = state.bodyYaw + 0.04;
        state.orbit.targetRadius = 1.72;
        state.orbit.targetFocusY = 1.12;
      }
    } else if (cmd === 'dominant_gaze') {
      audio.playDominanceDrop();
      if (state.cameraMode === 'third') {
        state.orbit.targetTheta = state.bodyYaw + 0.02;
        state.orbit.targetRadius = 1.28;
        state.orbit.targetFocusY = 1.18;
      }
    } else if (cmd === 'maid_curtsy') {
      audio.playGlitchBurst(0.5);
      if (state.cameraMode === 'third') {
        state.orbit.targetTheta = state.bodyYaw + 0.24;
        state.orbit.targetPhi = 1.50;
        state.orbit.targetRadius = 2.08;
        state.orbit.targetFocusY = 0.72;
      } else {
        state.fp.targetPitch = -1.08;
      }
    } else if (cmd === 'liquid_surge') {
      audio.playDominanceDrop();
      audio.playGlitchBurst(0.95);
      if (state.cameraMode === 'third') {
        state.orbit.targetRadius = 2.65;
        state.orbit.targetFocusY = 0.94;
      }
    } else {
      audio.playGlitchBurst(0.35);
      if (state.cameraMode === 'third') {
        state.orbit.targetRadius = 2.35;
        state.orbit.targetFocusY = 0.88;
      }
    }
  });
});

// =========================================================================
// Window Resize
// =========================================================================
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// =========================================================================
// Main Animation Loop
// =========================================================================
const clock = new THREE.Clock();
const fpEyeVec = new THREE.Vector3();
const lookTarget = new THREE.Vector3();
let hudThrottle = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;

  // 1. Dark Screen Breathing Phase
  const breathRate = state.isPossessing ? 2.8 : state.phase === 'matriarch' ? 1.15 : 1.55;
  state.breath = 0.5 + 0.5 * Math.sin(time * breathRate);

  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--breath', state.breath.toFixed(3));
  rootStyle.setProperty('--corruption', state.corruption.toFixed(3));
  rootStyle.setProperty('--surge', state.surge.toFixed(3));

  // 2. Update Player-Controlled Body Movement across the Dark Room!
  updateBodyMovement(dt);

  // 3. Game Phase Logic
  if (state.phase === 'possessing') {
    updatePossessionCinematic(dt);
  } else if (state.phase === 'corrupting') {
    if (state.isInjecting) {
      state.targetCorruption = Math.min(1.0, state.targetCorruption + dt * 0.24);
      state.surge = Math.min(0.85, state.surge + dt * 2.2);
      state.poseMode = 'resisting';
      if (Math.random() < 0.12) {
        audio.playGlitchBurst(0.45);
        triggerGlitchFlash(55);
      }
      if (state.targetCorruption >= 0.995) {
        startPossessionSequence();
      }
    } else {
      state.poseMode = state.corruption > 0.55 ? 'resisting' : 'scared_idle';
      state.surge = Math.max(0, state.surge - dt * 1.4);
    }

    state.corruption = THREE.MathUtils.lerp(state.corruption, state.targetCorruption, Math.min(1, dt * 6));
    state.stockingProgress = THREE.MathUtils.smoothstep(state.corruption, 0.45, 0.95) * 0.72;
    state.outfitProgress = THREE.MathUtils.smoothstep(state.corruption, 0.72, 0.98) * 0.55;
    state.eyeVoidAmount = THREE.MathUtils.smoothstep(state.corruption, 0.65, 0.98) * 0.5;
    state.laughAmount = 0;
    state.wrapIntensity = state.corruption * 0.35 + (state.isInjecting ? 0.25 : 0);
    state.cameraShake = state.isInjecting ? 0.008 : 0;
  } else {
    state.poseMode = state.matriarchCommand;
    state.stockingProgress = 1.0;
    state.outfitProgress = 1.0;
    state.eyeVoidAmount = 1.0;
    state.laughAmount = 1.0;
    state.wrapIntensity = state.matriarchCommand === 'liquid_surge' ? 0.55 : 0.22;
    const baseSurge = state.matriarchCommand === 'liquid_surge' ? 0.82 : 0.08;
    state.surge = THREE.MathUtils.lerp(state.surge, baseSurge, Math.min(1, dt * 2.4));
    state.cameraShake = state.matriarchCommand === 'liquid_surge' ? 0.01 : 0;
  }

  // 4. Update Rig, Room, Black Glitch Liquid & Audio
  if (pibbyRig) {
    const res = pibbyRig.update(time, dt, state);
    state.pibbyOffsetY = res.rootY;
    if (res.stepped) {
      audio.playFootstep(state.corruption);
    }
  }
  darkRoom.update(time, dt, state);
  glitchLiquid.update(time, state);
  audio.update(time, state);

  // 5. Update Camera (3rd-Person Tracking Orbit OR 1st-Person Looking Down at Moving Body!)
  const camLerp = Math.min(1, dt * 6.5);
  const shakeX = state.cameraShake > 0 ? (Math.random() - 0.5) * state.cameraShake : 0;
  const shakeY = state.cameraShake > 0 ? (Math.random() - 0.5) * state.cameraShake : 0;

  if (state.cameraMode === 'third' || state.isPossessing) {
    const o = state.orbit;
    o.theta = THREE.MathUtils.lerp(o.theta, o.targetTheta, camLerp);
    o.phi = THREE.MathUtils.lerp(o.phi, o.targetPhi, camLerp);
    o.radius = THREE.MathUtils.lerp(o.radius, o.targetRadius, camLerp);
    o.focusY = THREE.MathUtils.lerp(o.focusY, o.targetFocusY, camLerp);
    o.followX = THREE.MathUtils.lerp(o.followX, state.posX, Math.min(1, dt * 7.5));
    o.followZ = THREE.MathUtils.lerp(o.followZ, state.posZ, Math.min(1, dt * 7.5));

    const breathZoom = (state.breath - 0.5) * 0.045;
    const r = o.radius + breathZoom;
    const cx = o.followX + Math.sin(o.phi) * Math.sin(o.theta) * r;
    const cy = Math.cos(o.phi) * r + o.focusY;
    const cz = o.followZ + Math.sin(o.phi) * Math.cos(o.theta) * r;

    camera.position.set(
      THREE.MathUtils.clamp(cx, -3.5, 3.5) + shakeX,
      THREE.MathUtils.clamp(cy, 0.22, 3.7) + shakeY,
      THREE.MathUtils.clamp(cz, -3.5, 3.5)
    );
    lookTarget.set(o.followX, o.focusY + state.pibbyOffsetY * 0.5, o.followZ);
    camera.lookAt(lookTarget);
  } else {
    // FIRST-PERSON BODY VIEW: rotates & moves seamlessly with Pibby's body!
    const fp = state.fp;
    fp.yaw = THREE.MathUtils.lerp(fp.yaw, fp.targetYaw, camLerp * 1.4);
    fp.pitch = THREE.MathUtils.lerp(fp.pitch, fp.targetPitch, camLerp * 1.4);

    if (pibbyRig) {
      pibbyRig.getFirstPersonEyePosition(fpEyeVec);
    } else {
      fpEyeVec.set(state.posX, 1.24, state.posZ + 0.26);
    }

    const totalYaw = state.bodyYaw + fp.yaw;
    const fpBreathY = (state.breath - 0.5) * 0.014;
    // Slightly nudge forward along body facing so looking straight down frames chest, apron & walking black-silk legs!
    const fwdX = Math.sin(state.bodyYaw) * 0.04;
    const fwdZ = Math.cos(state.bodyYaw) * 0.04;
    camera.position.set(fpEyeVec.x + fwdX + shakeX, fpEyeVec.y + fpBreathY + shakeY, fpEyeVec.z + fwdZ);

    const cp = Math.cos(fp.pitch);
    const dirX = Math.sin(totalYaw) * cp;
    const dirY = Math.sin(fp.pitch);
    const dirZ = Math.cos(totalYaw) * cp;

    lookTarget.set(
      camera.position.x + dirX,
      camera.position.y + dirY,
      camera.position.z + dirZ
    );
    camera.lookAt(lookTarget);
  }

  hudThrottle += dt;
  if (hudThrottle > 0.065) {
    hudThrottle = 0;
    syncHUD();
  }

  renderer.render(scene, camera);
}

// =========================================================================
// Boot Sequence
// =========================================================================
async function boot() {
  try {
    loadingBar.style.width = '38%';
    loadingStatus.textContent = '正在加载 /storage/emulated/0/pibby 骨骼模型...';

    pibbyRig = await loadPibbyRig(scene, glitchLiquid.tendrilMat);

    loadingBar.style.width = '88%';
    loadingStatus.textContent = '正在装配黑丝女仆装与错误化黑液...';

    syncHUD();
    animate();

    loadingBar.style.width = '100%';
    setTimeout(() => {
      loadingScreen.classList.add('done');
    }, 320);
  } catch (err) {
    console.error('Failed to load Pibby rig:', err);
    loadingStatus.textContent = `模型载入失败: ${err?.message || err}`;
  }
}

boot();
