import * as THREE from 'three';
import type { TypologyId } from '../data/siteData';

export interface ObstacleBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface VenuePropsBuild {
  group: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
  update: (elapsed: number) => void;
}

/**
 * Exact plan-space (900x460) collision boxes matching every fence, enclosure,
 * bench, plinth, counter, timetable board, gate cabinet, kiosk, and park tree
 * built by buildVenueProps(), padded for comfortable visitor clearance.
 */
export function getVenueObstacles(typologyId: TypologyId): ObstacleBox[] {
  if (typologyId === 'museum') {
    return [
      // West-wall sculpture plinths (center 92,130 & 92,235; 0.56x0.56 world -> +-14 px + 10 pad)
      { x1: 68, y1: 106, x2: 116, y2: 154 },
      { x1: 68, y1: 211, x2: 116, y2: 259 },
      // Viewing benches (240,126 & 595,126)
      { x1: 196, y1: 107, x2: 284, y2: 145 },
      { x1: 549, y1: 107, x2: 641, y2: 145 },
      // Focal sculpture pedestal (755,110; radius 0.52 -> +-26 px + 10 pad)
      { x1: 719, y1: 74, x2: 791, y2: 146 },
      // Bookshop / reception counter (808,255; 0.52x1.49 world -> +-13x37 px + 10 pad)
      { x1: 785, y1: 208, x2: 835, y2: 302 },
    ];
  }

  if (typologyId === 'zoo') {
    return [
      // Enclosure 1: Savannah giraffe & deer paddock (160,114; 205x122 px + 10 pad)
      { x1: 47, y1: 43, x2: 273, y2: 185 },
      // Bench 1 tucked against paddock 1 south fence (no narrow gap behind bench)
      { x1: 121, y1: 175, x2: 199, y2: 215 },
      // Enclosure 2: Penguin pond habitat (292,348; 192x104 px + 10 pad)
      { x1: 186, y1: 286, x2: 398, y2: 410 },
      // Enclosure 3: Tortoise garden (588,110; 148x104 px + 10 pad)
      { x1: 504, y1: 48, x2: 672, y2: 172 },
      // Bench 2 tucked against paddock 3 south fence
      { x1: 552, y1: 162, x2: 624, y2: 206 },
      // Focal viewing deck pedestal (745,115; radius 0.52 -> +-26 px + 10 pad)
      { x1: 709, y1: 79, x2: 781, y2: 151 },
      // Park trees around corners & paths
      { x1: 798, y1: 65, x2: 832, y2: 99 },
      { x1: 801, y1: 238, x2: 835, y2: 272 },
      { x1: 389, y1: 65, x2: 423, y2: 99 },
      { x1: 57, y1: 238, x2: 91, y2: 272 },
      { x1: 658, y1: 359, x2: 692, y2: 393 },
      { x1: 482, y1: 356, x2: 514, y2: 388 },
    ];
  }

  // concourse
  return [
    // Departure / timetable board monolith (348,86; 2.1x0.14 world)
    { x1: 286, y1: 72, x2: 410, y2: 100 },
    // Waiting bench rows (132,122; 132,168; 602,196)
    { x1: 83, y1: 103, x2: 181, y2: 141 },
    { x1: 83, y1: 149, x2: 181, y2: 187 },
    { x1: 551, y1: 177, x2: 653, y2: 215 },
    // Ticket gate bank (4 individual cabinets at x=218, y=288/320/352/384; lanes open between)
    { x1: 196, y1: 279, x2: 240, y2: 297 },
    { x1: 196, y1: 311, x2: 240, y2: 329 },
    { x1: 196, y1: 343, x2: 240, y2: 361 },
    { x1: 196, y1: 375, x2: 240, y2: 393 },
    // Focal kiosk-lane pedestal (760,112)
    { x1: 724, y1: 76, x2: 796, y2: 148 },
    // Architectural kiosk pod (795,248; 0.82x1.6 world)
    { x1: 764, y1: 198, x2: 826, y2: 298 },
  ];
}

interface BuildCoords {
  toWorldX: (px: number) => number;
  toWorldZ: (py: number) => number;
  scale: number;
  wallTopPx: number;
  wallBottomPx: number;
  leftWallPx: number;
  rightWallPx: number;
}

function trackMat<T extends THREE.Material>(
  list: Array<{ dispose: () => void }>,
  mat: T
): T {
  list.push(mat);
  return mat;
}

function trackGeo<T extends THREE.BufferGeometry>(
  list: Array<{ dispose: () => void }>,
  geo: T
): T {
  list.push(geo);
  return geo;
}

function addFenceRect(
  parent: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  cx: number,
  cz: number,
  w: number,
  d: number,
  height: number,
  woodMat: THREE.Material,
  openSide?: 'south' | 'none'
): void {
  const postGeo = trackGeo(disposables, new THREE.BoxGeometry(0.06, height, 0.06));
  const railHGeo = trackGeo(disposables, new THREE.BoxGeometry(w, 0.035, 0.03));
  const railVGeo = trackGeo(disposables, new THREE.BoxGeometry(0.03, 0.035, d));

  const postStep = 0.72;
  const cols = Math.max(2, Math.round(w / postStep));
  const rows = Math.max(2, Math.round(d / postStep));

  const placePost = (x: number, z: number) => {
    const p = new THREE.Mesh(postGeo, woodMat);
    p.position.set(x, height / 2, z);
    p.castShadow = true;
    parent.add(p);
  };

  for (let i = 0; i <= cols; i++) {
    const x = cx - w / 2 + (i / cols) * w;
    placePost(x, cz - d / 2);
    if (openSide !== 'south') placePost(x, cz + d / 2);
  }
  for (let j = 1; j < rows; j++) {
    const z = cz - d / 2 + (j / rows) * d;
    placePost(cx - w / 2, z);
    placePost(cx + w / 2, z);
  }

  for (const ry of [height * 0.42, height * 0.82]) {
    const north = new THREE.Mesh(railHGeo, woodMat);
    north.position.set(cx, ry, cz - d / 2);
    parent.add(north);
    if (openSide !== 'south') {
      const south = new THREE.Mesh(railHGeo, woodMat);
      south.position.set(cx, ry, cz + d / 2);
      parent.add(south);
    }
    const west = new THREE.Mesh(railVGeo, woodMat);
    west.position.set(cx - w / 2, ry, cz);
    parent.add(west);
    const east = new THREE.Mesh(railVGeo, woodMat);
    east.position.set(cx + w / 2, ry, cz);
    parent.add(east);
  }
}

