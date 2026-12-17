import React, { useEffect, useRef } from 'react';
import { CustomCharacterData, StorekeeperPreset } from '../types';
import { loadTransparentImage } from '../utils/imageTransparency';

interface PuppetStorekeeperProps {
  mode: 'preset' | 'custom';
  preset: StorekeeperPreset;
  customCharacter: CustomCharacterData | null;
  className?: string;
}

interface PinDef {
  x: number;
  y: number;
  dx: number;
  dy: number;
  radius: number;
}

const COLS = 8;
const ROWS = 10;

async function buildCustomCharacterCanvas(
  char: CustomCharacterData
): Promise<HTMLCanvasElement> {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const loadImg = (src: string) =>
    new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

  const [bodyImg, headImg] = await Promise.all([
    char.bodyDataUrl ? loadImg(char.bodyDataUrl) : Promise.resolve(null),
    char.headDataUrl ? loadImg(char.headDataUrl) : Promise.resolve(null),
  ]);

  if (bodyImg) {
    const ratio = Math.min(size / bodyImg.width, size / bodyImg.height);
    const w = bodyImg.width * ratio;
    const h = bodyImg.height * ratio;
    ctx.drawImage(bodyImg, (size - w) / 2, (size - h) / 2, w, h);
  }
  if (headImg) {
    const hx = char.headX * size;
    const hy = char.headY * size;
    const targetW = size * 0.38 * char.headScale;
    const targetH = (headImg.height / headImg.width) * targetW;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate((char.headTilt * Math.PI) / 180);
    ctx.drawImage(headImg, -targetW / 2, -targetH / 2, targetW, targetH);
    ctx.restore();
  }
  return canvas;
}

function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  sx0: number,
  sy0: number,
  sx1: number,
  sy1: number,
  sx2: number,
  sy2: number,
  dx0: number,
  dy0: number,
  dx1: number,
  dy1: number,
  dx2: number,
  dy2: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(dx0, dy0);
  ctx.lineTo(dx1, dy1);
  ctx.lineTo(dx2, dy2);
  ctx.closePath();
  ctx.clip();

  const denom = sx0 * (sy1 - sy2) + sx1 * (sy2 - sy0) + sx2 * (sy0 - sy1);
  if (Math.abs(denom) < 1e-4) {
    ctx.restore();
    return;
  }

  const a = (dx0 * (sy1 - sy2) + dx1 * (sy2 - sy0) + dx2 * (sy0 - sy1)) / denom;
  const b = (dy0 * (sy1 - sy2) + dy1 * (sy2 - sy0) + dy2 * (sy0 - sy1)) / denom;
  const c = (dx0 * (sx2 - sx1) + dx1 * (sx0 - sx2) + dx2 * (sx1 - sx0)) / denom;
  const d = (dy0 * (sx2 - sx1) + dy1 * (sx0 - sx2) + dy2 * (sx1 - sx0)) / denom;
  const e =
    (dx0 * (sx1 * sy2 - sx2 * sy1) +
      dx1 * (sx2 * sy0 - sx0 * sy2) +
      dx2 * (sx0 * sy1 - sx1 * sy0)) /
    denom;
  const f =
    (dy0 * (sx1 * sy2 - sx2 * sy1) +
      dy1 * (sx2 * sy0 - sx0 * sy2) +
      dy2 * (sx0 * sy1 - sx1 * sy0)) /
    denom;

  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

