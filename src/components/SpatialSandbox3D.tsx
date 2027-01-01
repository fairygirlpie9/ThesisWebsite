import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { FloorZone, FloorplanTypology, SensorNode } from '../data/siteData';
import { buildVenueProps, getVenueObstacles, type ObstacleBox } from '../utils/venueProps3D';
import { buildFlowField, sampleFlowField, type FlowField } from '../utils/flowField';

const PLAN_W = 900;
const PLAN_H = 460;
const WALL_X = 450;
const WALL_TOP = 40;
const WALL_BOTTOM = 420;
const LEFT_WALL = 40;
const RIGHT_WALL = 860;
const CENTER_Y = 230;

const SCALE = 0.02;
const INNER_W = (RIGHT_WALL - LEFT_WALL) * SCALE; // 16.4
const INNER_D = (WALL_BOTTOM - WALL_TOP) * SCALE; // 7.6
const SLAB_W = 17.6;
const SLAB_D = 8.8;
const SLAB_H = 0.42;
const WALL_H = 0.92;
const WALL_T = 0.18;
const MAX_AGENTS = 160;

// Liquid pressure grid resolution (subdivided smooth surface)
const FLUID_SEGS_X = 88;
const FLUID_SEGS_Z = 44;
const FLUID_W = INNER_W - WALL_T;
const FLUID_D = INNER_D - WALL_T;

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _color = new THREE.Color();
const _colFree = new THREE.Color('#002FA7');
const _colMid = new THREE.Color('#FF88AC');
const _colHot = new THREE.Color('#FF4500');
const _colPinJam = new THREE.Color('#FF4500');
const _colLegJam = new THREE.Color('#C93A00');
const _colLegBase = new THREE.Color('#232321');
const _colKeyCool = new THREE.Color('#DCE6F8');
const _colKeyWarm = new THREE.Color('#FFF4D2');
const _colLightBeamCalm = new THREE.Color('#FFF5BE');
const _colLightBeamWarm = new THREE.Color('#FDE047');
const _colPadIdle = new THREE.Color('#CBE4D9');
const _colPadActive = new THREE.Color('#10B981');
const _colPadPeak = new THREE.Color('#0F6B46');
const _colBgDim = new THREE.Color('#EAEAE5');
const _colBgLit = new THREE.Color('#FAF9F2');
const _colSoundBase = new THREE.Color('#002FA7');
const _colSoundLoud = new THREE.Color('#0052FF');
const _skinPalette = [
  new THREE.Color('#F2D3C1'), // Fair warm
  new THREE.Color('#E8C1A8'), // Light peach
  new THREE.Color('#D9A886'), // Light-medium golden
  new THREE.Color('#C68F68'), // Medium olive-warm
  new THREE.Color('#AD7550'), // Warm bronze
  new THREE.Color('#8E5A3B'), // Rich chestnut
  new THREE.Color('#6F4229'), // Deep mahogany
  new THREE.Color('#52301F'), // Deep espresso
];
const _hairPalette = [
  new THREE.Color('#1B1715'), // Espresso black
  new THREE.Color('#2E2119'), // Deep brown
  new THREE.Color('#553726'), // Chestnut
  new THREE.Color('#7B3E26'), // Auburn
  new THREE.Color('#9C7248'), // Warm light brown
  new THREE.Color('#C8A972'), // Soft blonde
  new THREE.Color('#8B8B86'), // Silver grey
  new THREE.Color('#251E24'), // Dark plum-ink
];
const _walkerPalette = [
  new THREE.Color('#1A1A18'), // Matte charcoal
  new THREE.Color('#2F3640'), // Architectural slate
  new THREE.Color('#1A3263'), // Deep Klein ink
  new THREE.Color('#4B4A45'), // Warm stone
];

// Low-poly walker proportions (hip-local units, base foot flush at deck)
const LEG_LEN = 0.25;
const HIP_Y = 0.25;
const TORSO_H = 0.24;
const ARM_LEN = 0.2;

// Pre-allocated matrix/transform helpers for articulated instancing
const _rootMat = new THREE.Matrix4();
const _upperMat = new THREE.Matrix4();
const _upperWorldMat = new THREE.Matrix4();
const _partLocalMat = new THREE.Matrix4();
const _partWorldMat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scl = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

const _pointerNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
_raycaster.layers.set(1);

const DEFAULT_CAM_POS = new THREE.Vector3(14.8, 20.4, 14.8);
const COMPACT_CAM_POS = new THREE.Vector3(11.0, 15.2, 11.0);
const DEFAULT_TARGET = new THREE.Vector3(0, -0.05, 0);

interface Agent {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  heading: number;
  walkPhase: number;
  coatTone: number;
  skinTone: number;
  hairTone: number;
  isWoman: boolean;
  hairStyle: 'short' | 'bob' | 'bun' | 'none';
  stage: 'toDoor' | 'toAttraction' | 'toExit';
  targetOffset: number;
  wantsAttraction: boolean;
  stalled: number;
  scaleY: number;
  avoidSide: 1 | -1;
  anchorX: number;
  anchorY: number;
  progressTimer: number;
  stuckTime: number;
  unstuckBoost: number;
}

function wrapAngleDiff(current: number, target: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function toWorldX(px: number): number {
  return (px - PLAN_W / 2) * SCALE;
}

function toWorldZ(py: number): number {
  return (py - PLAN_H / 2) * SCALE;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function blendLiquidColor(t: number, out: THREE.Color): THREE.Color {
  const c = clamp01(t);
  if (c < 0.5) {
    out.copy(_colFree).lerp(_colMid, c / 0.5);
  } else {
    out.copy(_colMid).lerp(_colHot, (c - 0.5) / 0.5);
  }
  return out;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.1,
      size / 2,
      size / 2,
      size * 0.49
    );
    grad.addColorStop(0, 'rgba(17, 17, 17, 0.24)');
    grad.addColorStop(0.55, 'rgba(17, 17, 17, 0.11)');
    grad.addColorStop(0.84, 'rgba(17, 17, 17, 0.03)');
    grad.addColorStop(1, 'rgba(17, 17, 17, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDeckTexture(
  typology: FloorplanTypology,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 1800;
  const h = 920;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const sx = w / PLAN_W;
    const sy = h / PLAN_H;

    // Warm matte architectural paper/plaster deck
    ctx.fillStyle = '#FBFBF8';
    ctx.fillRect(0, 0, w, h);

    // Subtle CAD drafting grid inside building footprint
    ctx.strokeStyle = 'rgba(17, 17, 17, 0.055)';
    ctx.lineWidth = 1;
    const step = 30;
    for (let x = LEFT_WALL; x <= RIGHT_WALL; x += step) {
      ctx.beginPath();
      ctx.moveTo(x * sx, WALL_TOP * sy);
      ctx.lineTo(x * sx, WALL_BOTTOM * sy);
      ctx.stroke();
    }
    for (let y = WALL_TOP; y <= WALL_BOTTOM; y += step) {
      ctx.beginPath();
      ctx.moveTo(LEFT_WALL * sx, y * sy);
      ctx.lineTo(RIGHT_WALL * sx, y * sy);
      ctx.stroke();
    }

    // Major datum ticks
    ctx.strokeStyle = 'rgba(17, 17, 17, 0.1)';
    ctx.lineWidth = 1.25;
    for (let x = LEFT_WALL; x <= RIGHT_WALL; x += step * 4) {
      ctx.beginPath();
      ctx.moveTo(x * sx, WALL_TOP * sy);
      ctx.lineTo(x * sx, WALL_BOTTOM * sy);
      ctx.stroke();
    }

    // Dashed preferred circulation guide arc on floor
    ctx.save();
    ctx.strokeStyle = 'rgba(17, 17, 17, 0.16)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 12]);
    ctx.beginPath();
    ctx.moveTo((typology.entrancePoint.x + 16) * sx, (typology.entrancePoint.y - 24) * sy);
    ctx.quadraticCurveTo(
      (WALL_X - 180) * sx,
      (CENTER_Y - 10) * sy,
      (WALL_X - 14) * sx,
      CENTER_Y * sy
    );
    ctx.quadraticCurveTo(
      (WALL_X + 160) * sx,
      (CENTER_Y - 108) * sy,
      (typology.secondaryAttraction.x - 18) * sx,
      (typology.secondaryAttraction.y + 18) * sy
    );
    ctx.stroke();
    ctx.restore();

    // Subtle hatched privacy sanctuary footprint
    const priv = typology.privacyZone;
    ctx.save();
    ctx.beginPath();
    ctx.rect(priv.x * sx, priv.y * sy, priv.w * sx, priv.h * sy);
    ctx.clip();
    ctx.strokeStyle = 'rgba(0, 47, 167, 0.14)';
    ctx.lineWidth = 2;
    for (let d = -200; d < 600; d += 18) {
      ctx.beginPath();
      ctx.moveTo((priv.x + d) * sx, priv.y * sy);
      ctx.lineTo((priv.x + d - priv.h) * sx, (priv.y + priv.h) * sy);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(0, 47, 167, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(priv.x * sx, priv.y * sy, priv.w * sx, priv.h * sy);
    ctx.setLineDash([]);

    // Crisp typography directly on the deck
    ctx.textBaseline = 'top';
    ctx.font = '500 22px "IBM Plex Mono", ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = '#555550';
    ctx.fillText(
      `${typology.zones[0].code} · ${typology.zones[0].label}`,
      60 * sx,
      58 * sy
    );
    ctx.fillText(
      `${typology.zones[2].code} · ${typology.zones[2].label}`,
      472 * sx,
      58 * sy
    );

    ctx.font = '500 18px "IBM Plex Mono", ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = '#002FA7';
    ctx.fillText(priv.label, (priv.x + 10) * sx, (priv.y + 12) * sy);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#111111';
    ctx.font = '500 19px "IBM Plex Mono", ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(
      typology.secondaryAttraction.label,
      typology.secondaryAttraction.x * sx,
      (typology.secondaryAttraction.y - 42) * sy
    );

    // Entrance & Exit labels along south apron
    ctx.font = '500 18px "IBM Plex Mono", ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = '#111111';
    ctx.fillText(`${typology.entranceLabel} ↑`, typology.entrancePoint.x * sx, 430 * sy);
    ctx.fillText(`${typology.exitLabel} ↓`, typology.exitPoint.x * sx, 430 * sy);

    // Subtle North mark in top-right outer apron
    ctx.textAlign = 'right';
    ctx.font = '400 15px "IBM Plex Mono", ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = '#78786E';
    ctx.fillText('N ↑', 854 * sx, 16 * sy);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createArchitecturalWallSegment(
  width: number,
  height: number,
  depth: number,
  bodyMat: THREE.Material,
  capMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), bodyMat);
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const capH = 0.045;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(width + 0.015, capH, depth + 0.015), capMat);
  cap.position.y = height + capH / 2;
  cap.castShadow = true;
  g.add(cap);

  return g;
}

function createRoundedRectShape(w: number, d: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hd = d / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hd);
  s.lineTo(hw - r, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + r);
  s.lineTo(hw, hd - r);
  s.quadraticCurveTo(hw, hd, hw - r, hd);
  s.lineTo(-hw + r, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - r);
  s.lineTo(-hw, -hd + r);
  s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  return s;
}

