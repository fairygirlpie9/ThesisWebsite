import type { ObstacleBox } from './venueProps3D';

export interface FlowField {
  cols: number;
  rows: number;
  cellSize: number;
  originX: number;
  originY: number;
  dirX: Float32Array;
  dirY: Float32Array;
  dist: Float32Array;
  blocked: Uint8Array;
}

interface BuildFlowParams {
  originX: number;
  originY: number;
  width: number;
  height: number;
  cellSize: number;
  wallX: number;
  gapTop: number;
  gapBottom: number;
  obstacles: ObstacleBox[];
  privacyZone: { x: number; y: number; w: number; h: number };
  goals: Array<{ x: number; y: number }>;
}

const INF = 1e9;
const DIRS: Array<[number, number, number]> = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.414],
  [-1, 1, 1.414],
  [1, -1, 1.414],
  [-1, -1, 1.414],
];

/**
 * Builds a weighted 8-direction navigation flow field around all obstacles,
 * the central dividing wall (leaving the doorway open), and the privacy zone.
 */
export function buildFlowField(p: BuildFlowParams): FlowField {
  const cols = Math.floor(p.width / p.cellSize);
  const rows = Math.floor(p.height / p.cellSize);
  const total = cols * rows;
  const blocked = new Uint8Array(total);
  const dist = new Float32Array(total);
  const dirX = new Float32Array(total);
  const dirY = new Float32Array(total);
  dist.fill(INF);

  const priv = p.privacyZone;
  for (let r = 0; r < rows; r++) {
    const cy = p.originY + (r + 0.5) * p.cellSize;
    for (let c = 0; c < cols; c++) {
      const cx = p.originX + (c + 0.5) * p.cellSize;
      const idx = r * cols + c;

      // Keep slight wall margin around perimeter
      if (
        cx < p.originX + 6 ||
        cx > p.originX + p.width - 6 ||
        cy < p.originY + 6 ||
        cy > p.originY + p.height - 6
      ) {
        blocked[idx] = 1;
        continue;
      }

      // Central wall outside doorway opening
      if (Math.abs(cx - p.wallX) < 9 && (cy < p.gapTop + 3 || cy > p.gapBottom - 3)) {
        blocked[idx] = 1;
        continue;
      }

      // Privacy sanctuary exclusion zone
      if (cx > priv.x - 3 && cx < priv.x + priv.w + 3 && cy > priv.y - 3 && cy < priv.y + priv.h + 3) {
        blocked[idx] = 1;
        continue;
      }

      for (let k = 0; k < p.obstacles.length; k++) {
        const b = p.obstacles[k];
        if (cx > b.x1 - 1 && cx < b.x2 + 1 && cy > b.y1 - 1 && cy < b.y2 + 1) {
          blocked[idx] = 1;
          break;
        }
      }
    }
  }

  // Seed nearest walkable cells for every goal point
  const queue: number[] = [];
  for (const g of p.goals) {
    const gc = Math.max(0, Math.min(cols - 1, Math.floor((g.x - p.originX) / p.cellSize)));
    const gr = Math.max(0, Math.min(rows - 1, Math.floor((g.y - p.originY) / p.cellSize)));
    let seedIdx = -1;
    let bestD = INF;
    for (let rad = 0; rad <= 6 && seedIdx === -1; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          const nc = gc + dc;
          const nr = gr + dr;
          if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
          const ni = nr * cols + nc;
          if (blocked[ni]) continue;
          const d = dc * dc + dr * dr;
          if (d < bestD) {
            bestD = d;
            seedIdx = ni;
          }
        }
      }
    }
    if (seedIdx !== -1 && dist[seedIdx] > 0) {
      dist[seedIdx] = 0;
      queue.push(seedIdx);
    }
  }

  // Lightweight iterative relaxation (fast for ~3,100 cells, zero priority-queue overhead)
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    const cr = Math.floor(curr / cols);
    const cc = curr - cr * cols;
    const baseDist = dist[curr];

    for (let d = 0; d < DIRS.length; d++) {
      const [dc, dr, stepCost] = DIRS[d];
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const ni = nr * cols + nc;
      if (blocked[ni]) continue;

      // Prevent squeezing diagonally straight across an obstacle corner
      if (dc !== 0 && dr !== 0) {
        if (blocked[cr * cols + nc] || blocked[nr * cols + cc]) continue;
      }

      const nd = baseDist + stepCost;
      if (nd + 0.001 < dist[ni]) {
        dist[ni] = nd;
        queue.push(ni);
      }
    }
  }

  // Compute smooth unit direction vectors pointing downhill toward the nearest goal
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (blocked[idx] || dist[idx] >= INF) continue;

      let bestDx = 0;
      let bestDy = 0;
      let bestScore = dist[idx];
      let sumX = 0;
      let sumY = 0;
      let count = 0;

      for (let d = 0; d < DIRS.length; d++) {
        const [dc, dr] = DIRS[d];
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const ni = nr * cols + nc;
        if (blocked[ni] || dist[ni] >= INF) continue;
        if (dc !== 0 && dr !== 0 && (blocked[r * cols + nc] || blocked[nr * cols + c])) continue;

        const delta = dist[idx] - dist[ni];
        if (delta > 0) {
          const len = Math.hypot(dc, dr);
          sumX += (dc / len) * delta;
          sumY += (dr / len) * delta;
          count++;
        }
        if (dist[ni] < bestScore) {
          bestScore = dist[ni];
          bestDx = dc;
          bestDy = dr;
        }
      }

      const vx = count > 0 ? sumX : bestDx;
      const vy = count > 0 ? sumY : bestDy;
      const mag = Math.hypot(vx, vy);
      if (mag > 0.0001) {
        dirX[idx] = vx / mag;
        dirY[idx] = vy / mag;
      }
    }
  }

  return {
    cols,
    rows,
    cellSize: p.cellSize,
    originX: p.originX,
    originY: p.originY,
    dirX,
    dirY,
    dist,
    blocked,
  };
}