export const PuppetStorekeeper: React.FC<PuppetStorekeeperProps> = ({
  mode,
  preset,
  customCharacter,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    let animId = 0;

    const setup = async () => {
      let sourceCanvas: HTMLCanvasElement;
      if (mode === 'custom' && customCharacter) {
        sourceCanvas = await buildCustomCharacterCanvas(customCharacter);
      } else {
        sourceCanvas = await loadTransparentImage(preset.src);
      }
      if (cancelled) return;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cw = 460;
      const ch = 460;
      canvas.width = cw;
      canvas.height = ch;

      const sw = sourceCanvas.width;
      const sh = sourceCanvas.height;
      const pad = 26;
      const scale = Math.min((cw - pad * 2) / sw, (ch - pad * 2) / sh);
      const drawW = sw * scale;
      const drawH = sh * scale;
      const offX = (cw - drawW) / 2;
      const offY = ch - drawH - 8;

      const pinsCfg =
        mode === 'custom'
          ? {
              head: {
                x: customCharacter?.headX ?? 0.5,
                y: customCharacter?.headY ?? 0.24,
              },
              chest: { x: 0.5, y: 0.55 },
              leftHand: { x: 0.22, y: 0.52 },
              rightHand: { x: 0.78, y: 0.52 },
              waist: { x: 0.5, y: 0.85 },
            }
          : preset.pins;

      const startTime = performance.now();

      const renderFrame = (now: number) => {
        if (cancelled) return;
        const t = (now - startTime) / 1000;

        // Subtle breathing + puppet-pin motion
        const breath = Math.sin(t * 2.1);
        const headSway = Math.sin(t * 1.45);
        const waveL = Math.sin(t * 2.5);
        const waveR = Math.sin(t * 2.5 + 1.4);

        const pins: PinDef[] = [
          {
            x: pinsCfg.waist.x,
            y: pinsCfg.waist.y,
            dx: 0,
            dy: 0,
            radius: 0.25,
          },
          {
            x: pinsCfg.chest.x,
            y: pinsCfg.chest.y,
            dx: 0,
            dy: -3.2 * breath,
            radius: 0.34,
          },
          {
            x: pinsCfg.head.x,
            y: pinsCfg.head.y,
            dx: 3.4 * headSway,
            dy: -4.2 * breath + 1.5 * Math.cos(t * 1.45),
            radius: 0.30,
          },
          {
            x: pinsCfg.leftHand.x,
            y: pinsCfg.leftHand.y,
            dx: -4.5 * waveL,
            dy: -7.5 * Math.cos(t * 2.5),
            radius: 0.28,
          },
          {
            x: pinsCfg.rightHand.x,
            y: pinsCfg.rightHand.y,
            dx: 4.5 * waveR,
            dy: -7.5 * Math.cos(t * 2.5 + 1.4),
            radius: 0.28,
          },
        ];

        // Compute deformed vertex grid
        const vx: number[][] = [];
        const vy: number[][] = [];
        for (let r = 0; r <= ROWS; r++) {
          vx[r] = [];
          vy[r] = [];
          const ny = r / ROWS;
          for (let c = 0; c <= COLS; c++) {
            const nx = c / COLS;
            let totalW = 0;
            let dispX = 0;
            let dispY = 0;
            for (const pin of pins) {
              const ddx = nx - pin.x;
              const ddy = ny - pin.y;
              const distSq = ddx * ddx + ddy * ddy;
              const w = Math.exp(-distSq / (2 * pin.radius * pin.radius));
              totalW += w;
              dispX += w * pin.dx;
              dispY += w * pin.dy;
            }
            const factor = totalW > 1e-4 ? Math.min(1, totalW) / totalW : 0;
            vx[r][c] = offX + nx * drawW + dispX * factor;
            vy[r][c] = offY + ny * drawH + dispY * factor;
          }
        }

        ctx.clearRect(0, 0, cw, ch);

        for (let r = 0; r < ROWS; r++) {
          const sy0 = (r / ROWS) * sh;
          const sy1 = ((r + 1) / ROWS) * sh;
          for (let c = 0; c < COLS; c++) {
            const sx0 = (c / COLS) * sw;
            const sx1 = ((c + 1) / COLS) * sw;

            drawTexturedTriangle(
              ctx,
              sourceCanvas,
              sx0,
              sy0,
              sx1,
              sy0,
              sx1,
              sy1,
              vx[r][c],
              vy[r][c],
              vx[r][c + 1],
              vy[r][c + 1],
              vx[r + 1][c + 1],
              vy[r + 1][c + 1]
            );
            drawTexturedTriangle(
              ctx,
              sourceCanvas,
              sx0,
              sy0,
              sx1,
              sy1,
              sx0,
              sy1,
              vx[r][c],
              vy[r][c],
              vx[r + 1][c + 1],
              vy[r + 1][c + 1],
              vx[r + 1][c],
              vy[r + 1][c]
            );
          }
        }

        animId = requestAnimationFrame(renderFrame);
      };

      animId = requestAnimationFrame(renderFrame);
    };

    void setup();

    return () => {
      cancelled = true;
      cancelAnimationFrame(animId);
    };
  }, [mode, preset, customCharacter]);

  return (
    <canvas
      ref={canvasRef}
      className={`w-full h-full object-contain pointer-events-none select-none drop-shadow-[0_6px_10px_rgba(43,33,28,0.22)] ${className}`}
    />
  );
};