export interface SpatialSandbox3DProps {
  typology: FloorplanTypology;
  soundLevel: number; // 30 to 90 dB
  lightLevel: number; // 10 to 100 %
  hapticLevel: number; // 0 to 100 %
  showSound: boolean;
  showLight: boolean;
  showHaptics: boolean;
  showSensing: boolean;
  isPlaying: boolean;
  selectedZoneId: string | null;
  selectedSensorId: string | null;
  onSelectZone: (zone: FloorZone) => void;
  onSelectSensor: (sensor: SensorNode) => void;
  compact?: boolean;
}

export function SpatialSandbox3D({
  typology,
  soundLevel,
  lightLevel,
  hapticLevel,
  showSound,
  showLight,
  showHaptics,
  showSensing,
  isPlaying,
  selectedZoneId,
  selectedSensorId,
  onSelectZone,
  onSelectSensor,
  compact = false,
}: SpatialSandbox3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({
    typology,
    soundLevel,
    lightLevel,
    hapticLevel,
    showSound,
    showLight,
    showHaptics,
    showSensing,
    isPlaying,
    selectedZoneId,
    selectedSensorId,
    onSelectZone,
    onSelectSensor,
  });

  useEffect(() => {
    propsRef.current = {
      typology,
      soundLevel,
      lightLevel,
      hapticLevel,
      showSound,
      showLight,
      showHaptics,
      showSensing,
      isPlaying,
      selectedZoneId,
      selectedSensorId,
      onSelectZone,
      onSelectSensor,
    };
  }, [
    typology,
    soundLevel,
    lightLevel,
    hapticLevel,
    showSound,
    showLight,
    showHaptics,
    showSensing,
    isPlaying,
    selectedZoneId,
    selectedSensorId,
    onSelectZone,
    onSelectSensor,
  ]);

  // Ref for rebuilding typology-specific scene elements inside the persistent WebGL context
  const rebuildTypologyRef = useRef<((next: FloorplanTypology) => void) | null>(null);
  const prevTypologyIdRef = useRef<string>(typology.id);

  useEffect(() => {
    if (prevTypologyIdRef.current !== typology.id && rebuildTypologyRef.current) {
      prevTypologyIdRef.current = typology.id;
      rebuildTypologyRef.current(typology);
    }
  }, [typology]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    // Detect software WebGL strictly for rendering cost & frame pacing
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(320, mount.clientWidth);
    const height = Math.max(260, mount.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F7F7F5');
    scene.fog = new THREE.Fog('#F7F7F5', 40, 82);

    // Zero-dependency procedural studio environment map
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const initialCamPos = compact ? COMPACT_CAM_POS : DEFAULT_CAM_POS;
    const camera = new THREE.PerspectiveCamera(26, width / height, 0.5, 140);
    camera.position.copy(initialCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(DEFAULT_TARGET);
    controls.enableZoom = !compact; // smooth scroll/pinch zoom in full sandbox; keep homepage scroll natural
    controls.zoomSpeed = 0.85;
    controls.minDistance = 8.5;
    controls.maxDistance = 36;
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minPolarAngle = Math.PI / 8;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.update();

    // Warm/cool architectural gallery lighting rig
    const hemi = new THREE.HemisphereLight('#F2F6FF', '#CFCFC7', 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF6EA', 1.75);
    keyLight.position.set(10, 17, 11);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -13;
    keyLight.shadow.camera.right = 13;
    keyLight.shadow.camera.top = 11;
    keyLight.shadow.camera.bottom = -11;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 42;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#DDE8FF', 0.65);
    rimLight.position.set(-12, 8, -10);
    scene.add(rimLight);

    // Track disposable textures/geometries/materials
    const baseDisposables: Array<{ dispose: () => void }> = [envTex];
    let typologyDisposables: Array<{ dispose: () => void }> = [];

    // Ground contact shadow plane directly beneath the slab
    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });
    const shadowGeo = new THREE.PlaneGeometry(SLAB_W * 1.38, SLAB_D * 1.55);
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -SLAB_H - 0.02;
    scene.add(shadowPlane);
    baseDisposables.push(shadowTex, shadowMat, shadowGeo);

    // Architectural gallery plinth (bevelled ExtrudeGeometry)
    const plinthShape = createRoundedRectShape(SLAB_W, SLAB_D, 0.22);
    const plinthGeo = new THREE.ExtrudeGeometry(plinthShape, {
      depth: SLAB_H - 0.06,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 3,
      curveSegments: 8,
    });
    plinthGeo.rotateX(Math.PI / 2);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: '#EAEAE4',
      roughness: 0.88,
      metalness: 0.02,
    });
    const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    plinthMesh.position.y = -0.03;
    plinthMesh.receiveShadow = true;
    plinthMesh.castShadow = true;
    scene.add(plinthMesh);
    baseDisposables.push(plinthGeo, plinthMat);

    // Subtle dark anodized bezel lip around the top of the plinth
    const lipGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(SLAB_W + 0.03, 0.02, SLAB_D + 0.03));
    const lipMat = new THREE.LineBasicMaterial({ color: '#1A1A18', transparent: true, opacity: 0.22 });
    const lipLine = new THREE.LineSegments(lipGeo, lipMat);
    lipLine.position.y = -0.01;
    scene.add(lipLine);
    baseDisposables.push(lipGeo, lipMat);

    // CAD Floor Deck sitting cleanly atop plinth
    const deckGeo = new THREE.PlaneGeometry(PLAN_W * SCALE, PLAN_H * SCALE);
    const deckMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.9,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    deckMesh.rotation.x = -Math.PI / 2;
    deckMesh.position.y = 0.006;
    deckMesh.receiveShadow = true;
    scene.add(deckMesh);
    baseDisposables.push(deckGeo, deckMat);

    // Shared architectural wall materials (strong roughness contrast between plaster face & dark cap)
    const wallBodyMat = new THREE.MeshStandardMaterial({
      color: '#F3F3EE',
      roughness: 0.86,
      metalness: 0.02,
    });
    const wallCapMat = new THREE.MeshStandardMaterial({
      color: '#18181A',
      roughness: 0.36,
      metalness: 0.25,
    });
    baseDisposables.push(wallBodyMat, wallCapMat);

    // Dynamic central dividing wall (North & South wings scaled live by bottleneckWidth)
    const northWallBodyGeo = new THREE.BoxGeometry(WALL_T, WALL_H, 1);
    const northWallCapGeo = new THREE.BoxGeometry(WALL_T + 0.018, 0.048, 1);
    const northWallBody = new THREE.Mesh(northWallBodyGeo, wallBodyMat);
    const northWallCap = new THREE.Mesh(northWallCapGeo, wallCapMat);
    northWallBody.castShadow = true;
    northWallBody.receiveShadow = true;
    northWallCap.castShadow = true;
    scene.add(northWallBody, northWallCap);

    const southWallBody = new THREE.Mesh(northWallBodyGeo, wallBodyMat);
    const southWallCap = new THREE.Mesh(northWallCapGeo, wallCapMat);
    southWallBody.castShadow = true;
    southWallBody.receiveShadow = true;
    southWallCap.castShadow = true;
    scene.add(southWallBody, southWallCap);
    baseDisposables.push(northWallBodyGeo, northWallCapGeo);

    // Klein Blue inlaid threshold bar marking the adjustable doorway opening
    const thresholdGeo = new THREE.BoxGeometry(0.11, 0.018, 1);
    const thresholdMat = new THREE.MeshStandardMaterial({
      color: '#002FA7',
      roughness: 0.35,
      metalness: 0.2,
    });
    const thresholdBar = new THREE.Mesh(thresholdGeo, thresholdMat);
    thresholdBar.position.set(toWorldX(WALL_X), 0.016, toWorldZ(CENTER_Y));
    scene.add(thresholdBar);
    baseDisposables.push(thresholdGeo, thresholdMat);

    // Dynamic Typology Group (outer walls with doorways, attraction plinth, privacy zone, sensors, click proxies)
    const typologyGroup = new THREE.Group();
    scene.add(typologyGroup);

    let privacyBlockMesh: THREE.Mesh | null = null;
    let privacyEdgesMesh: THREE.LineSegments | null = null;
    const sensorGroups: Array<{ group: THREE.Group; sensor: SensorNode; beacon: THREE.Mesh }> = [];
    const zoneFrames = new Map<string, THREE.LineSegments>();
    const clickableMeshes: Array<{ mesh: THREE.Object3D; zone?: FloorZone; sensor?: SensorNode }> = [];
    let currentDeckTex: THREE.CanvasTexture | null = null;

    // -----------------------------------------------------------------------
    // Rising Translucent Liquid Pressure Surface
    // -----------------------------------------------------------------------
    const fluidGeo = new THREE.PlaneGeometry(FLUID_W, FLUID_D, FLUID_SEGS_X, FLUID_SEGS_Z);
    fluidGeo.rotateX(-Math.PI / 2);
    const fluidPos = fluidGeo.attributes.position as THREE.BufferAttribute;
    const fluidCount = fluidPos.count;
    const fluidColors = new Float32Array(fluidCount * 3);
    fluidGeo.setAttribute('color', new THREE.BufferAttribute(fluidColors, 3));

    const fluidMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.16,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const fluidMesh = new THREE.Mesh(fluidGeo, fluidMat);
    fluidMesh.position.y = 0.032;
    fluidMesh.renderOrder = 3;
    scene.add(fluidMesh);

    // Subtle delicate contour lattice hovering right along the liquid surface for sculptural clarity
    const fluidWireMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      wireframe: true,
      transparent: true,
      opacity: 0.075,
      depthWrite: false,
    });
    const fluidWire = new THREE.Mesh(fluidGeo, fluidWireMat);
    fluidWire.position.y = 0.038;
    fluidWire.renderOrder = 4;
    scene.add(fluidWire);
    baseDisposables.push(fluidGeo, fluidMat, fluidWireMat);

    // Whisper-soft sunlit lemon-ivory radial light pool (lets crisp floor grid breathe through)
    const pinchGlowCanvas = document.createElement('canvas');
    pinchGlowCanvas.width = 256;
    pinchGlowCanvas.height = 256;
    const pCtx = pinchGlowCanvas.getContext('2d');
    if (pCtx) {
      const g = pCtx.createRadialGradient(128, 128, 8, 128, 128, 126);
      g.addColorStop(0, 'rgba(253, 224, 71, 0.36)');
      g.addColorStop(0.35, 'rgba(254, 240, 138, 0.2)');
      g.addColorStop(0.7, 'rgba(254, 249, 195, 0.07)');
      g.addColorStop(1, 'rgba(254, 249, 195, 0)');
      pCtx.fillStyle = g;
      pCtx.fillRect(0, 0, 256, 256);
    }
    const pinchGlowTex = new THREE.CanvasTexture(pinchGlowCanvas);
    pinchGlowTex.colorSpace = THREE.SRGBColorSpace;
    const pinchGlowMat = new THREE.MeshBasicMaterial({
      map: pinchGlowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    const pinchGlowGeo = new THREE.PlaneGeometry(6.4, 5.4);
    const pinchGlow = new THREE.Mesh(pinchGlowGeo, pinchGlowMat);
    pinchGlow.rotation.x = -Math.PI / 2;
    pinchGlow.position.set(toWorldX(WALL_X - 18), 0.024, toWorldZ(CENTER_Y));
    pinchGlow.renderOrder = 1;
    scene.add(pinchGlow);

    const attLightPoolMat = new THREE.MeshBasicMaterial({
      map: pinchGlowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    });
    const attLightPool = new THREE.Mesh(pinchGlowGeo, attLightPoolMat);
    attLightPool.rotation.x = -Math.PI / 2;
    attLightPool.position.set(
      toWorldX(propsRef.current.typology.secondaryAttraction.x),
      0.024,
      toWorldZ(propsRef.current.typology.secondaryAttraction.y)
    );
    attLightPool.renderOrder = 1;
    scene.add(attLightPool);

    // Feathered volumetric light shafts (Fresnel side-edge melt + smooth top/bottom vertical fade)
    const createVolumetricBeamMat = (initialHex: string) =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(initialHex) },
          uOpacity: { value: 0.0 },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormalWorld;
          varying vec3 vViewDirWorld;
          void main() {
            vUv = uv;
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vNormalWorld = normalize(mat3(modelMatrix) * normal);
            vViewDirWorld = normalize(cameraPosition - worldPos.xyz);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          varying vec3 vNormalWorld;
          varying vec3 vViewDirWorld;
          void main() {
            float ndotv = abs(dot(normalize(vNormalWorld), normalize(vViewDirWorld)));
            float edgeSoft = pow(ndotv, 1.85);
            float bottomFade = smoothstep(0.0, 0.34, vUv.y);
            float topFade = smoothstep(1.0, 0.84, vUv.y);
            float verticalFalloff = 0.25 + 0.75 * pow(vUv.y, 1.35);
            float alpha = edgeSoft * bottomFade * topFade * verticalFalloff * uOpacity;
            if (alpha < 0.002) discard;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
      });

    const lightConeGeo = new THREE.CylinderGeometry(0.18, 2.45, 3.55, 36, 1, true);
    const lightConeMatDoor = createVolumetricBeamMat('#FDE047');
    const lightConeMatAtt = createVolumetricBeamMat('#FEF08A');

    const lightConeDoor = new THREE.Mesh(lightConeGeo, lightConeMatDoor);
    lightConeDoor.position.set(toWorldX(WALL_X - 18), 1.8, toWorldZ(CENTER_Y));
    lightConeDoor.renderOrder = 4;
    scene.add(lightConeDoor);

    const lightConeAtt = new THREE.Mesh(lightConeGeo, lightConeMatAtt);
    lightConeAtt.position.set(
      toWorldX(propsRef.current.typology.secondaryAttraction.x),
      1.8,
      toWorldZ(propsRef.current.typology.secondaryAttraction.y)
    );
    lightConeAtt.renderOrder = 4;
    scene.add(lightConeAtt);

    // Minimalist architectural pendant spotlight fixtures at the top of each beam
    const fixtureHoodGeo = new THREE.CylinderGeometry(0.17, 0.21, 0.11, 20);
    const fixtureLensGeo = new THREE.CircleGeometry(0.16, 20);
    fixtureLensGeo.rotateX(Math.PI / 2);
    const fixtureHoodMat = new THREE.MeshStandardMaterial({
      color: '#1E1E1C',
      roughness: 0.4,
      metalness: 0.5,
      transparent: true,
      opacity: 0.85,
    });
    const fixtureLensMat = new THREE.MeshBasicMaterial({
      color: '#FFF9C4',
      transparent: true,
      opacity: 0.9,
    });
    const createPendant = () => {
      const fg = new THREE.Group();
      const hood = new THREE.Mesh(fixtureHoodGeo, fixtureHoodMat);
      fg.add(hood);
      const lens = new THREE.Mesh(fixtureLensGeo, fixtureLensMat);
      lens.position.y = -0.056;
      fg.add(lens);
      fg.renderOrder = 5;
      scene.add(fg);
      return fg;
    };
    const pendantDoor = createPendant();
    const pendantAtt = createPendant();

    // Subtle real warm local PointLights illuminating plinth, benches, floor & walkers
    const doorPointLight = new THREE.PointLight('#FFF0B8', 0, 10.5, 1.55);
    doorPointLight.position.set(toWorldX(WALL_X - 18), 2.55, toWorldZ(CENTER_Y));
    scene.add(doorPointLight);

    const attPointLight = new THREE.PointLight('#FFF5C8', 0, 10.5, 1.55);
    attPointLight.position.set(
      toWorldX(propsRef.current.typology.secondaryAttraction.x),
      2.55,
      toWorldZ(propsRef.current.typology.secondaryAttraction.y)
    );
    scene.add(attPointLight);

    // -----------------------------------------------------------------------
    // Sound Layer: Whisper-thin Feathered Acoustic Ripple Shaders (2 emitters)
    // -----------------------------------------------------------------------
    const soundWaveGeo = new THREE.PlaneGeometry(1, 1);
    soundWaveGeo.rotateX(-Math.PI / 2);
    const createAcousticWaveMat = () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color('#002FA7') },
          uPhase: { value: 0 },
          uOpacity: { value: 0 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uPhase;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            float r = length(vUv - 0.5) * 2.0;
            if (r > 1.0) discard;
            float alpha = 0.0;
            for (int k = 0; k < 3; k++) {
              float c = fract(uPhase + float(k) / 3.0);
              float ringR = 0.08 + c * 0.86;
              float dist = abs(r - ringR);
              // Razor-thin constant-width soft wave line (never swells into chunky blue hoops)
              float band = smoothstep(0.012, 0.001, dist);
              float fade = (1.0 - c) * smoothstep(0.0, 0.12, c);
              alpha = max(alpha, band * fade);
            }
            alpha *= uOpacity;
            if (alpha < 0.004) discard;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
      });

    const soundWaveMatDoor = createAcousticWaveMat();
    const soundWaveDoor = new THREE.Mesh(soundWaveGeo, soundWaveMatDoor);
    soundWaveDoor.position.y = 0.052;
    soundWaveDoor.renderOrder = 5;
    scene.add(soundWaveDoor);

    const soundWaveMatAtt = createAcousticWaveMat();
    const soundWaveAtt = new THREE.Mesh(soundWaveGeo, soundWaveMatAtt);
    soundWaveAtt.position.y = 0.056;
    soundWaveAtt.renderOrder = 5;
    scene.add(soundWaveAtt);

    // -----------------------------------------------------------------------
    // Haptics Layer: Concentric Circular Tactile Stud Arrays (InstancedMesh)
    // -----------------------------------------------------------------------
    const hapticPads: Array<{ wx: number; wz: number; isAtt: boolean; localX: number; localZ: number }> = [];

    // Threshold disc: crisp concentric tactile paving node pattern
    hapticPads.push({ wx: toWorldX(WALL_X - 28), wz: toWorldZ(CENTER_Y), isAtt: false, localX: 0, localZ: 0 });
    const doorRings: Array<{ radius: number; count: number }> = [
      { radius: 0.48, count: 6 },
      { radius: 0.96, count: 12 },
      { radius: 1.46, count: 18 },
    ];
    for (const ring of doorRings) {
      for (let i = 0; i < ring.count; i++) {
        const ang = (i / ring.count) * Math.PI * 2;
        const lx = Math.cos(ang) * ring.radius;
        const lz = Math.sin(ang) * ring.radius;
        hapticPads.push({
          wx: toWorldX(WALL_X - 28) + lx,
          wz: toWorldZ(CENTER_Y) + lz,
          isAtt: false,
          localX: lx,
          localZ: lz,
        });
      }
    }

    // Focal pedestal halo: two clean rings surrounding the plinth
    const attRings: Array<{ radius: number; count: number }> = [
      { radius: 0.88, count: 10 },
      { radius: 1.38, count: 16 },
    ];
    for (const ring of attRings) {
      for (let i = 0; i < ring.count; i++) {
        const ang = (i / ring.count) * Math.PI * 2 + 0.15;
        const lx = Math.cos(ang) * ring.radius;
        const lz = Math.sin(ang) * ring.radius;
        hapticPads.push({
          wx: toWorldX(propsRef.current.typology.secondaryAttraction.x) + lx,
          wz: toWorldZ(propsRef.current.typology.secondaryAttraction.y) + lz,
          isAtt: true,
          localX: lx,
          localZ: lz,
        });
      }
    }

    const hapticPadGeo = new THREE.CylinderGeometry(0.11, 0.135, 0.044, 16);
    const hapticPadMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.38,
      metalness: 0.08,
    });
    const hapticPadMesh = new THREE.InstancedMesh(hapticPadGeo, hapticPadMat, hapticPads.length);
    hapticPadMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    hapticPadMesh.frustumCulled = false;
    hapticPadMesh.renderOrder = 1;
    scene.add(hapticPadMesh);

    baseDisposables.push(
      pinchGlowTex,
      pinchGlowMat,
      pinchGlowGeo,
      attLightPoolMat,
      lightConeGeo,
      lightConeMatDoor,
      lightConeMatAtt,
      fixtureHoodGeo,
      fixtureLensGeo,
      fixtureHoodMat,
      fixtureLensMat,
      soundWaveGeo,
      soundWaveMatDoor,
      soundWaveMatAtt,
      hapticPadGeo,
      hapticPadMat
    );

    // -----------------------------------------------------------------------
    // Low-Poly Articulated Walking Figures (5 InstancedMesh draw calls)
    // -----------------------------------------------------------------------
    const headGeo = new THREE.IcosahedronGeometry(0.068, 1);
    headGeo.scale(0.92, 1.08, 0.96);

    const torsoGeo = new THREE.CylinderGeometry(0.064, 0.078, TORSO_H, 6);
    torsoGeo.scale(1.08, 1.0, 0.72);
    torsoGeo.translate(0, TORSO_H / 2, 0);

    const legGeo = new THREE.CylinderGeometry(0.031, 0.021, LEG_LEN, 5);
    legGeo.translate(0, -LEG_LEN / 2, 0); // pivoted right at hip socket

    const armGeo = new THREE.CylinderGeometry(0.022, 0.015, ARM_LEN, 5);
    armGeo.translate(0, -ARM_LEN / 2, 0); // pivoted right at shoulder socket

    const handGeo = new THREE.IcosahedronGeometry(0.019, 0);
    handGeo.translate(0, -ARM_LEN - 0.008, 0); // positioned cleanly at wrist tip

    const walkerHeadMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.74,
      metalness: 0.02,
      flatShading: true,
    });
    const walkerTorsoMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.58,
      metalness: 0.08,
      flatShading: true,
    });
    const walkerLegMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.68,
      metalness: 0.05,
      flatShading: true,
    });

    const skirtGeo = new THREE.CylinderGeometry(0.062, 0.104, 0.2, 7);
    skirtGeo.scale(1.04, 1.0, 0.86);
    skirtGeo.translate(0, -0.075, 0);

    const shortHairGeo = new THREE.SphereGeometry(0.073, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);
    shortHairGeo.scale(0.95, 1.08, 1.02);

    const longHairGeo = new THREE.SphereGeometry(0.075, 8, 6);
    longHairGeo.scale(0.98, 1.24, 0.84);
    longHairGeo.translate(0, -0.032, -0.03);

    const bunGeo = new THREE.IcosahedronGeometry(0.036, 0);
    bunGeo.translate(0, 0.012, -0.082);

    const walkerHairMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.82,
      metalness: 0.02,
      flatShading: true,
    });

    const walkerHeadMesh = new THREE.InstancedMesh(headGeo, walkerHeadMat, MAX_AGENTS);
    const walkerTorsoMesh = new THREE.InstancedMesh(torsoGeo, walkerTorsoMat, MAX_AGENTS);
    const walkerLegMesh = new THREE.InstancedMesh(legGeo, walkerLegMat, MAX_AGENTS * 2);
    const walkerArmMesh = new THREE.InstancedMesh(armGeo, walkerTorsoMat, MAX_AGENTS * 2);
    const walkerHandMesh = new THREE.InstancedMesh(handGeo, walkerHeadMat, MAX_AGENTS * 2);
    const walkerSkirtMesh = new THREE.InstancedMesh(skirtGeo, walkerTorsoMat, MAX_AGENTS);
    const walkerShortHairMesh = new THREE.InstancedMesh(shortHairGeo, walkerHairMat, MAX_AGENTS);
    const walkerLongHairMesh = new THREE.InstancedMesh(longHairGeo, walkerHairMat, MAX_AGENTS);
    const walkerBunMesh = new THREE.InstancedMesh(bunGeo, walkerHairMat, MAX_AGENTS);

    const walkerMeshes = [
      walkerHeadMesh,
      walkerTorsoMesh,
      walkerLegMesh,
      walkerArmMesh,
      walkerHandMesh,
      walkerSkirtMesh,
      walkerShortHairMesh,
      walkerLongHairMesh,
      walkerBunMesh,
    ];
    for (const m of walkerMeshes) {
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.castShadow = !isSoftwareGl;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.renderOrder = 2;
      scene.add(m);
    }
    baseDisposables.push(
      headGeo,
      torsoGeo,
      legGeo,
      armGeo,
      handGeo,
      skirtGeo,
      shortHairGeo,
      longHairGeo,
      bunGeo,
      walkerHeadMat,
      walkerTorsoMat,
      walkerLegMat,
      walkerHairMat
    );

    // Initialize instance colors once so Three.js creates instanceColor buffers cleanly
    for (let i = 0; i < MAX_AGENTS; i++) {
      const skin = _skinPalette[i % _skinPalette.length];
      const hair = _hairPalette[i % _hairPalette.length];
      walkerHeadMesh.setColorAt(i, skin);
      walkerHandMesh.setColorAt(i * 2, skin);
      walkerHandMesh.setColorAt(i * 2 + 1, skin);
      walkerTorsoMesh.setColorAt(i, _walkerPalette[i % _walkerPalette.length]);
      walkerSkirtMesh.setColorAt(i, _walkerPalette[i % _walkerPalette.length]);
      walkerLegMesh.setColorAt(i * 2, _colLegBase);
      walkerLegMesh.setColorAt(i * 2 + 1, _colLegBase);
      walkerArmMesh.setColorAt(i * 2, _walkerPalette[i % _walkerPalette.length]);
      walkerArmMesh.setColorAt(i * 2 + 1, _walkerPalette[i % _walkerPalette.length]);
      walkerShortHairMesh.setColorAt(i, hair);
      walkerLongHairMesh.setColorAt(i, hair);
      walkerBunMesh.setColorAt(i, hair);
    }

    let updateVenueProps: ((elapsed: number) => void) | null = null;
    let venueObstacles: ObstacleBox[] = [];
    let doorFlow: FlowField | null = null;
    let attFlow: FlowField | null = null;
    let exitFlow: FlowField | null = null;
    const _flowVec = { x: 0, y: 0 };

    // Build / rebuild typology-specific geometry cleanly
    const clearTypology = () => {
      while (typologyGroup.children.length > 0) {
        typologyGroup.remove(typologyGroup.children[0]);
      }
      for (const d of typologyDisposables) d.dispose();
      typologyDisposables = [];
      if (currentDeckTex) {
        currentDeckTex.dispose();
        currentDeckTex = null;
      }
      sensorGroups.length = 0;
      zoneFrames.clear();
      clickableMeshes.length = 0;
      privacyBlockMesh = null;
      privacyEdgesMesh = null;
      updateVenueProps = null;
      venueObstacles = [];
      doorFlow = null;
      attFlow = null;
      exitFlow = null;
    };

    const buildTypology = (t: FloorplanTypology) => {
      clearTypology();
      venueObstacles = getVenueObstacles(t.id);

      // Build obstacle-aware BFS flow fields for smooth universal pathfinding across all 3 venues
      const defaultGapPx = t.defaultWidth * 36;
      const gapTopInit = CENTER_Y - defaultGapPx / 2 + 8;
      const gapBottomInit = CENTER_Y + defaultGapPx / 2 - 8;
      const commonFlow = {
        originX: LEFT_WALL,
        originY: WALL_TOP,
        width: RIGHT_WALL - LEFT_WALL,
        height: WALL_BOTTOM - WALL_TOP,
        cellSize: 10,
        wallX: WALL_X,
        gapTop: gapTopInit,
        gapBottom: gapBottomInit,
        obstacles: venueObstacles,
        privacyZone: t.privacyZone,
      };
      doorFlow = buildFlowField({
        ...commonFlow,
        goals: [
          { x: WALL_X + 20, y: CENTER_Y - 12 },
          { x: WALL_X + 20, y: CENTER_Y },
          { x: WALL_X + 20, y: CENTER_Y + 12 },
        ],
      });
      const att = t.secondaryAttraction;
      const attGoals: Array<{ x: number; y: number }> = [];
      for (let g = 0; g < 6; g++) {
        const ang = Math.PI * (0.28 + (g / 5) * 0.62);
        attGoals.push({
          x: Math.max(LEFT_WALL + 20, Math.min(RIGHT_WALL - 20, att.x + Math.cos(ang) * 56)),
          y: Math.max(WALL_TOP + 20, Math.min(WALL_BOTTOM - 20, att.y + Math.sin(ang) * 56)),
        });
      }
      attFlow = buildFlowField({ ...commonFlow, goals: attGoals });
      exitFlow = buildFlowField({
        ...commonFlow,
        goals: [{ x: t.exitPoint.x, y: t.exitPoint.y - 6 }],
      });

      // Update crisp CAD floor deck texture
      currentDeckTex = createDeckTexture(t, maxAnisotropy);
      deckMat.map = currentDeckTex;
      deckMat.needsUpdate = true;

      const xL = toWorldX(LEFT_WALL);
      const xR = toWorldX(RIGHT_WALL);
      const zN = toWorldZ(WALL_TOP);
      const zS = toWorldZ(WALL_BOTTOM);

      // North, West, East perimeter walls
      const north = createArchitecturalWallSegment(
        INNER_W + WALL_T,
        WALL_H,
        WALL_T,
        wallBodyMat,
        wallCapMat
      );
      north.position.set(0, 0, zN);
      typologyGroup.add(north);

      const west = createArchitecturalWallSegment(
        WALL_T,
        WALL_H,
        INNER_D + WALL_T,
        wallBodyMat,
        wallCapMat
      );
      west.position.set(xL, 0, 0);
      typologyGroup.add(west);

      const east = createArchitecturalWallSegment(
        WALL_T,
        WALL_H,
        INNER_D + WALL_T,
        wallBodyMat,
        wallCapMat
      );
      east.position.set(xR, 0, 0);
      typologyGroup.add(east);

      // Track wall geometries for disposal on typology swap
      for (const wall of [north, west, east]) {
        wall.traverse((obj) => {
          if (obj instanceof THREE.Mesh) typologyDisposables.push(obj.geometry);
        });
      }

      // South wall split around entrance & exit doorways
      const doorHalfPx = 28;
      const entL = Math.max(LEFT_WALL, t.entrancePoint.x - doorHalfPx);
      const entR = Math.min(RIGHT_WALL, t.entrancePoint.x + doorHalfPx);
      const extL = Math.max(LEFT_WALL, t.exitPoint.x - doorHalfPx);
      const extR = Math.min(RIGHT_WALL, t.exitPoint.x + doorHalfPx);

      const southSpans: Array<[number, number]> = [
        [LEFT_WALL, entL],
        [entR, extL],
        [extR, RIGHT_WALL],
      ];
      for (const [sA, sB] of southSpans) {
        const wPx = sB - sA;
        if (wPx < 8) continue;
        const seg = createArchitecturalWallSegment(
          wPx * SCALE,
          WALL_H * 0.62, // slightly lower front parapet so interior sightlines stay unobstructed
          WALL_T,
          wallBodyMat,
          wallCapMat
        );
        seg.position.set(toWorldX((sA + sB) / 2), 0, zS);
        typologyGroup.add(seg);
        seg.traverse((obj) => {
          if (obj instanceof THREE.Mesh) typologyDisposables.push(obj.geometry);
        });
      }

      // Architectural focal pedestal at secondaryAttraction
      const attPedGroup = new THREE.Group();
      const attX = toWorldX(t.secondaryAttraction.x);
      const attZ = toWorldZ(t.secondaryAttraction.y);
      const pedGeo = new THREE.CylinderGeometry(0.46, 0.52, 0.24, 24);
      const pedMat = new THREE.MeshStandardMaterial({
        color: '#EAEAE4',
        roughness: 0.72,
        metalness: 0.05,
      });
      const ped = new THREE.Mesh(pedGeo, pedMat);
      ped.position.y = 0.12;
      ped.castShadow = true;
      ped.receiveShadow = true;
      attPedGroup.add(ped);

      const ringGeo = new THREE.RingGeometry(0.56, 0.63, 32);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#002FA7',
        transparent: true,
        opacity: 0.42,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.018;
      attPedGroup.add(ring);

      attPedGroup.position.set(attX, 0, attZ);
      typologyGroup.add(attPedGroup);
      typologyDisposables.push(pedGeo, pedMat, ringGeo, ringMat);

      // Distinct architectural props & living details per space type
      const venueProps = buildVenueProps(t.id, {
        toWorldX,
        toWorldZ,
        scale: SCALE,
        wallTopPx: WALL_TOP,
        wallBottomPx: WALL_BOTTOM,
        leftWallPx: LEFT_WALL,
        rightWallPx: RIGHT_WALL,
      });
      typologyGroup.add(venueProps.group);
      typologyDisposables.push(...venueProps.disposables);
      updateVenueProps = venueProps.update;

      // Privacy Sanctuary Exclusion Volume (rises gently when Sensing is active)
      const priv = t.privacyZone;
      const privW = priv.w * SCALE;
      const privD = priv.h * SCALE;
      const privX = toWorldX(priv.x + priv.w / 2);
      const privZ = toWorldZ(priv.y + priv.h / 2);
      const privGeo = new THREE.BoxGeometry(privW, 0.72, privD);
      const privMat = new THREE.MeshPhysicalMaterial({
        color: '#002FA7',
        roughness: 0.35,
        metalness: 0.0,
        transparent: true,
        opacity: 0.06,
        depthWrite: false,
      });
      privacyBlockMesh = new THREE.Mesh(privGeo, privMat);
      privacyBlockMesh.position.set(privX, 0.36, privZ);
      privacyBlockMesh.renderOrder = 2;
      typologyGroup.add(privacyBlockMesh);

      const privEdgeGeo = new THREE.EdgesGeometry(privGeo);
      const privEdgeMat = new THREE.LineBasicMaterial({
        color: '#002FA7',
        transparent: true,
        opacity: 0.25,
      });
      privacyEdgesMesh = new THREE.LineSegments(privEdgeGeo, privEdgeMat);
      privacyEdgesMesh.position.copy(privacyBlockMesh.position);
      typologyGroup.add(privacyEdgesMesh);
      typologyDisposables.push(privGeo, privMat, privEdgeGeo, privEdgeMat);

      // Selected Zone outline frames & invisible click proxy slabs (layer 1)
      for (const z of t.zones) {
        const zw = z.width * SCALE;
        const zd = z.height * SCALE;
        const zx = toWorldX(z.x + z.width / 2);
        const zz = toWorldZ(z.y + z.height / 2);

        const framePts = [
          new THREE.Vector3(-zw / 2, 0.025, -zd / 2),
          new THREE.Vector3(zw / 2, 0.025, -zd / 2),
          new THREE.Vector3(zw / 2, 0.025, -zd / 2),
          new THREE.Vector3(zw / 2, 0.025, zd / 2),
          new THREE.Vector3(zw / 2, 0.025, zd / 2),
          new THREE.Vector3(-zw / 2, 0.025, zd / 2),
          new THREE.Vector3(-zw / 2, 0.025, zd / 2),
          new THREE.Vector3(-zw / 2, 0.025, -zd / 2),
        ];
        const frameGeo = new THREE.BufferGeometry().setFromPoints(framePts);
        const frameMat = new THREE.LineBasicMaterial({
          color: '#002FA7',
          transparent: true,
          opacity: 0.9,
        });
        const frameLine = new THREE.LineSegments(frameGeo, frameMat);
        frameLine.position.set(zx, 0, zz);
        frameLine.visible = false;
        typologyGroup.add(frameLine);
        zoneFrames.set(z.id, frameLine);
        typologyDisposables.push(frameGeo, frameMat);

        // Raycast proxy plane on layer 1 (priority slightly higher for privacy/bottleneck)
        const proxyGeo = new THREE.PlaneGeometry(zw, zd);
        proxyGeo.rotateX(-Math.PI / 2);
        const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
        const proxy = new THREE.Mesh(proxyGeo, proxyMat);
        const layerBias = z.kind === 'private' ? 0.05 : z.kind === 'bottleneck' ? 0.04 : 0.02;
        proxy.position.set(zx, layerBias, zz);
        proxy.layers.set(1);
        typologyGroup.add(proxy);
        clickableMeshes.push({ mesh: proxy, zone: z });
        typologyDisposables.push(proxyGeo, proxyMat);
      }

      // Sensor Masts (3-part architectural beacons, smoothly reveal when Sensing is on)
      const mastGeo = new THREE.CylinderGeometry(0.024, 0.028, 1.38, 10);
      const baseGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.06, 14);
      const beaconGeo = new THREE.BoxGeometry(0.17, 0.17, 0.17);
      const haloGeo = new THREE.RingGeometry(0.42, 0.48, 32);
      haloGeo.rotateX(-Math.PI / 2);

      const mastMat = new THREE.MeshStandardMaterial({
        color: '#1A1A18',
        roughness: 0.4,
        metalness: 0.65,
      });
      const haloMat = new THREE.MeshBasicMaterial({
        color: '#002FA7',
        transparent: true,
        opacity: 0.34,
      });
      typologyDisposables.push(mastGeo, baseGeo, beaconGeo, haloGeo, mastMat, haloMat);

      for (const sensor of t.sensors) {
        const sg = new THREE.Group();
        const sx = toWorldX(sensor.x);
        const sz = toWorldZ(sensor.y);
        sg.position.set(sx, 0, sz);

        const base = new THREE.Mesh(baseGeo, mastMat);
        base.position.y = 0.03;
        sg.add(base);

        const mast = new THREE.Mesh(mastGeo, mastMat);
        mast.position.y = 0.72;
        mast.castShadow = true;
        sg.add(mast);

        const beaconMat = new THREE.MeshStandardMaterial({
          color: '#002FA7',
          emissive: '#002FA7',
          emissiveIntensity: 0.45,
          roughness: 0.25,
          metalness: 0.2,
        });
        const beacon = new THREE.Mesh(beaconGeo, beaconMat);
        beacon.position.y = 1.46;
        beacon.rotation.y = Math.PI / 4;
        sg.add(beacon);
        typologyDisposables.push(beaconMat);

        const halo = new THREE.Mesh(haloGeo, haloMat);
        halo.position.y = 0.02;
        sg.add(halo);

        sg.scale.set(1, 0.001, 1);
        sg.visible = false;
        typologyGroup.add(sg);
        sensorGroups.push({ group: sg, sensor, beacon });

        // Sensor raycast hit sphere on layer 1
        const hitGeo = new THREE.SphereGeometry(0.42, 8, 8);
        const hitMat = new THREE.MeshBasicMaterial({ visible: false });
        const hitProxy = new THREE.Mesh(hitGeo, hitMat);
        hitProxy.position.set(sx, 1.4, sz);
        hitProxy.layers.set(1);
        typologyGroup.add(hitProxy);
        clickableMeshes.push({ mesh: hitProxy, sensor });
        typologyDisposables.push(hitGeo, hitMat);
      }
    };

    buildTypology(propsRef.current.typology);

    // -----------------------------------------------------------------------
    // Crowd Agent Simulation
    // -----------------------------------------------------------------------
    const isInsideObstacle = (x: number, y: number, pad = 0): boolean => {
      for (let k = 0; k < venueObstacles.length; k++) {
        const b = venueObstacles[k];
        if (x > b.x1 - pad && x < b.x2 + pad && y > b.y1 - pad && y < b.y2 + pad) return true;
      }
      return false;
    };

    const pushOutOfObstacles = (pos: { x: number; y: number }): void => {
      // Two passes cleanly resolve adjacent/corner boxes (e.g. bench against enclosure fence)
      for (let iter = 0; iter < 2; iter++) {
        for (let k = 0; k < venueObstacles.length; k++) {
          const b = venueObstacles[k];
          if (pos.x > b.x1 && pos.x < b.x2 && pos.y > b.y1 && pos.y < b.y2) {
            const dLeft = pos.x - b.x1;
            const dRight = b.x2 - pos.x;
            const dTop = pos.y - b.y1;
            const dBottom = b.y2 - pos.y;
            const m = Math.min(dLeft, dRight, dTop, dBottom);
            if (m === dLeft) pos.x = b.x1 - 0.5;
            else if (m === dRight) pos.x = b.x2 + 0.5;
            else if (m === dTop) pos.y = b.y1 - 0.5;
            else pos.y = b.y2 + 0.5;
          }
        }
      }
    };

    const agents: Agent[] = [];
    const makeAgent = (randomPos: boolean): Agent => {
      const t = propsRef.current.typology;
      let startX = t.entrancePoint.x + (Math.random() - 0.5) * 42;
      let startY = t.entrancePoint.y - Math.random() * 18;
      if (randomPos) {
        const priv = t.privacyZone;
        for (let tries = 0; tries < 36; tries++) {
          const cx = LEFT_WALL + 22 + Math.random() * (RIGHT_WALL - LEFT_WALL - 44);
          const cy = WALL_TOP + 22 + Math.random() * (WALL_BOTTOM - WALL_TOP - 44);
          const inPriv =
            cx > priv.x - 6 && cx < priv.x + priv.w + 6 && cy > priv.y - 6 && cy < priv.y + priv.h + 6;
          if (Math.abs(cx - WALL_X) > 16 && !isInsideObstacle(cx, cy, 4) && !inPriv) {
            startX = cx;
            startY = cy;
            break;
          }
        }
      }
      const safePos = { x: startX, y: startY };
      pushOutOfObstacles(safePos);
      startX = safePos.x;
      startY = safePos.y;
      const stage: Agent['stage'] =
        startX > WALL_X + 20 ? (Math.random() > 0.45 ? 'toAttraction' : 'toExit') : 'toDoor';

      const isWoman = Math.random() < 0.52;
      const hairRoll = Math.random();
      const hairStyle: Agent['hairStyle'] = isWoman
        ? hairRoll < 0.48
          ? 'bob'
          : hairRoll < 0.8
            ? 'bun'
            : 'short'
        : hairRoll < 0.82
          ? 'short'
          : 'none';

      return {
        x: startX,
        y: startY,
        vx: 0,
        vy: 0,
        speed: 0.7 + Math.random() * 0.46,
        heading: Math.PI / 2,
        walkPhase: Math.random() * Math.PI * 2,
        coatTone: Math.floor(Math.random() * _walkerPalette.length),
        skinTone: Math.floor(Math.random() * _skinPalette.length),
        hairTone: Math.floor(Math.random() * _hairPalette.length),
        isWoman,
        hairStyle,
        stage,
        targetOffset: (Math.random() - 0.5) * 0.76,
        wantsAttraction: Math.random() > 0.35,
        stalled: 0,
        scaleY: isWoman ? 0.84 + Math.random() * 0.17 : 0.91 + Math.random() * 0.2,
        avoidSide: Math.random() > 0.5 ? 1 : -1,
        anchorX: startX,
        anchorY: startY,
        progressTimer: Math.random() * 0.4,
        stuckTime: 0,
        unstuckBoost: 0,
      };
    };

    const AMBIENT_VISITOR_COUNT = 54;
    for (let i = 0; i < AMBIENT_VISITOR_COUNT; i++) agents.push(makeAgent(true));

    rebuildTypologyRef.current = (next: FloorplanTypology) => {
      buildTypology(next);
      agents.length = 0;
      for (let i = 0; i < AMBIENT_VISITOR_COUNT; i++) agents.push(makeAgent(true));
    };

    // -----------------------------------------------------------------------
    // Pointer click-vs-drag raycasting for zones & sensors
    // -----------------------------------------------------------------------
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);

      const p = propsRef.current;
      const activeTargets = clickableMeshes.filter((item) => {
        if (item.sensor) return p.showSensing;
        return true;
      });
      const hits = _raycaster.intersectObjects(
        activeTargets.map((t) => t.mesh),
        false
      );
      if (hits.length === 0) return;

      // Prioritize sensor hit if user clicked directly on a visible sensor mast
      const sensorHit = hits.find((h) =>
        activeTargets.some((t) => t.mesh === h.object && t.sensor)
      );
      if (sensorHit) {
        const entry = activeTargets.find((t) => t.mesh === sensorHit.object);
        if (entry?.sensor) {
          p.onSelectSensor(entry.sensor);
          return;
        }
      }

      // Otherwise choose highest-bias zone (private/bottleneck over large hall)
      let bestZone: FloorZone | null = null;
      let bestPriority = -1;
      for (const hit of hits) {
        const entry = activeTargets.find((t) => t.mesh === hit.object);
        if (!entry?.zone) continue;
        const pri =
          entry.zone.kind === 'private' ? 3 : entry.zone.kind === 'bottleneck' ? 2 : 1;
        if (pri > bestPriority) {
          bestPriority = pri;
          bestZone = entry.zone;
        }
      }
      if (bestZone) p.onSelectZone(bestZone);
    };

    const onDoubleClick = () => {
      // Smoothly return camera on double click
      resetCamActive = true;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('dblclick', onDoubleClick);

    let resetCamActive = false;
    controls.addEventListener('start', () => {
      resetCamActive = false;
    });

    // ResizeObserver for clean responsiveness
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const rw = Math.max(240, entry.contentRect.width);
      const rh = Math.max(220, entry.contentRect.height);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh, false);
    });
    ro.observe(mount);

    // Damped dynamic visual states
    let smoothGapPx = propsRef.current.typology.defaultWidth * 36;
    let smoothSoundMix = propsRef.current.showSound ? 1 : 0;
    let smoothLightMix = propsRef.current.showLight ? 1 : 0;
    let smoothHapticMix = propsRef.current.showHaptics ? 1 : 0;
    let smoothSensingMix = propsRef.current.showSensing ? 1 : 0;

    // Animation timing & software-WebGL pacing
    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    // Disable full-floor purple/blue liquid wash so crisp white deck shows unmistakable ON/OFF contrast
    const updateFluidSurface = (
      _timeSec: number,
      _soundNorm: number,
      _lightNorm: number,
      _hapticNorm: number,
      _soundVis: number,
      _lightVis: number,
      _hapticVis: number,
      _t: FloorplanTypology
    ) => {
      fluidMesh.visible = false;
      fluidWire.visible = false;
    };



    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const p = propsRef.current;

      if (p.isPlaying) {
        elapsed += dt;
      }

      // Smoothly return camera if user double-clicked
      if (resetCamActive) {
        camera.position.lerp(initialCamPos, 1 - Math.exp(-5.5 * dt));
        controls.target.lerp(DEFAULT_TARGET, 1 - Math.exp(-5.5 * dt));
        if (camera.position.distanceTo(initialCamPos) < 0.05) {
          resetCamActive = false;
        }
      }
      controls.update();

      // Smoothly damp central dividing wall gap width to the typology default opening
      const targetGapPx = p.typology.defaultWidth * 36;
      smoothGapPx = THREE.MathUtils.damp(smoothGapPx, targetGapPx, 10, dt);
      const gapWorldHalf = (smoothGapPx / 2) * SCALE;
      const wallZTop = toWorldZ(WALL_TOP);
      const wallZBottom = toWorldZ(WALL_BOTTOM);
      const wallXWorld = toWorldX(WALL_X);

      const northLen = Math.max(0.2, -gapWorldHalf - wallZTop);
      northWallBody.scale.set(1, 1, northLen);
      northWallCap.scale.set(1, 1, northLen + 0.015);
      northWallBody.position.set(wallXWorld, WALL_H / 2, wallZTop + northLen / 2);
      northWallCap.position.set(wallXWorld, WALL_H + 0.024, wallZTop + northLen / 2);

      const southLen = Math.max(0.2, wallZBottom - gapWorldHalf);
      southWallBody.scale.set(1, 1, southLen);
      southWallCap.scale.set(1, 1, southLen + 0.015);
      southWallBody.position.set(wallXWorld, WALL_H / 2, wallZBottom - southLen / 2);
      southWallCap.position.set(wallXWorld, WALL_H + 0.024, wallZBottom - southLen / 2);

      thresholdBar.scale.set(1, 1, Math.max(0.1, gapWorldHalf * 2));

      // Normalized sensory parameters
      const soundNorm = clamp01((p.soundLevel - 30) / 60);
      const lightNorm = clamp01((p.lightLevel - 10) / 90);
      const hapticNorm = clamp01(p.hapticLevel / 100);

      // Smoothly damp each sensory layer's visibility
      smoothSoundMix = THREE.MathUtils.damp(smoothSoundMix, p.showSound ? 1 : 0, 7.0, dt);
      smoothLightMix = THREE.MathUtils.damp(smoothLightMix, p.showLight ? 1 : 0, 7.0, dt);
      smoothHapticMix = THREE.MathUtils.damp(smoothHapticMix, p.showHaptics ? 1 : 0, 7.0, dt);
      smoothSensingMix = THREE.MathUtils.damp(smoothSensingMix, p.showSensing ? 1 : 0, 7.5, dt);

      const attWX = toWorldX(p.typology.secondaryAttraction.x);
      const attWZ = toWorldZ(p.typology.secondaryAttraction.y);
      const doorWX = toWorldX(WALL_X - 18);
      const doorWZ = toWorldZ(CENTER_Y);

      updateFluidSurface(
        elapsed,
        soundNorm,
        lightNorm,
        hapticNorm,
        smoothSoundMix,
        smoothLightMix,
        smoothHapticMix,
        p.typology
      );

      // Update Sound delicate feathered ripple waves (constant thin hairline width)
      const soundVis = smoothSoundMix > 0.02;
      soundWaveDoor.visible = soundVis;
      soundWaveAtt.visible = soundVis;
      if (soundVis) {
        const waveSpeed = 0.24 + soundNorm * 0.36;
        const doorSpan = (2.6 + soundNorm * 1.55) * 2;
        const attSpan = (2.9 + soundNorm * 1.7) * 2;

        soundWaveDoor.position.set(doorWX, 0.052, doorWZ);
        soundWaveDoor.scale.set(doorSpan, 1, doorSpan);
        soundWaveMatDoor.uniforms.uPhase.value = (elapsed * waveSpeed) % 1;
        soundWaveMatDoor.uniforms.uColor.value
          .copy(_colSoundBase)
          .lerp(_colSoundLoud, soundNorm * 0.55);
        soundWaveMatDoor.uniforms.uOpacity.value = smoothSoundMix * (0.28 + soundNorm * 0.28);

        soundWaveAtt.position.set(attWX, 0.056, attWZ);
        soundWaveAtt.scale.set(attSpan, 1, attSpan);
        soundWaveMatAtt.uniforms.uPhase.value = (elapsed * waveSpeed + 0.35) % 1;
        soundWaveMatAtt.uniforms.uColor.value
          .copy(_colSoundBase)
          .lerp(_colSoundLoud, soundNorm * 0.55);
        soundWaveMatAtt.uniforms.uOpacity.value = smoothSoundMix * (0.3 + soundNorm * 0.3);
      }

      // Update Light pools, feathered volumetric beams, overhead pendants & warm point lights
      const lightVis = smoothLightMix > 0.02;
      pinchGlow.visible = lightVis;
      attLightPool.visible = lightVis;
      lightConeDoor.visible = lightVis;
      lightConeAtt.visible = lightVis;
      pendantDoor.visible = lightVis;
      pendantAtt.visible = lightVis;
      if (lightVis) {
        const poolScale = 0.85 + lightNorm * 0.65;
        pinchGlow.position.set(doorWX, 0.028, doorWZ);
        pinchGlow.scale.set(poolScale, poolScale, 1);
        pinchGlowMat.opacity = smoothLightMix * (0.28 + lightNorm * 0.42);

        attLightPool.position.set(attWX, 0.028, attWZ);
        attLightPool.scale.set(poolScale * 1.1, poolScale * 1.1, 1);
        attLightPoolMat.opacity = smoothLightMix * (0.3 + lightNorm * 0.44);

        const coneScale = 0.82 + lightNorm * 0.36;
        lightConeDoor.position.set(doorWX, 1.8, doorWZ);
        lightConeDoor.scale.set(coneScale, 1, coneScale);
        lightConeMatDoor.uniforms.uColor.value
          .copy(_colLightBeamCalm)
          .lerp(_colLightBeamWarm, lightNorm);
        lightConeMatDoor.uniforms.uOpacity.value = smoothLightMix * (0.12 + lightNorm * 0.16);

        lightConeAtt.position.set(attWX, 1.8, attWZ);
        lightConeAtt.scale.set(coneScale * 1.06, 1, coneScale * 1.06);
        lightConeMatAtt.uniforms.uColor.value
          .copy(_colLightBeamCalm)
          .lerp(_colLightBeamWarm, lightNorm * 0.85);
        lightConeMatAtt.uniforms.uOpacity.value = smoothLightMix * (0.13 + lightNorm * 0.17);

        pendantDoor.position.set(doorWX, 3.6, doorWZ);
        pendantAtt.position.set(attWX, 3.6, attWZ);
        fixtureHoodMat.opacity = smoothLightMix * 0.82;
        fixtureLensMat.opacity = smoothLightMix * (0.55 + lightNorm * 0.45);

        doorPointLight.position.set(doorWX, 2.55, doorWZ);
        doorPointLight.intensity = THREE.MathUtils.damp(
          doorPointLight.intensity,
          smoothLightMix * (0.85 + lightNorm * 1.75),
          6,
          dt
        );
        attPointLight.position.set(attWX, 2.55, attWZ);
        attPointLight.intensity = THREE.MathUtils.damp(
          attPointLight.intensity,
          smoothLightMix * (0.9 + lightNorm * 1.9),
          6,
          dt
        );

        keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, 1.45 + lightNorm * 1.35, 6, dt);
        keyLight.color.copy(_colKeyCool).lerp(_colKeyWarm, 0.35 + lightNorm * 0.65);
        hemi.intensity = THREE.MathUtils.damp(hemi.intensity, 0.95 + lightNorm * 0.68, 6, dt);
        if (scene.background instanceof THREE.Color) {
          scene.background.lerp(_colBgLit, 1 - Math.exp(-5 * dt));
          if (scene.fog instanceof THREE.Fog) scene.fog.color.copy(scene.background);
        }
      } else {
        // Noticeably dimmer, cooler unlit architectural state when Light is OFF
        doorPointLight.intensity = THREE.MathUtils.damp(doorPointLight.intensity, 0, 6, dt);
        attPointLight.intensity = THREE.MathUtils.damp(attPointLight.intensity, 0, 6, dt);
        keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, 0.72, 6, dt);
        keyLight.color.copy(_colKeyCool);
        hemi.intensity = THREE.MathUtils.damp(hemi.intensity, 0.62, 6, dt);
        if (scene.background instanceof THREE.Color) {
          scene.background.lerp(_colBgDim, 1 - Math.exp(-5 * dt));
          if (scene.fog instanceof THREE.Fog) scene.fog.color.copy(scene.background);
        }
      }

      // Update Privacy sanctuary volume height & opacity (fully hidden when Sensing OFF)
      if (privacyBlockMesh && privacyEdgesMesh) {
        const showPriv = smoothSensingMix > 0.02;
        privacyBlockMesh.visible = showPriv;
        privacyEdgesMesh.visible = showPriv;
        if (showPriv) {
          const privScaleY = 0.05 + smoothSensingMix * 0.95;
          privacyBlockMesh.scale.set(1, privScaleY, 1);
          privacyBlockMesh.position.y = 0.36 * privScaleY;
          privacyEdgesMesh.scale.set(1, privScaleY, 1);
          privacyEdgesMesh.position.y = privacyBlockMesh.position.y;
          const pMat = privacyBlockMesh.material as THREE.MeshPhysicalMaterial;
          const eMat = privacyEdgesMesh.material as THREE.LineBasicMaterial;
          pMat.opacity = smoothSensingMix * 0.09;
          eMat.opacity = smoothSensingMix * 0.62;
        }
      }

      // Animate sensor masts rising smoothly from the deck
      for (const item of sensorGroups) {
        item.group.visible = smoothSensingMix > 0.02;
        if (item.group.visible) {
          item.group.scale.set(1, Math.max(0.01, smoothSensingMix), 1);
          const selected = p.selectedSensorId === item.sensor.id;
          item.beacon.rotation.y = elapsed * 0.8 + Math.PI / 4;
          const bScale = selected ? 1.32 : 1.0;
          item.beacon.scale.setScalar(bScale);
          const bMat = item.beacon.material as THREE.MeshStandardMaterial;
          bMat.emissiveIntensity = selected ? 0.95 : 0.4;
        }
      }

      // Highlight selected zone frame
      zoneFrames.forEach((line, id) => {
        line.visible = id === p.selectedZoneId && !p.selectedSensorId;
      });

      // Update visitor crowd simulation & articulated low-poly walkers
      for (const m of walkerMeshes) m.visible = true;
      {
        const targetCount = 54;
        while (agents.length < targetCount) agents.push(makeAgent(false));
        if (agents.length > targetCount) agents.length = targetCount;

        const gapTopPx = CENTER_Y - smoothGapPx / 2 + 8;
        const gapBottomPx = CENTER_Y + smoothGapPx / 2 - 8;
        const att = p.typology.secondaryAttraction;
        const exit = p.typology.exitPoint;
        const priv = p.typology.privacyZone;
        const stepFactor = dt * 60;

        for (let i = 0; i < agents.length; i++) {
          const a = agents[i];

          if (p.isPlaying) {
            // Determine active stage transition and sample universal BFS flow field
            let dirX = 0;
            let dirY = 0;
            let activeField = doorFlow;

            if (a.stage === 'toDoor') {
              activeField = doorFlow;
              if (a.x > WALL_X + 12) {
                a.stage = a.wantsAttraction ? 'toAttraction' : 'toExit';
                a.stuckTime = 0;
              }
            } else if (a.stage === 'toAttraction') {
              activeField = attFlow;
              if (Math.hypot(att.x - a.x, att.y - a.y) < 74 && a.y > att.y + 18) {
                a.stage = 'toExit';
                a.stuckTime = 0;
              }
            } else {
              activeField = exitFlow;
              if (Math.hypot(exit.x - a.x, exit.y - a.y) < 28) {
                agents[i] = makeAgent(false);
                continue;
              }
            }

            // Follow shortest obstacle-free route from the flow field (works cleanly for museum, zoo & concourse)
            if (sampleFlowField(activeField, a.x, a.y, _flowVec)) {
              dirX = _flowVec.x;
              dirY = _flowVec.y;
            } else {
              const fbX = a.stage === 'toDoor' ? WALL_X + 18 : a.stage === 'toAttraction' ? att.x : exit.x;
              const fbY = a.stage === 'toDoor' ? CENTER_Y : a.stage === 'toAttraction' ? att.y + 56 : exit.y;
              const fd = Math.hypot(fbX - a.x, fbY - a.y) || 1;
              dirX = (fbX - a.x) / fd;
              dirY = (fbY - a.y) / fd;
            }

            // Gentle natural lateral lane variation when cruising freely
            if (a.unstuckBoost <= 0) {
              const perpX = -dirY;
              const perpY = dirX;
              dirX += perpX * a.targetOffset * 0.14;
              dirY += perpY * a.targetOffset * 0.14;
              const nMag = Math.hypot(dirX, dirY) || 1;
              dirX /= nMag;
              dirY /= nMag;
            }

            let desiredVx = dirX * a.speed * (a.unstuckBoost > 0 ? 1.25 : 1);
            let desiredVy = dirY * a.speed * (a.unstuckBoost > 0 ? 1.25 : 1);

            // Automatic self-correction when an agent stops making progress (crowd knot or tight corner)
            if (a.unstuckBoost > 0) a.unstuckBoost = Math.max(0, a.unstuckBoost - dt);
            a.progressTimer += dt;
            if (a.progressTimer >= 0.5) {
              const moved = Math.hypot(a.x - a.anchorX, a.y - a.anchorY);
              if (moved > 8) {
                a.stuckTime = 0;
              } else {
                a.stuckTime += a.progressTimer;
                if (a.stuckTime > 0.85) {
                  a.avoidSide = a.avoidSide === 1 ? -1 : 1;
                  a.unstuckBoost = 0.75;
                  // Add a clean perpendicular sidestep to slip past other visitors or corners
                  a.vx += -dirY * a.avoidSide * 0.65;
                  a.vy += dirX * a.avoidSide * 0.65;
                }
                if (a.stuckTime > 2.4) {
                  if (a.stage === 'toAttraction') a.stage = 'toExit';
                  else if (a.stage === 'toDoor') a.wantsAttraction = false;
                }
                if (a.stuckTime > 4.2) {
                  agents[i] = makeAgent(false);
                  continue;
                }
              }
              a.anchorX = a.x;
              a.anchorY = a.y;
              a.progressTimer = 0;
            }

            const distToAtt = Math.hypot(att.x - a.x, att.y - a.y);
            let sensoryPause = 0;
            if (distToAtt < 86 && (p.showSound || p.showLight || p.showHaptics) && a.unstuckBoost <= 0) {
              const calmEngage = 0.22 + (lightNorm * 0.16 + hapticNorm * 0.2);
              desiredVx *= 1 - calmEngage * 0.34;
              desiredVy *= 1 - calmEngage * 0.34;
              sensoryPause = Math.max(0, (86 - distToAtt) / 86) * soundNorm * 0.65;
            }

            // Light surface buffer near physical edges so shoulders keep comfortable clearance
            let obsX = 0;
            let obsY = 0;
            const steerMargin = 14;
            for (let k = 0; k < venueObstacles.length; k++) {
              const b = venueObstacles[k];
              const closestX = Math.max(b.x1, Math.min(b.x2, a.x));
              const closestY = Math.max(b.y1, Math.min(b.y2, a.y));
              const rx = a.x - closestX;
              const ry = a.y - closestY;
              const dSq = rx * rx + ry * ry;
              if (dSq > 0.001 && dSq < steerMargin * steerMargin) {
                const d = Math.sqrt(dSq);
                const push = (steerMargin - d) / steerMargin;
                obsX += (rx / d) * push * 0.95;
                obsY += (ry / d) * push * 0.95;
              }
            }

            // Full all-pairs crowd separation (temporarily relaxed during unstuck recovery so knots untangle fast)
            let sepX = 0;
            let sepY = 0;
            const checkR = a.unstuckBoost > 0 ? 12 : 19;
            const checkRSq = checkR * checkR;
            const sepWeight = a.unstuckBoost > 0 ? 0.38 : 0.85;
            for (let j = 0; j < agents.length; j++) {
              if (i === j) continue;
              const b = agents[j];
              const ox = a.x - b.x;
              const oy = a.y - b.y;
              const dSq = ox * ox + oy * oy;
              if (dSq > 0.01 && dSq < checkRSq) {
                const d = Math.sqrt(dSq);
                const push = (checkR - d) / checkR;
                sepX += (ox / d) * push * sepWeight;
                sepY += (oy / d) * push * sepWeight;
              }
            }

            a.vx = a.vx * 0.76 + (desiredVx + sepX + obsX) * 0.24;
            a.vy = a.vy * 0.76 + (desiredVy + sepY + obsY) * 0.24;
            const vMag = Math.hypot(a.vx, a.vy);
            const maxV = a.speed * (a.unstuckBoost > 0 ? 1.55 : 1.32);
            if (vMag > maxV) {
              const s = maxV / vMag;
              a.vx *= s;
              a.vy *= s;
            }
            a.x += a.vx * stepFactor;
            a.y += a.vy * stepFactor;

            // Central wall constraint outside opening
            if (Math.abs(a.x - WALL_X) < 8 && (a.y < gapTopPx || a.y > gapBottomPx)) {
              a.x = a.x < WALL_X ? WALL_X - 8 : WALL_X + 8;
              a.y += (CENTER_Y - a.y) * 0.06;
            }

            // Cleanly route around privacy sanctuary zone along nearest edge
            if (
              a.x > priv.x - 4 &&
              a.x < priv.x + priv.w + 4 &&
              a.y > priv.y - 4 &&
              a.y < priv.y + priv.h + 4
            ) {
              const pL = a.x - (priv.x - 4);
              const pR = priv.x + priv.w + 4 - a.x;
              const pT = a.y - (priv.y - 4);
              const pB = priv.y + priv.h + 4 - a.y;
              const pm = Math.min(pL, pR, pT, pB);
              if (pm === pT) a.y = priv.y - 4.5;
              else if (pm === pB) a.y = priv.y + priv.h + 4.5;
              else if (pm === pL) a.x = priv.x - 4.5;
              else a.x = priv.x + priv.w + 4.5;
            }

            // Hard projection: guarantee nobody ever walks through fencing, enclosures, benches, displays, or kiosks
            pushOutOfObstacles(a);

            a.x = Math.max(LEFT_WALL + 10, Math.min(RIGHT_WALL - 10, a.x));
            a.y = Math.max(WALL_TOP + 10, Math.min(WALL_BOTTOM - 10, a.y));
            a.stalled = sensoryPause;

            // Smooth heading rotation along actual movement direction
            const curSpeed = Math.hypot(a.vx, a.vy);
            if (curSpeed > 0.04) {
              const targetHeading = Math.atan2(a.vx, a.vy);
              const turnRate = 1 - Math.exp(-8.5 * dt);
              a.heading += wrapAngleDiff(a.heading, targetHeading) * turnRate;
            }

            // Advance procedural walk cycle proportional to actual stride velocity
            a.walkPhase += dt * (1.2 + curSpeed * 9.8);
          }

          // Compute live walk kinematics (shrinks smoothly when stalled)
          const liveSpeed = p.isPlaying ? Math.hypot(a.vx, a.vy) : 0;
          const strideAmp = clamp01(liveSpeed / 0.92);
          const legSwing = Math.sin(a.walkPhase) * 0.56 * strideAmp;
          const armSwing = Math.sin(a.walkPhase) * 0.44 * strideAmp;
          const hipBob = (Math.cos(a.walkPhase * 2) * 0.5 + 0.5) * 0.018 * strideAmp;
          const torsoTwist = Math.sin(a.walkPhase) * 0.09 * strideAmp;
          const torsoLean = strideAmp * 0.1;

          // Root transform sits at the hip joint facing a.heading
          _pos.set(toWorldX(a.x), 0.01 + (HIP_Y + hipBob) * a.scaleY, toWorldZ(a.y));
          _euler.set(0, a.heading, 0);
          _quat.setFromEuler(_euler);
          _scl.setScalar(a.scaleY);
          _rootMat.compose(_pos, _quat, _scl);

          // Upper body transform (subtle forward lean + natural counter-twist)
          _pos.set(0, 0, 0);
          _euler.set(torsoLean, torsoTwist, 0);
          _quat.setFromEuler(_euler);
          _scl.set(1, 1, 1);
          _upperMat.compose(_pos, _quat, _scl);
          _upperWorldMat.multiplyMatrices(_rootMat, _upperMat);

          // 1) Torso
          walkerTorsoMesh.setMatrixAt(i, _upperWorldMat);

          // 2) Head seated cleanly above torso
          _pos.set(0, TORSO_H + 0.088, 0.008);
          _euler.set(-torsoLean * 0.45, -torsoTwist * 0.5, 0);
          _quat.setFromEuler(_euler);
          _scl.set(1, 1, 1);
          _partLocalMat.compose(_pos, _quat, _scl);
          _partWorldMat.multiplyMatrices(_upperWorldMat, _partLocalMat);
          walkerHeadMesh.setMatrixAt(i, _partWorldMat);

          // 3) Left & Right Legs (pivoted at hip)
          _pos.set(-0.042, 0.004, 0);
          _euler.set(legSwing, 0, 0);
          _quat.setFromEuler(_euler);
          _scl.set(1, 1, 1);
          _partLocalMat.compose(_pos, _quat, _scl);
          _partWorldMat.multiplyMatrices(_rootMat, _partLocalMat);
          walkerLegMesh.setMatrixAt(i * 2, _partWorldMat);

          _pos.set(0.042, 0.004, 0);
          _euler.set(-legSwing, 0, 0);
          _quat.setFromEuler(_euler);
          _partLocalMat.compose(_pos, _quat, _scl);
          _partWorldMat.multiplyMatrices(_rootMat, _partLocalMat);
          walkerLegMesh.setMatrixAt(i * 2 + 1, _partWorldMat);

          // 4) Left & Right Arms + matching skin-toned hands (pivoted at shoulder)
          _pos.set(-0.094, TORSO_H - 0.032, 0);
          _euler.set(-armSwing, 0, -0.1);
          _quat.setFromEuler(_euler);
          _partLocalMat.compose(_pos, _quat, _scl);
          _partWorldMat.multiplyMatrices(_upperWorldMat, _partLocalMat);
          walkerArmMesh.setMatrixAt(i * 2, _partWorldMat);
          walkerHandMesh.setMatrixAt(i * 2, _partWorldMat);

          _pos.set(0.094, TORSO_H - 0.032, 0);
          _euler.set(armSwing, 0, 0.1);
          _quat.setFromEuler(_euler);
          _partLocalMat.compose(_pos, _quat, _scl);
          _partWorldMat.multiplyMatrices(_upperWorldMat, _partLocalMat);
          walkerArmMesh.setMatrixAt(i * 2 + 1, _partWorldMat);
          walkerHandMesh.setMatrixAt(i * 2 + 1, _partWorldMat);

          // 5) Optional skirt/dress for women visitors (anchored at hip root)
          if (a.isWoman) {
            _pos.set(0, 0, 0);
            _euler.set(torsoLean * 0.2, 0, 0);
            _quat.setFromEuler(_euler);
            _scl.set(1, 1, 1);
            _partLocalMat.compose(_pos, _quat, _scl);
            _partWorldMat.multiplyMatrices(_rootMat, _partLocalMat);
            walkerSkirtMesh.setMatrixAt(i, _partWorldMat);
          } else {
            _pos.set(0, -10, 0);
            _euler.set(0, 0, 0);
            _quat.setFromEuler(_euler);
            _scl.set(0, 0, 0);
            _partWorldMat.compose(_pos, _quat, _scl);
            walkerSkirtMesh.setMatrixAt(i, _partWorldMat);
          }

          // 6) Hairstyles anchored relative to head center
          _pos.set(0, TORSO_H + 0.088, 0.008);
          _euler.set(-torsoLean * 0.45, -torsoTwist * 0.5, 0);
          _quat.setFromEuler(_euler);
          _scl.set(1, 1, 1);
          _partLocalMat.compose(_pos, _quat, _scl);
          const _headBase = _partWorldMat.multiplyMatrices(_upperWorldMat, _partLocalMat);

          if (a.hairStyle !== 'none') {
            _pos.set(0, 0.008, -0.004);
            _euler.set(-0.22, 0, 0);
            _quat.setFromEuler(_euler);
            _scl.set(1, 1, 1);
            _partLocalMat.compose(_pos, _quat, _scl);
            _upperMat.multiplyMatrices(_headBase, _partLocalMat);
            walkerShortHairMesh.setMatrixAt(i, _upperMat);
          } else {
            _pos.set(0, -10, 0);
            _euler.set(0, 0, 0);
            _quat.setFromEuler(_euler);
            _scl.set(0, 0, 0);
            _upperMat.compose(_pos, _quat, _scl);
            walkerShortHairMesh.setMatrixAt(i, _upperMat);
          }

          if (a.hairStyle === 'bob') {
            walkerLongHairMesh.setMatrixAt(i, _headBase);
          } else {
            _pos.set(0, -10, 0);
            _euler.set(0, 0, 0);
            _quat.setFromEuler(_euler);
            _scl.set(0, 0, 0);
            _upperMat.compose(_pos, _quat, _scl);
            walkerLongHairMesh.setMatrixAt(i, _upperMat);
          }

          if (a.hairStyle === 'bun') {
            walkerBunMesh.setMatrixAt(i, _headBase);
          } else {
            _pos.set(0, -10, 0);
            _euler.set(0, 0, 0);
            _quat.setFromEuler(_euler);
            _scl.set(0, 0, 0);
            _upperMat.compose(_pos, _quat, _scl);
            walkerBunMesh.setMatrixAt(i, _upperMat);
          }

          // Colour shift on clothing only when paused/engaged; keep natural skin & hair consistent
          const jamMix = clamp01((a.stalled - 0.28) * 1.45);
          const coatBase = _walkerPalette[a.coatTone % _walkerPalette.length];
          const skinColor = _skinPalette[a.skinTone];
          const hairColor = _hairPalette[a.hairTone];

          _color.copy(coatBase).lerp(_colPinJam, jamMix);
          walkerTorsoMesh.setColorAt(i, _color);
          walkerArmMesh.setColorAt(i * 2, _color);
          walkerArmMesh.setColorAt(i * 2 + 1, _color);
          walkerSkirtMesh.setColorAt(i, _color);

          walkerHeadMesh.setColorAt(i, skinColor);
          walkerHandMesh.setColorAt(i * 2, skinColor);
          walkerHandMesh.setColorAt(i * 2 + 1, skinColor);

          walkerShortHairMesh.setColorAt(i, hairColor);
          walkerLongHairMesh.setColorAt(i, hairColor);
          walkerBunMesh.setColorAt(i, hairColor);

          _color.copy(_colLegBase).lerp(_colLegJam, jamMix * 0.72);
          walkerLegMesh.setColorAt(i * 2, _color);
          walkerLegMesh.setColorAt(i * 2 + 1, _color);
        }

        // Hide unused instances cleanly beneath the plinth
        _pos.set(0, -10, 0);
        _euler.set(0, 0, 0);
        _quat.setFromEuler(_euler);
        _scl.set(0, 0, 0);
        _rootMat.compose(_pos, _quat, _scl);
        for (let i = agents.length; i < MAX_AGENTS; i++) {
          walkerHeadMesh.setMatrixAt(i, _rootMat);
          walkerTorsoMesh.setMatrixAt(i, _rootMat);
          walkerSkirtMesh.setMatrixAt(i, _rootMat);
          walkerShortHairMesh.setMatrixAt(i, _rootMat);
          walkerLongHairMesh.setMatrixAt(i, _rootMat);
          walkerBunMesh.setMatrixAt(i, _rootMat);
          walkerLegMesh.setMatrixAt(i * 2, _rootMat);
          walkerLegMesh.setMatrixAt(i * 2 + 1, _rootMat);
          walkerArmMesh.setMatrixAt(i * 2, _rootMat);
          walkerArmMesh.setMatrixAt(i * 2 + 1, _rootMat);
          walkerHandMesh.setMatrixAt(i * 2, _rootMat);
          walkerHandMesh.setMatrixAt(i * 2 + 1, _rootMat);
        }

        for (const m of walkerMeshes) {
          m.instanceMatrix.needsUpdate = true;
          if (m.instanceColor) m.instanceColor.needsUpdate = true;
        }
      }

      // Update Haptics tactile floor pad grid (pulses with hapticLevel + nearby visitor footsteps)
      hapticPadMesh.visible = smoothHapticMix > 0.02;
      if (hapticPadMesh.visible) {
        const pulseSpeed = 2.6 + hapticNorm * 3.8;
        for (let k = 0; k < hapticPads.length; k++) {
          const pad = hapticPads[k];
          const px = pad.isAtt ? attWX + pad.localX : doorWX - 0.2 + pad.localX;
          const pz = pad.isAtt ? attWZ + pad.localZ : doorWZ + pad.localZ;

          let footstep = 0;
          for (let ai = 0; ai < agents.length; ai++) {
            const ag = agents[ai];
            const dSq = (toWorldX(ag.x) - px) ** 2 + (toWorldZ(ag.y) - pz) ** 2;
            if (dSq < 0.72) {
              const hit = 1 - Math.sqrt(dSq) / 0.85;
              if (hit > footstep) footstep = hit;
            }
          }

          const ripple =
            (Math.sin(elapsed * pulseSpeed - Math.hypot(pad.localX, pad.localZ) * 2.4) * 0.5 +
              0.5) *
            hapticNorm *
            0.78;
          const intensity = clamp01(footstep * (0.55 + hapticNorm * 0.85) + ripple);
          const padScaleY = Math.max(0.05, smoothHapticMix * (0.85 + intensity * 3.6));
          const padScaleXZ = 0.92 + intensity * 0.32;

          _pos.set(px, 0.02 + padScaleY * 0.022, pz);
          _euler.set(0, 0, 0);
          _quat.setFromEuler(_euler);
          _scl.set(padScaleXZ, padScaleY, padScaleXZ);
          _rootMat.compose(_pos, _quat, _scl);
          hapticPadMesh.setMatrixAt(k, _rootMat);

          // Harmonious sage-mint -> vibrant emerald -> deep botanical emerald
          if (intensity < 0.55) {
            _color.copy(_colPadIdle).lerp(_colPadActive, intensity / 0.55);
          } else {
            _color.copy(_colPadActive).lerp(_colPadPeak, (intensity - 0.55) / 0.45);
          }
          hapticPadMesh.setColorAt(k, _color);
        }
        hapticPadMesh.instanceMatrix.needsUpdate = true;
        if (hapticPadMesh.instanceColor) hapticPadMesh.instanceColor.needsUpdate = true;
      }

      // Animate venue-specific details (zoo animals, museum sculpture totem)
      if (updateVenueProps) {
        updateVenueProps(elapsed);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('dblclick', onDoubleClick);
      controls.dispose();
      clearTypology();
      for (const d of baseDisposables) d.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
      rebuildTypologyRef.current = null;
    };
  }, []);

  return (
    <div
      className={`relative w-full bg-[#F7F7F5] ${
        compact ? 'h-[310px] sm:h-[360px]' : 'h-[400px] sm:h-[460px]'
      }`}
    >
      <div
        ref={mountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        role="img"
        aria-label={`${typology.name} isometric 3D sensory interface simulation showing sound (${soundLevel} dB), light (${lightLevel}%), haptics (${hapticLevel}%), and unsensed consent boundaries`}
      />
      <span className="pointer-events-none absolute bottom-3 right-4 font-mono text-[10px] tracking-[0.02em] text-[#6B6B65]">
        {compact ? 'Drag to tilt' : 'Drag to tilt · Scroll to zoom · Double-click to reset view'}
      </span>
    </div>
  );
}
