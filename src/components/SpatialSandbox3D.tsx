import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { FloorZone, FloorplanTypology, SensorNode } from '../data/siteData';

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
const _colKeyCool = new THREE.Color('#EEF3FF');
const _colKeyWarm = new THREE.Color('#FFE4BE');
const _colLightBeamCalm = new THREE.Color('#C8DCFF');
const _colLightBeamWarm = new THREE.Color('#FFD29D');
const _colPadIdle = new THREE.Color('#D5D5CD');
const _colPadActive = new THREE.Color('#002FA7');
const _colPadPeak = new THREE.Color('#FF4500');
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
  stage: 'toDoor' | 'toAttraction' | 'toExit';
  targetOffset: number;
  wantsAttraction: boolean;
  stalled: number;
  scaleY: number;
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
    controls.enableZoom = false; // keep vertical page scrolling completely natural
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

    // Soft radial ambient light pool texture used by both focal & threshold light cues
    const pinchGlowCanvas = document.createElement('canvas');
    pinchGlowCanvas.width = 256;
    pinchGlowCanvas.height = 256;
    const pCtx = pinchGlowCanvas.getContext('2d');
    if (pCtx) {
      const g = pCtx.createRadialGradient(128, 128, 8, 128, 128, 124);
      g.addColorStop(0, 'rgba(255, 224, 178, 0.62)');
      g.addColorStop(0.45, 'rgba(255, 198, 132, 0.28)');
      g.addColorStop(0.75, 'rgba(130, 170, 255, 0.12)');
      g.addColorStop(1, 'rgba(130, 170, 255, 0)');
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
    const pinchGlowGeo = new THREE.PlaneGeometry(5.6, 4.8);
    const pinchGlow = new THREE.Mesh(pinchGlowGeo, pinchGlowMat);
    pinchGlow.rotation.x = -Math.PI / 2;
    pinchGlow.position.set(toWorldX(WALL_X - 18), 0.024, toWorldZ(CENTER_Y));
    pinchGlow.renderOrder = 1;
    scene.add(pinchGlow);

    const attLightPoolMat = new THREE.MeshBasicMaterial({
      map: pinchGlowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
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

    // Subtle open-ended luminous light cones hovering over threshold and focal pedestal
    const lightConeGeo = new THREE.CylinderGeometry(0.45, 2.35, 3.6, 28, 1, true);
    const lightConeMatDoor = new THREE.MeshBasicMaterial({
      color: '#FFD29D',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const lightConeMatAtt = new THREE.MeshBasicMaterial({
      color: '#C8DCFF',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const lightConeDoor = new THREE.Mesh(lightConeGeo, lightConeMatDoor);
    lightConeDoor.position.set(toWorldX(WALL_X - 18), 1.82, toWorldZ(CENTER_Y));
    lightConeDoor.renderOrder = 4;
    scene.add(lightConeDoor);

    const lightConeAtt = new THREE.Mesh(lightConeGeo, lightConeMatAtt);
    lightConeAtt.position.set(
      toWorldX(propsRef.current.typology.secondaryAttraction.x),
      1.82,
      toWorldZ(propsRef.current.typology.secondaryAttraction.y)
    );
    lightConeAtt.renderOrder = 4;
    scene.add(lightConeAtt);

    // -----------------------------------------------------------------------
    // Sound Layer: Concentric Acoustic Ripple Rings (2 emitters x 4 rings)
    // -----------------------------------------------------------------------
    const SOUND_RINGS_PER_ORIGIN = 4;
    const soundRingGeo = new THREE.RingGeometry(0.88, 1.0, 48);
    soundRingGeo.rotateX(-Math.PI / 2);
    const soundRings: Array<{
      mesh: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      origin: 'door' | 'att';
      phaseOffset: number;
    }> = [];
    for (const origin of ['door', 'att'] as const) {
      for (let k = 0; k < SOUND_RINGS_PER_ORIGIN; k++) {
        const sMat = new THREE.MeshBasicMaterial({
          color: '#002FA7',
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        });
        const sMesh = new THREE.Mesh(soundRingGeo, sMat);
        sMesh.position.y = 0.056 + k * 0.004;
        sMesh.renderOrder = 5;
        scene.add(sMesh);
        soundRings.push({
          mesh: sMesh,
          mat: sMat,
          origin,
          phaseOffset: k / SOUND_RINGS_PER_ORIGIN,
        });
        baseDisposables.push(sMat);
      }
    }

    // -----------------------------------------------------------------------
    // Haptics Layer: Tactile Floor Pad Grid (InstancedMesh around threshold & pedestal)
    // -----------------------------------------------------------------------
    const HAPTIC_GRID_DOOR_COLS = 5;
    const HAPTIC_GRID_DOOR_ROWS = 7;
    const HAPTIC_GRID_ATT_COLS = 5;
    const HAPTIC_GRID_ATT_ROWS = 5;
    const HAPTIC_COUNT =
      HAPTIC_GRID_DOOR_COLS * HAPTIC_GRID_DOOR_ROWS +
      HAPTIC_GRID_ATT_COLS * HAPTIC_GRID_ATT_ROWS;
    const hapticPadGeo = new THREE.BoxGeometry(0.46, 0.036, 0.46);
    const hapticPadMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.42,
      metalness: 0.14,
    });
    const hapticPadMesh = new THREE.InstancedMesh(hapticPadGeo, hapticPadMat, HAPTIC_COUNT);
    hapticPadMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    hapticPadMesh.frustumCulled = false;
    hapticPadMesh.renderOrder = 1;
    scene.add(hapticPadMesh);

    const hapticPads: Array<{ wx: number; wz: number; isAtt: boolean; localX: number; localZ: number }> = [];
    for (let cx = 0; cx < HAPTIC_GRID_DOOR_COLS; cx++) {
      for (let rz = 0; rz < HAPTIC_GRID_DOOR_ROWS; rz++) {
        const lx = (cx - (HAPTIC_GRID_DOOR_COLS - 1) / 2) * 0.62;
        const lz = (rz - (HAPTIC_GRID_DOOR_ROWS - 1) / 2) * 0.62;
        hapticPads.push({
          wx: toWorldX(WALL_X - 28) + lx,
          wz: toWorldZ(CENTER_Y) + lz,
          isAtt: false,
          localX: lx,
          localZ: lz,
        });
      }
    }
    for (let cx = 0; cx < HAPTIC_GRID_ATT_COLS; cx++) {
      for (let rz = 0; rz < HAPTIC_GRID_ATT_ROWS; rz++) {
        const lx = (cx - (HAPTIC_GRID_ATT_COLS - 1) / 2) * 0.62;
        const lz = (rz - (HAPTIC_GRID_ATT_ROWS - 1) / 2) * 0.62;
        hapticPads.push({
          wx: toWorldX(propsRef.current.typology.secondaryAttraction.x) + lx,
          wz: toWorldZ(propsRef.current.typology.secondaryAttraction.y) + lz,
          isAtt: true,
          localX: lx,
          localZ: lz,
        });
      }
    }

    baseDisposables.push(
      pinchGlowTex,
      pinchGlowMat,
      pinchGlowGeo,
      attLightPoolMat,
      lightConeGeo,
      lightConeMatDoor,
      lightConeMatAtt,
      soundRingGeo,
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

    const walkerHeadMesh = new THREE.InstancedMesh(headGeo, walkerHeadMat, MAX_AGENTS);
    const walkerTorsoMesh = new THREE.InstancedMesh(torsoGeo, walkerTorsoMat, MAX_AGENTS);
    const walkerLegMesh = new THREE.InstancedMesh(legGeo, walkerLegMat, MAX_AGENTS * 2);
    const walkerArmMesh = new THREE.InstancedMesh(armGeo, walkerTorsoMat, MAX_AGENTS * 2);
    const walkerHandMesh = new THREE.InstancedMesh(handGeo, walkerHeadMat, MAX_AGENTS * 2);

    const walkerMeshes = [
      walkerHeadMesh,
      walkerTorsoMesh,
      walkerLegMesh,
      walkerArmMesh,
      walkerHandMesh,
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
      walkerHeadMat,
      walkerTorsoMat,
      walkerLegMat
    );

    // Initialize instance colors once so Three.js creates instanceColor buffers cleanly
    for (let i = 0; i < MAX_AGENTS; i++) {
      const skin = _skinPalette[i % _skinPalette.length];
      walkerHeadMesh.setColorAt(i, skin);
      walkerHandMesh.setColorAt(i * 2, skin);
      walkerHandMesh.setColorAt(i * 2 + 1, skin);
      walkerTorsoMesh.setColorAt(i, _walkerPalette[i % _walkerPalette.length]);
      walkerLegMesh.setColorAt(i * 2, _colLegBase);
      walkerLegMesh.setColorAt(i * 2 + 1, _colLegBase);
      walkerArmMesh.setColorAt(i * 2, _walkerPalette[i % _walkerPalette.length]);
      walkerArmMesh.setColorAt(i * 2 + 1, _walkerPalette[i % _walkerPalette.length]);
    }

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
    };

    const buildTypology = (t: FloorplanTypology) => {
      clearTypology();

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
    const agents: Agent[] = [];
    const makeAgent = (randomPos: boolean): Agent => {
      const t = propsRef.current.typology;
      const startX = randomPos
        ? LEFT_WALL + 22 + Math.random() * (RIGHT_WALL - LEFT_WALL - 44)
        : t.entrancePoint.x + (Math.random() - 0.5) * 42;
      const startY = randomPos
        ? WALL_TOP + 22 + Math.random() * (WALL_BOTTOM - WALL_TOP - 44)
        : t.entrancePoint.y - Math.random() * 18;
      const stage: Agent['stage'] =
        startX > WALL_X + 20 ? (Math.random() > 0.45 ? 'toAttraction' : 'toExit') : 'toDoor';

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
        stage,
        targetOffset: (Math.random() - 0.5) * 0.76,
        wantsAttraction: Math.random() > 0.35,
        stalled: 0,
        scaleY: 0.88 + Math.random() * 0.22,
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

    // Update the dynamic liquid sensory field driven by sound, light, and haptics
    const updateFluidSurface = (
      timeSec: number,
      soundNorm: number,
      lightNorm: number,
      hapticNorm: number,
      soundVis: number,
      lightVis: number,
      hapticVis: number,
      t: FloorplanTypology
    ) => {
      const sensoryVis = Math.max(soundVis * 0.9, lightVis * 0.65, hapticVis * 0.72);
      fluidMesh.visible = sensoryVis > 0.02;
      fluidWire.visible = sensoryVis > 0.02;
      if (sensoryVis <= 0.02) return;

      const doorX = toWorldX(WALL_X - 18);
      const doorZ = toWorldZ(CENTER_Y);
      const attX = toWorldX(t.secondaryAttraction.x);
      const attZ = toWorldZ(t.secondaryAttraction.y);
      const entX = toWorldX(t.entrancePoint.x + 12);
      const entZ = toWorldZ(t.entrancePoint.y - 26);

      const combinedStimulus = clamp01(
        (soundNorm * soundVis + lightNorm * lightVis * 0.75 + hapticNorm * hapticVis * 0.85) / 1.8
      );
      const doorAmp = (0.12 + combinedStimulus * 0.52) * sensoryVis;
      const attAmp = (0.18 + (soundNorm * soundVis * 0.45 + lightNorm * lightVis * 0.35 + hapticNorm * hapticVis * 0.35)) * sensoryVis;
      const entAmp = (0.06 + lightNorm * lightVis * 0.18) * sensoryVis;
      const waveSpeed = 1.6 + soundNorm * 2.4;

      const cols = fluidGeo.attributes.color as THREE.BufferAttribute;

      for (let i = 0; i < fluidCount; i++) {
        const vx = fluidPos.getX(i);
        const vz = fluidPos.getZ(i);

        const rDoor = Math.hypot(vx - doorX, vz - doorZ);
        const hDoor = doorAmp * Math.exp(-(rDoor * rDoor) / (3.2 + combinedStimulus * 2.2));

        const rAtt = Math.hypot(vx - attX, vz - attZ);
        const hAtt = attAmp * Math.exp(-(rAtt * rAtt) / 3.0);

        const rEnt = Math.hypot(vx - entX, vz - entZ);
        const hEnt = entAmp * Math.exp(-(rEnt * rEnt) / 2.2);

        const baseH = hDoor + hAtt + hEnt;

        // Acoustic concentric ripples modulated by sound level
        const acousticRipple =
          soundVis *
          (Math.sin(rAtt * 3.1 - timeSec * waveSpeed) * Math.exp(-rAtt * 0.32) +
            Math.sin(rDoor * 2.8 - timeSec * waveSpeed * 0.9) * Math.exp(-rDoor * 0.34)) *
          (0.025 + soundNorm * 0.085);

        // Subtle tactile grid shimmer modulated by haptics
        const tactileWave =
          hapticVis *
          Math.sin(vx * 2.6 + timeSec * 1.4) *
          Math.cos(vz * 2.6 - timeSec * 1.2) *
          hapticNorm *
          0.022 *
          clamp01(baseH * 2.0);

        const h = Math.max(0, baseH + acousticRipple + tactileWave);
        fluidPos.setY(i, h);

        // Colour blend across Klein Blue -> Blossom Pink -> Signal Orange
        const tone = clamp01((h / 0.85) * 0.88 + combinedStimulus * 0.25 * clamp01(baseH * 2.1));
        blendLiquidColor(tone, _color);
        cols.setXYZ(i, _color.r, _color.g, _color.b);
      }

      fluidPos.needsUpdate = true;
      cols.needsUpdate = true;
      fluidGeo.computeVertexNormals();

      fluidMat.opacity = 0.16 + sensoryVis * (0.28 + combinedStimulus * 0.2);
      fluidWireMat.opacity = sensoryVis * 0.08;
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

      // Update Sound concentric ripple rings
      for (const sr of soundRings) {
        sr.mesh.visible = smoothSoundMix > 0.02;
        if (!sr.mesh.visible) continue;
        const speed = 0.28 + soundNorm * 0.42;
        const cycle = (elapsed * speed + sr.phaseOffset) % 1;
        const maxR = (sr.origin === 'att' ? 2.6 : 2.3) + soundNorm * 1.65;
        const radius = 0.36 + cycle * maxR;
        const ox = sr.origin === 'att' ? attWX : doorWX;
        const oz = sr.origin === 'att' ? attWZ : doorWZ;
        sr.mesh.position.set(ox, 0.056 + sr.phaseOffset * 0.01, oz);
        sr.mesh.scale.set(radius, radius, 1);
        blendLiquidColor(clamp01(soundNorm * 0.85 + 0.08), _color);
        sr.mat.color.copy(_color);
        sr.mat.opacity = smoothSoundMix * (1 - cycle) * (0.28 + soundNorm * 0.48);
      }

      // Update Light pools, overhead luminous cones & key light warmth/intensity
      const lightVis = smoothLightMix > 0.02;
      pinchGlow.visible = lightVis;
      attLightPool.visible = lightVis;
      lightConeDoor.visible = lightVis;
      lightConeAtt.visible = lightVis;
      if (lightVis) {
        const poolScale = 0.72 + lightNorm * 0.65;
        pinchGlow.position.set(doorWX, 0.024, doorWZ);
        pinchGlow.scale.set(poolScale, poolScale, 1);
        pinchGlowMat.opacity = smoothLightMix * (0.22 + lightNorm * 0.62);

        attLightPool.position.set(attWX, 0.024, attWZ);
        attLightPool.scale.set(poolScale * 1.05, poolScale * 1.05, 1);
        attLightPoolMat.opacity = smoothLightMix * (0.25 + lightNorm * 0.65);

        const coneScale = 0.78 + lightNorm * 0.34;
        lightConeDoor.position.set(doorWX, 1.82, doorWZ);
        lightConeDoor.scale.set(coneScale, 1, coneScale);
        lightConeMatDoor.color.copy(_colLightBeamCalm).lerp(_colLightBeamWarm, lightNorm);
        lightConeMatDoor.opacity = smoothLightMix * (0.06 + lightNorm * 0.16);

        lightConeAtt.position.set(attWX, 1.82, attWZ);
        lightConeAtt.scale.set(coneScale * 1.05, 1, coneScale * 1.05);
        lightConeMatAtt.color.copy(_colLightBeamCalm).lerp(_colLightBeamWarm, lightNorm * 0.85);
        lightConeMatAtt.opacity = smoothLightMix * (0.07 + lightNorm * 0.18);

        keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, 1.32 + lightNorm * 0.92, 6, dt);
        keyLight.color.copy(_colKeyCool).lerp(_colKeyWarm, lightNorm * 0.9);
      } else {
        keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, 1.72, 6, dt);
        keyLight.color.copy(_colKeyWarm).lerp(_colKeyCool, 0.3);
      }

      // Update Privacy sanctuary volume height & opacity
      if (privacyBlockMesh && privacyEdgesMesh) {
        const privScaleY = 0.05 + smoothSensingMix * 0.95;
        privacyBlockMesh.scale.set(1, privScaleY, 1);
        privacyBlockMesh.position.y = 0.36 * privScaleY;
        privacyEdgesMesh.scale.set(1, privScaleY, 1);
        privacyEdgesMesh.position.y = privacyBlockMesh.position.y;
        const pMat = privacyBlockMesh.material as THREE.MeshPhysicalMaterial;
        const eMat = privacyEdgesMesh.material as THREE.LineBasicMaterial;
        pMat.opacity = 0.04 + smoothSensingMix * 0.16;
        eMat.opacity = 0.18 + smoothSensingMix * 0.58;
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
            let tx = WALL_X;
            let ty = CENTER_Y + a.targetOffset * Math.max(12, smoothGapPx * 0.7);

            if (a.stage === 'toDoor') {
              tx = WALL_X + 18;
              ty = Math.max(
                gapTopPx,
                Math.min(gapBottomPx, CENTER_Y + a.targetOffset * (smoothGapPx * 0.7))
              );
              if (a.x > WALL_X + 12) {
                a.stage = a.wantsAttraction ? 'toAttraction' : 'toExit';
              }
            } else if (a.stage === 'toAttraction') {
              tx = att.x + Math.sin(i * 1.7) * 34;
              ty = att.y + Math.cos(i * 1.3) * 28;
              if (Math.hypot(tx - a.x, ty - a.y) < 38) {
                a.stage = 'toExit';
              }
            } else {
              tx = exit.x + a.targetOffset * 20;
              ty = exit.y;
              if (Math.hypot(tx - a.x, ty - a.y) < 22) {
                agents[i] = makeAgent(false);
                continue;
              }
            }

            const dx = tx - a.x;
            const dy = ty - a.y;
            const dist = Math.hypot(dx, dy) || 1;
            let desiredVx = (dx / dist) * a.speed;
            let desiredVy = (dy / dist) * a.speed;

            const distToAtt = Math.hypot(att.x - a.x, att.y - a.y);
            let sensoryPause = 0;
            if (distToAtt < 86 && (p.showSound || p.showLight || p.showHaptics)) {
              const calmEngage = 0.25 + (lightNorm * 0.2 + hapticNorm * 0.25);
              desiredVx *= 1 - calmEngage * 0.42;
              desiredVy *= 1 - calmEngage * 0.42;
              sensoryPause = Math.max(0, (86 - distToAtt) / 86) * soundNorm * 0.65;
            }

            let sepX = 0;
            let sepY = 0;
            const checkR = 18;
            for (let j = Math.max(0, i - 18); j < Math.min(agents.length, i + 18); j++) {
              if (i === j) continue;
              const b = agents[j];
              const ox = a.x - b.x;
              const oy = a.y - b.y;
              const dSq = ox * ox + oy * oy;
              if (dSq > 0.1 && dSq < checkR * checkR) {
                const d = Math.sqrt(dSq);
                const push = (checkR - d) / checkR;
                sepX += (ox / d) * push * 0.58;
                sepY += (oy / d) * push * 0.58;
              }
            }

            a.vx = a.vx * 0.8 + (desiredVx + sepX) * 0.2;
            a.vy = a.vy * 0.8 + (desiredVy + sepY) * 0.2;
            a.x += a.vx * stepFactor;
            a.y += a.vy * stepFactor;

            // Central wall constraint outside opening
            if (Math.abs(a.x - WALL_X) < 8 && (a.y < gapTopPx || a.y > gapBottomPx)) {
              a.x = a.x < WALL_X ? WALL_X - 8 : WALL_X + 8;
              a.y += (CENTER_Y - a.y) * 0.04;
            }

            // Softly route around privacy sanctuary zone
            if (
              a.x > priv.x - 4 &&
              a.x < priv.x + priv.w + 4 &&
              a.y > priv.y - 4 &&
              a.y < priv.y + priv.h + 4
            ) {
              a.y += a.y > priv.y + priv.h / 2 ? 1.3 : -1.3;
            }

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

          // Color shift on clothing only when stalled; keep natural skin tones consistent
          const jamMix = clamp01((a.stalled - 0.28) * 1.45);
          const coatBase = _walkerPalette[a.coatTone];
          const skinColor = _skinPalette[a.skinTone];

          _color.copy(coatBase).lerp(_colPinJam, jamMix);
          walkerTorsoMesh.setColorAt(i, _color);
          walkerArmMesh.setColorAt(i * 2, _color);
          walkerArmMesh.setColorAt(i * 2 + 1, _color);

          walkerHeadMesh.setColorAt(i, skinColor);
          walkerHandMesh.setColorAt(i * 2, skinColor);
          walkerHandMesh.setColorAt(i * 2 + 1, skinColor);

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
            (Math.sin(elapsed * pulseSpeed - Math.hypot(pad.localX, pad.localZ) * 1.9) * 0.5 +
              0.5) *
            hapticNorm *
            0.55;
          const intensity = clamp01(footstep * (0.45 + hapticNorm * 0.7) + ripple);
          const padScaleY = Math.max(0.05, smoothHapticMix * (0.7 + intensity * 3.2));

          _pos.set(px, 0.02 + padScaleY * 0.018, pz);
          _euler.set(0, 0, 0);
          _quat.setFromEuler(_euler);
          _scl.set(1, padScaleY, 1);
          _rootMat.compose(_pos, _quat, _scl);
          hapticPadMesh.setMatrixAt(k, _rootMat);

          if (intensity < 0.5) {
            _color.copy(_colPadIdle).lerp(_colPadActive, intensity * 2);
          } else {
            _color.copy(_colPadActive).lerp(_colPadPeak, (intensity - 0.5) * 2);
          }
          hapticPadMesh.setColorAt(k, _color);
        }
        hapticPadMesh.instanceMatrix.needsUpdate = true;
        if (hapticPadMesh.instanceColor) hapticPadMesh.instanceColor.needsUpdate = true;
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
        {compact ? 'Drag to tilt' : 'Drag to tilt · Double-click to reset view'}
      </span>
    </div>
  );
}
