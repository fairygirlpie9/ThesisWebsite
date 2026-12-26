export interface LiquidBlobColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export const LIQUID_PALETTE: LiquidBlobColor[] = [
  { r: 0, g: 47, b: 167, a: 0.72 },    // International Klein Blue
  { r: 255, g: 69, b: 0, a: 0.72 },    // Signal Orange
  { r: 255, g: 136, b: 172, a: 0.8 },  // Blossom Pink
  { r: 255, g: 164, b: 27, a: 0.68 },  // Tangerine
  { r: 15, g: 107, b: 70, a: 0.56 },   // Botanical Forest Green
  { r: 255, g: 46, b: 58, a: 0.66 },   // Vivid Red
];

export const ORB_CANVAS_SIZE = 420;

interface RenderOrbOptions {
  tSec: number;
  fillPct: number;
  phaseOffset?: number;
  wobbleAmp?: number;
}

/**
 * Renders the translucent rose-alabaster glass sphere filled with
 * morphing, swirling multi-colour liquid pigments and a meniscus wave.
 */
export function renderLiquidSphere(
  ctx: CanvasRenderingContext2D,
  { tSec, fillPct, phaseOffset = 0, wobbleAmp = 1 }: RenderOrbOptions
) {
  const SIZE = ORB_CANVAS_SIZE;
  const HALF = SIZE / 2;
  const t = tSec + phaseOffset;
  const pct = Math.max(0, Math.min(100, fillPct));

  ctx.clearRect(0, 0, SIZE, SIZE);

  // Base organic morphing radius (zero-gravity liquid wobble)
  const baseR = 148 + Math.sin(t * 2.1) * 3.5;
  const steps = 84;

  const buildOrbPath = () => {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const angle = (i / steps) * Math.PI * 2;
      const wobble =
        (Math.sin(angle * 3 + t * 2.7) * 8.5 +
          Math.cos(angle * 4 - t * 2.0) * 5.8 +
          Math.sin(angle * 2 + t * 3.5) * 4.2) *
        wobbleAmp;
      const r = baseR + wobble * (1 - (pct / 100) * 0.22);
      const x = HALF + Math.cos(angle) * r;
      const y = HALF + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  // Soft translucent coloured shadow beneath the glass sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(HALF, HALF + 18, baseR * 0.88, 0, Math.PI * 2);
  const shadowGrad = ctx.createRadialGradient(
    HALF,
    HALF + 18,
    16,
    HALF,
    HALF + 18,
    baseR * 1.04
  );
  shadowGrad.addColorStop(0, 'rgba(255, 136, 172, 0.34)');
  shadowGrad.addColorStop(0.5, 'rgba(0, 47, 167, 0.16)');
  shadowGrad.addColorStop(1, 'rgba(247, 247, 245, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.fill();
  ctx.restore();

  // Clip inside morphing liquid sphere
  ctx.save();
  buildOrbPath();
  ctx.clip();

  // Luminous translucent rose-alabaster glass core
  const coreGrad = ctx.createRadialGradient(
    HALF - 32,
    HALF - 42,
    18,
    HALF,
    HALF,
    baseR + 18
  );
  coreGrad.addColorStop(0, 'rgba(255, 252, 253, 0.92)');
  coreGrad.addColorStop(0.55, 'rgba(255, 224, 235, 0.72)');
  coreGrad.addColorStop(1, 'rgba(218, 226, 248, 0.62)');
  ctx.fillStyle = coreGrad;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Rising liquid fill height inside the sphere
  const fillTop = HALF + baseR - baseR * 2.15 * (0.14 + (pct / 100) * 0.92);

  // Swirling translucent watercolour / glass ink pigments
  for (let i = 0; i < LIQUID_PALETTE.length; i++) {
    const c = LIQUID_PALETTE[i];
    const phase = (i / LIQUID_PALETTE.length) * Math.PI * 2;
    const speed = 1.15 + i * 0.18;

    const bx =
      HALF +
      Math.cos(t * speed + phase) * (68 + Math.sin(t * 1.45 + i) * 28);
    const by =
      Math.max(fillTop - 16, HALF - 92) +
      Math.sin(t * (speed * 0.9) + phase * 1.3) * 64 +
      (1 - pct / 100) * 56;
    const br = 96 + Math.sin(t * 2.25 + i * 1.7) * 24;

    const grad = ctx.createRadialGradient(bx, by, 6, bx, by, br);
    grad.addColorStop(0, `rgba(${c.r}, ${c.g}, ${c.b}, ${c.a})`);
    grad.addColorStop(0.55, `rgba(${c.r}, ${c.g}, ${c.b}, ${c.a * 0.45})`);
    grad.addColorStop(1, `rgba(${c.r}, ${c.g}, ${c.b}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  // Translucent fluid meniscus wave sweeping across the sphere
  const waveY = fillTop;
  ctx.beginPath();
  ctx.moveTo(0, SIZE);
  for (let x = 0; x <= SIZE; x += 12) {
    const y =
      waveY +
      Math.sin(x * 0.025 + t * 3.9) * 15 +
      Math.cos(x * 0.014 - t * 2.3) * 11;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(SIZE, SIZE);
  ctx.closePath();
  const tintGrad = ctx.createLinearGradient(0, waveY, SIZE, SIZE);
  tintGrad.addColorStop(0, 'rgba(255, 136, 172, 0.3)');
  tintGrad.addColorStop(0.5, 'rgba(255, 69, 0, 0.18)');
  tintGrad.addColorStop(1, 'rgba(0, 47, 167, 0.28)');
  ctx.fillStyle = tintGrad;
  ctx.fill();

  // Tactile 3D glass Fresnel rim & crisp specular droplet sheen
  const rimGrad = ctx.createRadialGradient(
    HALF - 44,
    HALF - 52,
    18,
    HALF,
    HALF,
    baseR + 18
  );
  rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.56)');
  rimGrad.addColorStop(0.32, 'rgba(255, 255, 255, 0.08)');
  rimGrad.addColorStop(0.82, 'rgba(0, 47, 167, 0.07)');
  rimGrad.addColorStop(1, 'rgba(255, 136, 172, 0.36)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, SIZE, SIZE);

  ctx.save();
  ctx.translate(HALF - 58, HALF - 64);
  ctx.rotate(-0.62);
  ctx.beginPath();
  ctx.ellipse(0, 0, 40, 13, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.fill();
  ctx.restore();

  ctx.restore();

  // Subtle translucent edge highlight around outer contour
  buildOrbPath();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.76)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}