function addBench(
  parent: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  x: number,
  z: number,
  rotY: number,
  length: number,
  seatMat: THREE.Material,
  legMat: THREE.Material
): void {
  const g = new THREE.Group();
  const seatGeo = trackGeo(disposables, new THREE.BoxGeometry(length, 0.055, 0.34));
  const legGeo = trackGeo(disposables, new THREE.BoxGeometry(0.06, 0.22, 0.28));

  const seat = new THREE.Mesh(seatGeo, seatMat);
  seat.position.y = 0.23;
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  const l1 = new THREE.Mesh(legGeo, legMat);
  l1.position.set(-length * 0.38, 0.11, 0);
  g.add(l1);
  const l2 = new THREE.Mesh(legGeo, legMat);
  l2.position.set(length * 0.38, 0.11, 0);
  g.add(l2);

  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  parent.add(g);
}

function addParkTree(
  parent: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  x: number,
  z: number,
  scale: number,
  trunkMat: THREE.Material,
  leafMat: THREE.Material
): void {
  const g = new THREE.Group();
  const trunkGeo = trackGeo(disposables, new THREE.CylinderGeometry(0.05, 0.075, 0.62, 7));
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 0.31;
  trunk.castShadow = true;
  g.add(trunk);

  const crownLowGeo = trackGeo(disposables, new THREE.DodecahedronGeometry(0.38, 0));
  crownLowGeo.scale(1.12, 0.78, 1.05);
  const crownLow = new THREE.Mesh(crownLowGeo, leafMat);
  crownLow.position.y = 0.78;
  crownLow.castShadow = true;
  g.add(crownLow);

  const crownTopGeo = trackGeo(disposables, new THREE.DodecahedronGeometry(0.26, 0));
  const crownTop = new THREE.Mesh(crownTopGeo, leafMat);
  crownTop.position.set(0.08, 1.05, -0.04);
  crownTop.castShadow = true;
  g.add(crownTop);

  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  parent.add(g);
}

function createTimetableTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 220;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#14171D';
    ctx.fillRect(0, 0, 512, 220);

    ctx.fillStyle = '#FACC15';
    ctx.fillRect(24, 22, 130, 14);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(390, 22, 96, 12);

    const rows = [
      { code: '#F8FAFC', status: '#10B981', w: 180 },
      { code: '#F8FAFC', status: '#FACC15', w: 215 },
      { code: '#F8FAFC', status: '#10B981', w: 165 },
      { code: '#F8FAFC', status: '#60A5FA', w: 198 },
      { code: '#F8FAFC', status: '#10B981', w: 148 },
    ];
    rows.forEach((r, idx) => {
      const y = 58 + idx * 30;
      ctx.fillStyle = '#1F242E';
      ctx.fillRect(20, y - 4, 472, 22);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(30, y + 2, 48, 10);
      ctx.fillStyle = r.code;
      ctx.fillRect(92, y + 2, r.w, 10);
      ctx.fillStyle = r.status;
      ctx.fillRect(422, y + 2, 56, 10);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildVenueProps(typologyId: TypologyId, c: BuildCoords): VenuePropsBuild {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const updaters: Array<(elapsed: number) => void> = [];

  if (typologyId === 'museum') {
    const plinthMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#EAEAE4', roughness: 0.78, metalness: 0.04 })
    );
    const benchWoodMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#C8B08E', roughness: 0.72, metalness: 0.02 })
    );
    const darkMetalMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#1E1E1C', roughness: 0.42, metalness: 0.4 })
    );
    const frameMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#1A1A18', roughness: 0.55, metalness: 0.15 })
    );
    const artBlueMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#002FA7', roughness: 0.55, metalness: 0.05 })
    );
    const artSlateMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#3E4856', roughness: 0.65, metalness: 0.06 })
    );
    const artStoneMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#C8C3B8', roughness: 0.7, metalness: 0.05 })
    );
    const artEmeraldMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#0F6B46', roughness: 0.55, metalness: 0.05 })
    );

    // Gallery wall canvases along the interior north wall
    const paintings = [
      { px: 195, w: 1.55, h: 0.54, mat: artBlueMat },
      { px: 340, w: 1.05, h: 0.58, mat: artStoneMat },
      { px: 590, w: 1.65, h: 0.56, mat: artSlateMat },
    ];
    for (const p of paintings) {
      const fGeo = trackGeo(disposables, new THREE.BoxGeometry(p.w, p.h, 0.05));
      const f = new THREE.Mesh(fGeo, frameMat);
      f.position.set(c.toWorldX(p.px), 0.54, c.toWorldZ(c.wallTopPx + 11));
      group.add(f);

      const cGeo = trackGeo(disposables, new THREE.BoxGeometry(p.w - 0.1, p.h - 0.1, 0.02));
      const art = new THREE.Mesh(cGeo, p.mat);
      art.position.set(c.toWorldX(p.px), 0.54, c.toWorldZ(c.wallTopPx + 13));
      group.add(art);
    }

    // Minimalist sculpture plinths along the west wall
    const pedGeo = trackGeo(disposables, new THREE.BoxGeometry(0.56, 0.42, 0.56));
    const monoGeo = trackGeo(disposables, new THREE.BoxGeometry(0.24, 0.52, 0.24));
    const sphereGeo = trackGeo(disposables, new THREE.IcosahedronGeometry(0.22, 1));

    const ped1 = new THREE.Mesh(pedGeo, plinthMat);
    ped1.position.set(c.toWorldX(92), 0.21, c.toWorldZ(130));
    ped1.castShadow = true;
    ped1.receiveShadow = true;
    group.add(ped1);
    const mono = new THREE.Mesh(monoGeo, artBlueMat);
    mono.position.set(c.toWorldX(92), 0.68, c.toWorldZ(130));
    mono.rotation.y = Math.PI / 6;
    mono.castShadow = true;
    group.add(mono);

    const ped2 = new THREE.Mesh(pedGeo, plinthMat);
    ped2.position.set(c.toWorldX(92), 0.21, c.toWorldZ(235));
    ped2.castShadow = true;
    ped2.receiveShadow = true;
    group.add(ped2);
    const orb = new THREE.Mesh(sphereGeo, artEmeraldMat);
    orb.position.set(c.toWorldX(92), 0.64, c.toWorldZ(235));
    orb.castShadow = true;
    group.add(orb);

    // Subtle sculpture totem atop the museum focal pedestal (x: 755, y: 110)
    const focalTop = new THREE.Mesh(
      trackGeo(disposables, new THREE.OctahedronGeometry(0.28, 0)),
      artBlueMat
    );
    focalTop.position.set(c.toWorldX(755), 0.62, c.toWorldZ(110));
    focalTop.castShadow = true;
    group.add(focalTop);
    updaters.push((t) => {
      focalTop.rotation.y = t * 0.45;
      focalTop.position.y = 0.62 + Math.sin(t * 1.6) * 0.04;
    });

    // Gallery viewing benches
    addBench(group, disposables, c.toWorldX(240), c.toWorldZ(126), 0, 1.35, benchWoodMat, darkMetalMat);
    addBench(group, disposables, c.toWorldX(595), c.toWorldZ(126), 0, 1.45, benchWoodMat, darkMetalMat);

    // Minimalist bookshop / reception counter near right wing
    const deskGeo = trackGeo(disposables, new THREE.BoxGeometry(0.48, 0.48, 1.45));
    const desk = new THREE.Mesh(deskGeo, plinthMat);
    desk.position.set(c.toWorldX(808), 0.24, c.toWorldZ(255));
    desk.castShadow = true;
    desk.receiveShadow = true;
    group.add(desk);
    const deskTop = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(0.52, 0.04, 1.49)),
      darkMetalMat
    );
    deskTop.position.set(c.toWorldX(808), 0.49, c.toWorldZ(255));
    group.add(deskTop);
  } else if (typologyId === 'zoo') {
    const grassMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#A9C89A', roughness: 0.92, metalness: 0.0 })
    );
    const savannahMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#DDD1A7', roughness: 0.94, metalness: 0.0 })
    );
    const woodMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#7D6347', roughness: 0.84, metalness: 0.02 })
    );
    const benchWoodMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#A68966', roughness: 0.8, metalness: 0.02 })
    );
    const trunkMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#6E553D', roughness: 0.9, metalness: 0.0 })
    );
    const leafMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#4E8259', roughness: 0.85, metalness: 0.0, flatShading: true })
    );
    const leafAltMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#669B6A', roughness: 0.86, metalness: 0.0, flatShading: true })
    );
    const rockMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#9E9B92', roughness: 0.92, metalness: 0.02, flatShading: true })
    );
    const pondMat = trackMat(
      disposables,
      new THREE.MeshPhysicalMaterial({
        color: '#6BB8C8',
        roughness: 0.14,
        metalness: 0.06,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
      })
    );
    const giraffeBodyMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#D9A441', roughness: 0.78, metalness: 0.0, flatShading: true })
    );
    const giraffeSpotMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#6E4623', roughness: 0.82, metalness: 0.0 })
    );
    const penguinDarkMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#1F242B', roughness: 0.68, metalness: 0.04, flatShading: true })
    );
    const penguinWhiteMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#F5F5F0', roughness: 0.76, metalness: 0.0 })
    );
    const beakMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.55, metalness: 0.0 })
    );
    const tortoiseShellMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#4A5D3F', roughness: 0.78, metalness: 0.04, flatShading: true })
    );
    const tortoiseSkinMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#7D8B6A', roughness: 0.85, metalness: 0.0 })
    );
    const deerMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#9E6E46', roughness: 0.82, metalness: 0.0, flatShading: true })
    );

    // --- Enclosure 1: Savannah Giraffe & Deer Paddock (Upper-left) ---
    const p1Cx = c.toWorldX(160);
    const p1Cz = c.toWorldZ(114);
    const p1W = 205 * c.scale;
    const p1D = 122 * c.scale;
    const pad1 = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(p1W, 0.024, p1D)),
      savannahMat
    );
    pad1.position.set(p1Cx, 0.012, p1Cz);
    pad1.receiveShadow = true;
    group.add(pad1);
    addFenceRect(group, disposables, p1Cx, p1Cz, p1W, p1D, 0.34, woodMat);

    // Boulder + small acacia tree inside paddock 1
    const rock1 = new THREE.Mesh(trackGeo(disposables, new THREE.DodecahedronGeometry(0.28, 0)), rockMat);
    rock1.scale.set(1.3, 0.65, 1.0);
    rock1.position.set(p1Cx - 1.35, 0.14, p1Cz - 0.68);
    rock1.castShadow = true;
    group.add(rock1);
    addParkTree(group, disposables, p1Cx - 1.25, p1Cz + 0.55, 0.92, trunkMat, leafMat);

    // Helper: low-poly stylised giraffe
    const makeGiraffe = (scale: number) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(0.24, 0.18, 0.42)), giraffeBodyMat);
      body.position.y = 0.44;
      body.castShadow = true;
      g.add(body);
      const legGeo = trackGeo(disposables, new THREE.CylinderGeometry(0.026, 0.022, 0.4, 5));
      for (const [lx, lz] of [[-0.08, -0.14], [0.08, -0.14], [-0.08, 0.14], [0.08, 0.14]]) {
        const leg = new THREE.Mesh(legGeo, giraffeBodyMat);
        leg.position.set(lx, 0.2, lz);
        leg.castShadow = true;
        g.add(leg);
      }
      const neckPivot = new THREE.Group();
      neckPivot.position.set(0, 0.5, 0.16);
      const neck = new THREE.Mesh(trackGeo(disposables, new THREE.CylinderGeometry(0.04, 0.068, 0.52, 6)), giraffeBodyMat);
      neck.position.set(0, 0.24, 0.08);
      neck.rotation.x = 0.24;
      neck.castShadow = true;
      neckPivot.add(neck);
      const mane = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(0.025, 0.42, 0.05)), giraffeSpotMat);
      mane.position.set(0, 0.24, 0.01);
      mane.rotation.x = 0.24;
      neckPivot.add(mane);
      const head = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(0.095, 0.09, 0.18)), giraffeBodyMat);
      head.position.set(0, 0.5, 0.2);
      head.castShadow = true;
      neckPivot.add(head);
      const hornGeo = trackGeo(disposables, new THREE.CylinderGeometry(0.01, 0.012, 0.07, 4));
      for (const hx of [-0.028, 0.028]) {
        const h = new THREE.Mesh(hornGeo, giraffeSpotMat);
        h.position.set(hx, 0.57, 0.15);
        neckPivot.add(h);
      }
      g.add(neckPivot);
      g.scale.setScalar(scale);
      return { group: g, neckPivot };
    };

    const giraffe1 = makeGiraffe(1.0);
    giraffe1.group.position.set(p1Cx + 0.35, 0.02, p1Cz - 0.12);
    giraffe1.group.rotation.y = 0.7;
    group.add(giraffe1.group);

    const giraffe2 = makeGiraffe(0.76);
    giraffe2.group.position.set(p1Cx + 1.05, 0.02, p1Cz + 0.34);
    giraffe2.group.rotation.y = -0.9;
    group.add(giraffe2.group);

    // Small calm deer resting beside the boulder
    const deer = new THREE.Group();
    const deerBody = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(0.18, 0.15, 0.32)), deerMat);
    deerBody.position.y = 0.24;
    deerBody.castShadow = true;
    deer.add(deerBody);
    const deerLegGeo = trackGeo(disposables, new THREE.CylinderGeometry(0.02, 0.016, 0.22, 5));
    for (const [lx, lz] of [[-0.06, -0.11], [0.06, -0.11], [-0.06, 0.11], [0.06, 0.11]]) {
      const leg = new THREE.Mesh(deerLegGeo, deerMat);
      leg.position.set(lx, 0.11, lz);
      deer.add(leg);
    }
    const deerNeck = new THREE.Mesh(trackGeo(disposables, new THREE.CylinderGeometry(0.032, 0.048, 0.18, 5)), deerMat);
    deerNeck.position.set(0, 0.35, 0.14);
    deerNeck.rotation.x = 0.3;
    deer.add(deerNeck);
    const deerHead = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(0.07, 0.07, 0.13)), deerMat);
    deerHead.position.set(0, 0.43, 0.2);
    deer.add(deerHead);
    deer.position.set(p1Cx - 0.38, 0.02, p1Cz - 0.35);
    deer.rotation.y = 2.1;
    group.add(deer);

    updaters.push((t) => {
      giraffe1.neckPivot.rotation.x = Math.sin(t * 0.9) * 0.14;
      giraffe1.neckPivot.rotation.y = Math.sin(t * 0.45) * 0.18;
      giraffe2.neckPivot.rotation.x = Math.sin(t * 1.15 + 1.4) * 0.18;
      giraffe2.neckPivot.rotation.y = Math.cos(t * 0.52) * 0.15;
      deer.position.x = p1Cx - 0.38 + Math.sin(t * 0.32) * 0.22;
      deer.rotation.y = 1.6 + Math.sin(t * 0.32) * 0.4;
    });

    // --- Enclosure 2: Penguin Pond Habitat (Lower-left/center) ---
    const p2Cx = c.toWorldX(292);
    const p2Cz = c.toWorldZ(348);
    const p2W = 192 * c.scale;
    const p2D = 104 * c.scale;
    const frostGroundMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#DCE6EE', roughness: 0.88, metalness: 0.02 })
    );
    const iceMat = trackMat(
      disposables,
      new THREE.MeshPhysicalMaterial({
        color: '#EDF8FC',
        roughness: 0.22,
        metalness: 0.04,
        clearcoat: 0.65,
        clearcoatRoughness: 0.16,
        flatShading: true,
      })
    );
    const iceShadeMat = trackMat(
      disposables,
      new THREE.MeshPhysicalMaterial({
        color: '#B8DCF0',
        roughness: 0.26,
        metalness: 0.05,
        clearcoat: 0.55,
        clearcoatRoughness: 0.2,
        flatShading: true,
      })
    );
    const darkRockMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#68707A', roughness: 0.9, metalness: 0.04, flatShading: true })
    );

    const pad2 = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(p2W, 0.024, p2D)),
      frostGroundMat
    );
    pad2.position.set(p2Cx, 0.012, p2Cz);
    pad2.receiveShadow = true;
    group.add(pad2);
    addFenceRect(group, disposables, p2Cx, p2Cz, p2W, p2D, 0.26, woodMat);

    // Reflective oval pond
    const pondGeo = trackGeo(disposables, new THREE.CylinderGeometry(0.95, 0.95, 0.03, 24));
    pondGeo.scale(1.32, 1, 0.68);
    const pond = new THREE.Mesh(pondGeo, pondMat);
    pond.position.set(p2Cx + 0.12, 0.022, p2Cz + 0.04);
    pond.receiveShadow = true;
    group.add(pond);

    // Gently bobbing flat ice floes floating inside the pond
    const floeSpecs: Array<{ dx: number; dz: number; rx: number; rz: number; ry: number; phase: number }> = [
      { dx: -0.34, dz: -0.05, rx: 0.34, rz: 0.24, ry: 0.3, phase: 0.0 },
      { dx: 0.52, dz: 0.12, rx: 0.28, rz: 0.2, ry: -0.5, phase: 2.1 },
      { dx: 0.08, dz: -0.26, rx: 0.22, rz: 0.16, ry: 0.85, phase: 4.0 },
    ];
    const floeGeo = trackGeo(disposables, new THREE.CylinderGeometry(0.86, 0.96, 0.042, 7));
    const floes: Array<{ mesh: THREE.Mesh; phase: number }> = [];
    for (const fs of floeSpecs) {
      const floe = new THREE.Mesh(floeGeo, iceMat);
      floe.scale.set(fs.rx, 1, fs.rz);
      floe.position.set(p2Cx + 0.12 + fs.dx, 0.038, p2Cz + 0.04 + fs.dz);
      floe.rotation.y = fs.ry;
      floe.castShadow = true;
      floe.receiveShadow = true;
      group.add(floe);
      floes.push({ mesh: floe, phase: fs.phase });
    }

    // Layered glacial ice formations & rocky outcrops tucked cleanly outside the penguins' walking oval
    const boulderGeo = trackGeo(disposables, new THREE.DodecahedronGeometry(0.22, 0));
    const iceBlockGeo = trackGeo(disposables, new THREE.CylinderGeometry(0.14, 0.24, 0.34, 6));
    const iceShelfGeo = trackGeo(disposables, new THREE.BoxGeometry(0.46, 0.11, 0.36));

    // North-west corner: glacial icebergs + frosty shelf
    const nwShelf = new THREE.Mesh(iceShelfGeo, iceMat);
    nwShelf.position.set(p2Cx - 1.48, 0.055, p2Cz - 0.62);
    nwShelf.rotation.y = 0.28;
    nwShelf.castShadow = true;
    nwShelf.receiveShadow = true;
    group.add(nwShelf);

    const nwBerg1 = new THREE.Mesh(iceBlockGeo, iceShadeMat);
    nwBerg1.position.set(p2Cx - 1.56, 0.19, p2Cz - 0.7);
    nwBerg1.rotation.set(0.12, 0.4, -0.1);
    nwBerg1.scale.set(1.05, 1.15, 0.92);
    nwBerg1.castShadow = true;
    group.add(nwBerg1);

    const nwBerg2 = new THREE.Mesh(iceBlockGeo, iceMat);
    nwBerg2.position.set(p2Cx - 1.36, 0.14, p2Cz - 0.74);
    nwBerg2.rotation.set(-0.08, 1.2, 0.16);
    nwBerg2.scale.set(0.76, 0.74, 0.72);
    nwBerg2.castShadow = true;
    group.add(nwBerg2);

    // South-east corner: low ice step + crystal spire
    const seShelf = new THREE.Mesh(iceShelfGeo, iceShadeMat);
    seShelf.position.set(p2Cx + 1.54, 0.05, p2Cz + 0.64);
    seShelf.rotation.y = -0.35;
    seShelf.scale.set(0.84, 0.85, 0.78);
    seShelf.castShadow = true;
    seShelf.receiveShadow = true;
    group.add(seShelf);

    const seBerg = new THREE.Mesh(iceBlockGeo, iceMat);
    seBerg.position.set(p2Cx + 1.62, 0.16, p2Cz + 0.72);
    seBerg.rotation.set(-0.1, 0.8, 0.08);
    seBerg.scale.set(0.8, 0.9, 0.72);
    seBerg.castShadow = true;
    group.add(seBerg);

    // Coastal slate & grey rock clusters (south-west & north-east banks)
    const rockSpecs: Array<{ x: number; z: number; sx: number; sy: number; sz: number; ry: number; dark: boolean }> = [
      // South-west outcrop
      { x: -1.48, z: 0.62, sx: 1.2, sy: 0.82, sz: 0.95, ry: 0.4, dark: true },
      { x: -1.66, z: 0.44, sx: 0.78, sy: 0.6, sz: 0.72, ry: 1.1, dark: false },
      { x: -1.28, z: 0.76, sx: 0.68, sy: 0.42, sz: 0.62, ry: 2.0, dark: false },
      // North-east outcrop
      { x: 1.54, z: -0.64, sx: 1.15, sy: 0.92, sz: 0.88, ry: -0.6, dark: true },
      { x: 1.32, z: -0.78, sx: 0.72, sy: 0.48, sz: 0.66, ry: 0.9, dark: false },
      { x: 1.68, z: -0.44, sx: 0.62, sy: 0.44, sz: 0.58, ry: 1.7, dark: false },
      // Extra small pebble accents near NW ice & SE ice
      { x: -1.62, z: -0.4, sx: 0.48, sy: 0.34, sz: 0.44, ry: 0.3, dark: true },
      { x: 1.38, z: 0.78, sx: 0.52, sy: 0.36, sz: 0.46, ry: 1.4, dark: true },
    ];
    for (const rs of rockSpecs) {
      const rMesh = new THREE.Mesh(boulderGeo, rs.dark ? darkRockMat : rockMat);
      rMesh.scale.set(rs.sx, rs.sy, rs.sz);
      rMesh.position.set(p2Cx + rs.x, 0.02 + rs.sy * 0.11, p2Cz + rs.z);
      rMesh.rotation.y = rs.ry;
      rMesh.castShadow = true;
      rMesh.receiveShadow = true;
      group.add(rMesh);
    }

    // 3 cute low-poly penguins gently waddling beside the pond
    const penguins: Array<{ group: THREE.Group; angle0: number; radiusX: number; radiusZ: number; speed: number }> = [];
    for (let i = 0; i < 3; i++) {
      const pg = new THREE.Group();
      const body = new THREE.Mesh(trackGeo(disposables, new THREE.CylinderGeometry(0.06, 0.082, 0.22, 7)), penguinDarkMat);
      body.position.y = 0.12;
      body.castShadow = true;
      pg.add(body);
      const belly = new THREE.Mesh(trackGeo(disposables, new THREE.CylinderGeometry(0.046, 0.064, 0.17, 6)), penguinWhiteMat);
      belly.position.set(0, 0.11, 0.024);
      pg.add(belly);
      const head = new THREE.Mesh(trackGeo(disposables, new THREE.IcosahedronGeometry(0.06, 0)), penguinDarkMat);
      head.position.set(0, 0.26, 0);
      pg.add(head);
      const beak = new THREE.Mesh(trackGeo(disposables, new THREE.ConeGeometry(0.02, 0.06, 4)), beakMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0.25, 0.07);
      pg.add(beak);
      group.add(pg);
      penguins.push({
        group: pg,
        angle0: (i / 3) * Math.PI * 2,
        radiusX: 1.32,
        radiusZ: 0.72,
        speed: 0.22 + i * 0.04,
      });
    }
    updaters.push((t) => {
      for (const p of penguins) {
        const ang = p.angle0 + t * p.speed;
        const px = p2Cx + 0.12 + Math.cos(ang) * p.radiusX;
        const pz = p2Cz + 0.04 + Math.sin(ang) * p.radiusZ;
        p.group.position.set(px, 0.025, pz);
        p.group.rotation.y = -ang;
        p.group.rotation.z = Math.sin(t * 7 + p.angle0) * 0.08;
      }
      for (const fl of floes) {
        fl.mesh.position.y = 0.036 + Math.sin(t * 1.15 + fl.phase) * 0.004;
      }
    });

    // --- Enclosure 3: Tortoise Garden (Upper-right) ---
    const p3Cx = c.toWorldX(588);
    const p3Cz = c.toWorldZ(110);
    const p3W = 148 * c.scale;
    const p3D = 104 * c.scale;
    const pad3 = new THREE.Mesh(
      trackGeo(disposables, new THREE.BoxGeometry(p3W, 0.024, p3D)),
      grassMat
    );
    pad3.position.set(p3Cx, 0.012, p3Cz);
    pad3.receiveShadow = true;
    group.add(pad3);
    addFenceRect(group, disposables, p3Cx, p3Cz, p3W, p3D, 0.24, woodMat);

    // Small pebbled shallow pond tucked on the east side of the tortoise garden
    const tPondX = p3Cx + 0.62;
    const tPondZ = p3Cz + 0.06;
    const tPondGeo = trackGeo(disposables, new THREE.CylinderGeometry(0.46, 0.44, 0.032, 22));
    tPondGeo.scale(1.18, 1, 0.86);
    const tPond = new THREE.Mesh(tPondGeo, pondMat);
    tPond.position.set(tPondX, 0.022, tPondZ);
    tPond.receiveShadow = true;
    group.add(tPond);

    const warmStoneMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#C2B8A3', roughness: 0.9, metalness: 0.02, flatShading: true })
    );
    const pondRockGeo = trackGeo(disposables, new THREE.DodecahedronGeometry(0.085, 0));
    const pebbleCount = 11;
    for (let pi = 0; pi < pebbleCount; pi++) {
      const ang = (pi / pebbleCount) * Math.PI * 2 + 0.12;
      const rx = 0.56 + ((pi * 37) % 10) * 0.008;
      const rz = 0.42 + ((pi * 19) % 8) * 0.007;
      const pebble = new THREE.Mesh(pondRockGeo, pi % 2 === 0 ? rockMat : warmStoneMat);
      pebble.scale.set(1.15 + (pi % 3) * 0.16, 0.46 + (pi % 2) * 0.18, 0.9 + (pi % 3) * 0.12);
      pebble.position.set(tPondX + Math.cos(ang) * rx, 0.034, tPondZ + Math.sin(ang) * rz);
      pebble.rotation.y = ang * 1.4;
      pebble.castShadow = true;
      pebble.receiveShadow = true;
      group.add(pebble);
    }

    // Flat sunny basking stone in the opposite corner
    const baskGeo = trackGeo(disposables, new THREE.CylinderGeometry(0.28, 0.34, 0.07, 8));
    baskGeo.scale(1.22, 1, 0.85);
    const baskRock = new THREE.Mesh(baskGeo, warmStoneMat);
    baskRock.position.set(p3Cx - 0.86, 0.042, p3Cz - 0.48);
    baskRock.rotation.y = 0.38;
    baskRock.castShadow = true;
    baskRock.receiveShadow = true;
    group.add(baskRock);

    // Flowering plants & leafy tufts scattered around the enclosure edges
    const stemMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#45754A', roughness: 0.86, metalness: 0.0 })
    );
    const leafClumpGeo = trackGeo(disposables, new THREE.ConeGeometry(0.065, 0.19, 5));
    const stemGeo = trackGeo(disposables, new THREE.CylinderGeometry(0.01, 0.012, 0.18, 4));
    const bloomCentreGeo = trackGeo(disposables, new THREE.SphereGeometry(0.022, 6, 5));
    const petalGeo = trackGeo(disposables, new THREE.SphereGeometry(0.026, 6, 4));
    petalGeo.scale(1.25, 0.42, 0.82);

    const flowerMats = [
      trackMat(disposables, new THREE.MeshStandardMaterial({ color: '#FAF9F0', roughness: 0.72 })), // Daisy white
      trackMat(disposables, new THREE.MeshStandardMaterial({ color: '#F49E8E', roughness: 0.72 })), // Blush coral
      trackMat(disposables, new THREE.MeshStandardMaterial({ color: '#C4B5FD', roughness: 0.72 })), // Soft lavender
      trackMat(disposables, new THREE.MeshStandardMaterial({ color: '#FDE047', roughness: 0.7 })), // Buttercup
    ];
    const bloomGoldMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.65 })
    );

    const addFlowerCluster = (fx: number, fz: number, scale: number, seed: number) => {
      const fg = new THREE.Group();
      // Low overlapping leafy rosette
      const leafCount = 5;
      for (let li = 0; li < leafCount; li++) {
        const la = (li / leafCount) * Math.PI * 2 + seed;
        const leaf = new THREE.Mesh(leafClumpGeo, li % 2 === 0 ? leafMat : leafAltMat);
        leaf.position.set(Math.cos(la) * 0.07, 0.06, Math.sin(la) * 0.07);
        leaf.rotation.z = -Math.cos(la) * 0.65;
        leaf.rotation.x = Math.sin(la) * 0.65;
        leaf.castShadow = true;
        fg.add(leaf);
      }

      // 3 to 4 slender wildflower stems with crisp 5-petal blooms
      const bloomCount = 3 + (Math.round(seed * 10) % 2);
      for (let bi = 0; bi < bloomCount; bi++) {
        const ba = (bi / bloomCount) * Math.PI * 2 + seed * 1.7;
        const br = 0.05 + (bi % 2) * 0.06;
        const bh = 0.16 + ((bi * 7 + Math.round(seed * 10)) % 4) * 0.025;
        const bx = Math.cos(ba) * br;
        const bz = Math.sin(ba) * br;

        const stem = new THREE.Mesh(stemGeo, stemMat);
        stem.scale.y = bh / 0.18;
        stem.position.set(bx, bh * 0.5, bz);
        stem.rotation.z = -Math.cos(ba) * 0.12;
        stem.rotation.x = Math.sin(ba) * 0.12;
        fg.add(stem);

        const head = new THREE.Group();
        head.position.set(bx * 1.15, bh, bz * 1.15);
        const pMat = flowerMats[(bi + Math.round(seed * 3)) % flowerMats.length];
        for (let pt = 0; pt < 5; pt++) {
          const pa = (pt / 5) * Math.PI * 2;
          const petal = new THREE.Mesh(petalGeo, pMat);
          petal.position.set(Math.cos(pa) * 0.032, 0, Math.sin(pa) * 0.032);
          petal.rotation.y = -pa;
          head.add(petal);
        }
        const centre = new THREE.Mesh(bloomCentreGeo, bloomGoldMat);
        centre.position.y = 0.008;
        head.add(centre);
        fg.add(head);
      }

      fg.position.set(fx, 0.02, fz);
      fg.scale.setScalar(scale);
      group.add(fg);
    };

    addFlowerCluster(p3Cx - 1.14, p3Cz + 0.62, 1.05, 0.2);
    addFlowerCluster(p3Cx - 0.88, p3Cz + 0.72, 0.82, 1.1);
    addFlowerCluster(p3Cx - 1.12, p3Cz - 0.06, 0.9, 2.3);
    addFlowerCluster(p3Cx - 0.24, p3Cz - 0.68, 0.98, 0.7);
    addFlowerCluster(p3Cx + 0.34, p3Cz - 0.66, 0.85, 1.9);
    addFlowerCluster(p3Cx + 1.12, p3Cz - 0.56, 1.02, 2.8);
    addFlowerCluster(p3Cx + 1.08, p3Cz + 0.66, 0.92, 1.4);

    // Richly detailed low-poly tortoises (scute plates, rim, plastron, 4 animated legs, eyes & tail)
    const tortoiseRimMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#6F7D56', roughness: 0.8, metalness: 0.03, flatShading: true })
    );
    const tortoiseScuteMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#33422B', roughness: 0.72, metalness: 0.05, flatShading: true })
    );
    const tortoiseBellyMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#C6B894', roughness: 0.86, metalness: 0.0 })
    );
    const eyeMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.3, metalness: 0.1 })
    );

    const makeTortoise = () => {
      const tg = new THREE.Group();

      // Cream-tan underside plastron
      const bellyGeo = trackGeo(disposables, new THREE.CylinderGeometry(0.14, 0.135, 0.036, 10));
      bellyGeo.scale(1.0, 1, 1.24);
      const belly = new THREE.Mesh(bellyGeo, tortoiseBellyMat);
      belly.position.y = 0.052;
      tg.add(belly);

      // Marginal scalloped rim around base of carapace
      const rimGeo = trackGeo(disposables, new THREE.TorusGeometry(0.146, 0.022, 6, 12));
      rimGeo.rotateX(Math.PI / 2);
      rimGeo.scale(1.0, 1, 1.24);
      const rim = new THREE.Mesh(rimGeo, tortoiseRimMat);
      rim.position.y = 0.068;
      rim.castShadow = true;
      tg.add(rim);

      // Main domed carapace shell
      const shell = new THREE.Mesh(
        trackGeo(disposables, new THREE.SphereGeometry(0.155, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.56)),
        tortoiseShellMat
      );
      shell.scale.set(0.98, 0.78, 1.22);
      shell.position.y = 0.064;
      shell.castShadow = true;
      tg.add(shell);

      // Raised dorsal scute ridge plates for authentic tortoise pattern
      const scuteGeo = trackGeo(disposables, new THREE.CylinderGeometry(0.038, 0.048, 0.02, 6));
      const scutes: Array<[number, number, number, number]> = [
        [0, 0.184, 0.0, 0.0],
        [0, 0.172, 0.072, 0.28],
        [0, 0.172, -0.072, -0.28],
        [0.072, 0.146, 0.035, 0.0],
        [-0.072, 0.146, 0.035, 0.0],
        [0.072, 0.146, -0.042, 0.0],
        [-0.072, 0.146, -0.042, 0.0],
      ];
      for (const [sx, sy, sz, rotX] of scutes) {
        const sc = new THREE.Mesh(scuteGeo, tortoiseScuteMat);
        sc.position.set(sx, sy, sz);
        sc.rotation.x = rotX;
        if (sx > 0) sc.rotation.z = -0.45;
        else if (sx < 0) sc.rotation.z = 0.45;
        tg.add(sc);
      }

      // 4 sturdy stubby legs with walk wiggle pivots
      const tLegGeo = trackGeo(disposables, new THREE.CylinderGeometry(0.03, 0.036, 0.072, 6));
      const legs: THREE.Mesh[] = [];
      const legOffsets: Array<[number, number]> = [
        [0.105, 0.115],
        [-0.105, 0.115],
        [0.105, -0.115],
        [-0.105, -0.115],
      ];
      for (const [lx, lz] of legOffsets) {
        const leg = new THREE.Mesh(tLegGeo, tortoiseSkinMat);
        leg.position.set(lx, 0.036, lz);
        leg.castShadow = true;
        tg.add(leg);
        legs.push(leg);
      }

      // Neck, rounded head & tiny eyes
      const neck = new THREE.Mesh(
        trackGeo(disposables, new THREE.CylinderGeometry(0.028, 0.034, 0.085, 6)),
        tortoiseSkinMat
      );
      neck.rotation.x = Math.PI / 2 - 0.18;
      neck.position.set(0, 0.078, 0.195);
      tg.add(neck);

      const head = new THREE.Mesh(
        trackGeo(disposables, new THREE.IcosahedronGeometry(0.046, 0)),
        tortoiseSkinMat
      );
      head.scale.set(0.95, 0.88, 1.25);
      head.position.set(0, 0.086, 0.246);
      head.castShadow = true;
      tg.add(head);

      const eyeGeo = trackGeo(disposables, new THREE.SphereGeometry(0.01, 5, 5));
      for (const ex of [-0.031, 0.031]) {
        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.position.set(ex, 0.098, 0.268);
        tg.add(eye);
      }

      // Short stubby tail
      const tail = new THREE.Mesh(
        trackGeo(disposables, new THREE.ConeGeometry(0.018, 0.056, 5)),
        tortoiseSkinMat
      );
      tail.rotation.x = -Math.PI / 2 + 0.1;
      tail.position.set(0, 0.058, -0.205);
      tg.add(tail);

      return { group: tg, legs };
    };

    const tort1 = makeTortoise();
    const tort2 = makeTortoise();
    tort2.group.scale.setScalar(0.76);
    group.add(tort1.group, tort2.group);

    // Keep both tortoises strolling cleanly around the dry grass without touching pond, rocks or flowers
    const tort1Pos = (t: number) => ({
      x: p3Cx - 0.24 + Math.sin(t * 0.22) * 0.14,
      z: p3Cz + 0.36 + Math.cos(t * 0.22) * 0.24,
    });
    const tort2Pos = (t: number) => ({
      x: p3Cx - 0.68 + Math.cos(t * 0.19 + 2.4) * 0.14,
      z: p3Cz + 0.26 + Math.sin(t * 0.19 + 2.4) * 0.24,
    });

    updaters.push((t) => {
      const a1 = tort1Pos(t);
      const b1 = tort1Pos(t + 0.08);
      tort1.group.position.set(a1.x, 0.02, a1.z);
      tort1.group.rotation.y = Math.atan2(b1.x - a1.x, b1.z - a1.z);
      tort1.legs.forEach((leg, idx) => {
        leg.rotation.x = Math.sin(t * 3.4 + (idx % 2 === 0 ? 0 : Math.PI) + (idx >= 2 ? Math.PI : 0)) * 0.28;
      });

      const a2 = tort2Pos(t);
      const b2 = tort2Pos(t + 0.08);
      tort2.group.position.set(a2.x, 0.02, a2.z);
      tort2.group.rotation.y = Math.atan2(b2.x - a2.x, b2.z - a2.z);
      tort2.legs.forEach((leg, idx) => {
        leg.rotation.x = Math.sin(t * 3.8 + 1.1 + (idx % 2 === 0 ? 0 : Math.PI) + (idx >= 2 ? Math.PI : 0)) * 0.3;
      });
    });

    // Park trees tucked cleanly around corners & paths
    addParkTree(group, disposables, c.toWorldX(815), c.toWorldZ(82), 1.05, trunkMat, leafAltMat);
    addParkTree(group, disposables, c.toWorldX(818), c.toWorldZ(255), 0.92, trunkMat, leafMat);
    addParkTree(group, disposables, c.toWorldX(406), c.toWorldZ(82), 0.86, trunkMat, leafAltMat);
    addParkTree(group, disposables, c.toWorldX(74), c.toWorldZ(255), 0.88, trunkMat, leafMat);
    addParkTree(group, disposables, c.toWorldX(675), c.toWorldZ(376), 0.9, trunkMat, leafAltMat);
    addParkTree(group, disposables, c.toWorldX(498), c.toWorldZ(372), 0.78, trunkMat, leafMat);

    // Timber viewing benches facing enclosures
    addBench(group, disposables, c.toWorldX(160), c.toWorldZ(198), 0, 1.15, benchWoodMat, woodMat);
    addBench(group, disposables, c.toWorldX(588), c.toWorldZ(188), 0, 1.05, benchWoodMat, woodMat);
  } else if (typologyId === 'concourse') {
    const steelMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#A3AAB4', roughness: 0.36, metalness: 0.68 })
    );
    const darkMetalMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#1B1F27', roughness: 0.42, metalness: 0.48 })
    );
    const gateGreenMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({
        color: '#10B981',
        emissive: '#10B981',
        emissiveIntensity: 0.45,
        roughness: 0.3,
      })
    );
    const kioskMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#EAEAE4', roughness: 0.68, metalness: 0.08 })
    );
    const seatSlateMat = trackMat(
      disposables,
      new THREE.MeshStandardMaterial({ color: '#39414C', roughness: 0.56, metalness: 0.25 })
    );
    const laneStripeMat = trackMat(
      disposables,
      new THREE.MeshBasicMaterial({ color: '#FACC15', transparent: true, opacity: 0.85 })
    );

    // Sleek illuminated departure / timetable board monolith
    const boardTex = createTimetableTexture();
    disposables.push(boardTex);
    const boardScreenMat = trackMat(
      disposables,
      new THREE.MeshBasicMaterial({ map: boardTex })
    );
    const boardGroup = new THREE.Group();
    const stand = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(2.1, 1.05, 0.14)), darkMetalMat);
    stand.position.y = 0.84;
    stand.castShadow = true;
    boardGroup.add(stand);
    for (const px of [-0.82, 0.82]) {
      const leg = new THREE.Mesh(trackGeo(disposables, new THREE.CylinderGeometry(0.05, 0.055, 0.42, 8)), steelMat);
      leg.position.set(px, 0.21, 0);
      boardGroup.add(leg);
    }
    const screenF = new THREE.Mesh(trackGeo(disposables, new THREE.PlaneGeometry(1.94, 0.86)), boardScreenMat);
    screenF.position.set(0, 0.84, 0.075);
    boardGroup.add(screenF);
    const screenB = new THREE.Mesh(trackGeo(disposables, new THREE.PlaneGeometry(1.94, 0.86)), boardScreenMat);
    screenB.position.set(0, 0.84, -0.075);
    screenB.rotation.y = Math.PI;
    boardGroup.add(screenB);
    boardGroup.position.set(c.toWorldX(348), 0, c.toWorldZ(86));
    group.add(boardGroup);

    // Ticket gate bank (4 sleek brushed-steel barriers)
    const gateBodyGeo = trackGeo(disposables, new THREE.BoxGeometry(0.62, 0.36, 0.12));
    const gateTopGeo = trackGeo(disposables, new THREE.BoxGeometry(0.28, 0.025, 0.08));
    for (let i = 0; i < 4; i++) {
      const gz = c.toWorldZ(288 + i * 32);
      const gx = c.toWorldX(218);
      const gate = new THREE.Mesh(gateBodyGeo, steelMat);
      gate.position.set(gx, 0.18, gz);
      gate.castShadow = true;
      group.add(gate);
      const led = new THREE.Mesh(gateTopGeo, gateGreenMat);
      led.position.set(gx - 0.12, 0.37, gz);
      group.add(led);
    }

    // Waiting bench rows
    addBench(group, disposables, c.toWorldX(132), c.toWorldZ(122), 0, 1.55, seatSlateMat, darkMetalMat);
    addBench(group, disposables, c.toWorldX(132), c.toWorldZ(168), 0, 1.55, seatSlateMat, darkMetalMat);
    addBench(group, disposables, c.toWorldX(602), c.toWorldZ(196), 0, 1.65, seatSlateMat, darkMetalMat);

    // Architectural kiosk pod beside focal lane
    const kioskBase = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(0.82, 0.48, 1.6)), kioskMat);
    kioskBase.position.set(c.toWorldX(795), 0.24, c.toWorldZ(248));
    kioskBase.castShadow = true;
    kioskBase.receiveShadow = true;
    group.add(kioskBase);
    const kioskRoof = new THREE.Mesh(trackGeo(disposables, new THREE.BoxGeometry(1.12, 0.07, 1.9)), darkMetalMat);
    kioskRoof.position.set(c.toWorldX(795), 1.05, c.toWorldZ(248));
    kioskRoof.castShadow = true;
    group.add(kioskRoof);
    for (const pz of [-0.66, 0.66]) {
      const post = new THREE.Mesh(trackGeo(disposables, new THREE.CylinderGeometry(0.035, 0.035, 1.02, 8)), steelMat);
      post.position.set(c.toWorldX(795) - 0.32, 0.51, c.toWorldZ(248) + pz);
      group.add(post);
    }

    // Subtle yellow directional floor stripes guiding arrivals toward the central portal
    const stripeGeo = trackGeo(disposables, new THREE.BoxGeometry(1.3, 0.012, 0.06));
    for (let s = 0; s < 3; s++) {
      const st = new THREE.Mesh(stripeGeo, laneStripeMat);
      st.position.set(c.toWorldX(118 + s * 98), 0.016, c.toWorldZ(360 - s * 54));
      st.rotation.y = 0.44;
      group.add(st);
    }
  }

  return {
    group,
    disposables,
    update: (elapsed: number) => {
      for (const fn of updaters) fn(elapsed);
    },
  };
}