/**
 * Samples the nearest valid escape/flow direction vector at plan coordinate (x, y).
 * Returns false only if completely isolated.
 */
export function sampleFlowField(
  field: FlowField | null,
  x: number,
  y: number,
  out: { x: number; y: number }
): boolean {
  if (!field) return false;
  const c0 = Math.max(0, Math.min(field.cols - 1, Math.floor((x - field.originX) / field.cellSize)));
  const r0 = Math.max(0, Math.min(field.rows - 1, Math.floor((y - field.originY) / field.cellSize)));
  const idx0 = r0 * field.cols + c0;

  if (!field.blocked[idx0] && field.dist[idx0] < INF) {
    const dx = field.dirX[idx0];
    const dy = field.dirY[idx0];
    if (dx !== 0 || dy !== 0) {
      out.x = dx;
      out.y = dy;
      return true;
    }
  }

  // Fallback: locate closest reachable cell within 4 cells so edge-clamped visitors always escape
  let bestDist = INF;
  let bestIdx = -1;
  for (let rad = 1; rad <= 4 && bestIdx === -1; rad++) {
    for (let dr = -rad; dr <= rad; dr++) {
      for (let dc = -rad; dc <= rad; dc++) {
        const nc = c0 + dc;
        const nr = r0 + dr;
        if (nc < 0 || nc >= field.cols || nr < 0 || nr >= field.rows) continue;
        const ni = nr * field.cols + nc;
        if (!field.blocked[ni] && field.dist[ni] < INF) {
          const d = dc * dc + dr * dr;
          if (d < bestDist) {
            bestDist = d;
            bestIdx = ni;
          }
        }
      }
    }
  }

  if (bestIdx !== -1) {
    const br = Math.floor(bestIdx / field.cols);
    const bc = bestIdx - br * field.cols;
    const tx = field.originX + (bc + 0.5) * field.cellSize;
    const ty = field.originY + (br + 0.5) * field.cellSize;
    const vx = tx - x + field.dirX[bestIdx] * 6;
    const vy = ty - y + field.dirY[bestIdx] * 6;
    const mag = Math.hypot(vx, vy) || 1;
    out.x = vx / mag;
    out.y = vy / mag;
    return true;
  }

  return false;
}
