import { jsPDF } from 'jspdf';
import {
  getColorOption,
  getFontOption,
  STOREKEEPER_PRESETS,
} from '../constants';
import { CustomCharacterData, SentenceBlank, ShopState } from '../types';
import { loadTransparentImage } from './imageTransparency';

interface StyledToken {
  text: string;
  color: string;
}

function loadImgSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (src.startsWith('http://') || src.startsWith('https://')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function buildRowTokens(
  left: SentenceBlank,
  right: SentenceBlank
): StyledToken[] {
  const tokens: StyledToken[] = [];
  const pushPlain = (phrase: string) => {
    for (const part of phrase.split(/(\s+)/)) {
      if (part) tokens.push({ text: part, color: '#2b211c' });
    }
  };
  const pushBlank = (blank: SentenceBlank) => {
    const c = getColorOption(blank.colorId);
    const col = c ? c.textHex : '#2b211c';
    const colorWord = c ? c.name : '';
    const itemWord = blank.word.trim() || '_______';
    const combined = colorWord ? `${colorWord} ${itemWord}` : itemWord;
    const words = combined.split(/\s+/);
    words.forEach((w, i) => {
      if (i > 0) tokens.push({ text: ' ', color: col });
      tokens.push({ text: w, color: col });
    });
  };

  pushPlain('You can buy a ');
  pushBlank(left);
  pushPlain(' or a ');
  pushBlank(right);
  tokens.push({ text: '.', color: '#2b211c' });
  return tokens;
}

function wrapTokens(
  ctx: CanvasRenderingContext2D,
  tokens: StyledToken[],
  maxWidth: number
): StyledToken[][] {
  const lines: StyledToken[][] = [];
  let currentLine: StyledToken[] = [];
  let currentWidth = 0;

  for (const token of tokens) {
    const isSpace = /^\s+$/.test(token.text);
    const w = ctx.measureText(token.text).width;

    if (isSpace && currentLine.length === 0) {
      continue;
    }

    if (!isSpace && currentWidth + w > maxWidth && currentLine.length > 0) {
      // Trim trailing space
      while (
        currentLine.length > 0 &&
        /^\s+$/.test(currentLine[currentLine.length - 1].text)
      ) {
        currentLine.pop();
      }
      lines.push(currentLine);
      currentLine = [token];
      currentWidth = w;
    } else {
      currentLine.push(token);
      currentWidth += w;
    }
  }

  if (currentLine.length > 0) {
    while (
      currentLine.length > 0 &&
      /^\s+$/.test(currentLine[currentLine.length - 1].text)
    ) {
      currentLine.pop();
    }
    if (currentLine.length > 0) lines.push(currentLine);
  }
  return lines.length ? lines : [[]];
}

function trimTransparentBounds(srcCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const sctx = srcCanvas.getContext('2d');
  if (!sctx) return srcCanvas;
  const { data } = sctx.getImageData(0, 0, w, h);
  let minX = w,
    minY = h,
    maxX = -1,
    maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return srcCanvas;
  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  const octx = out.getContext('2d');
  if (octx) octx.drawImage(srcCanvas, minX, minY, cw, ch, 0, 0, cw, ch);
  return out;
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string
) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const ox = cx + Math.cos(angle) * r;
    const oy = cy + Math.sin(angle) * r;
    const ix = cx + Math.cos(angle + Math.PI / 4) * (r * 0.34);
    const iy = cy + Math.sin(angle + Math.PI / 4) * (r * 0.34);
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
    ctx.lineTo(ix, iy);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#2b211c';
  ctx.stroke();
  ctx.restore();
}

async function drawCustomCharOnCanvas(
  ctx: CanvasRenderingContext2D,
  char: CustomCharacterData,
  cx: number,
  bottomY: number,
  boxSize: number
) {
  const [bodyImg, headImg] = await Promise.all([
    char.bodyDataUrl ? loadImgSafe(char.bodyDataUrl) : Promise.resolve(null),
    char.headDataUrl ? loadImgSafe(char.headDataUrl) : Promise.resolve(null),
  ]);
  const topY = bottomY - boxSize;
  const leftX = cx - boxSize / 2;
  if (bodyImg) {
    const ratio = Math.min(boxSize / bodyImg.width, boxSize / bodyImg.height);
    const w = bodyImg.width * ratio;
    const h = bodyImg.height * ratio;
    ctx.drawImage(bodyImg, cx - w / 2, bottomY - h, w, h);
  }
  if (headImg) {
    const hx = leftX + char.headX * boxSize;
    const hy = topY + char.headY * boxSize;
    const targetW = boxSize * 0.38 * char.headScale;
    const targetH = (headImg.height / headImg.width) * targetW;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate((char.headTilt * Math.PI) / 180);
    ctx.drawImage(headImg, -targetW / 2, -targetH / 2, targetW, targetH);
    ctx.restore();
  }
}

function drawVectorGlassCounterFallback(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.save();
  // Top perspective glass
  ctx.fillStyle = 'rgba(164, 232, 242, 0.32)';
  ctx.strokeStyle = '#2b211c';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + 36, y);
  ctx.lineTo(x + w - 36, y);
  ctx.lineTo(x + w, y + 48);
  ctx.lineTo(x, y + 48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front glass pane
  const grad = ctx.createLinearGradient(x, y + 48, x + w, y + h - 46);
  grad.addColorStop(0, 'rgba(205, 247, 255, 0.32)');
  grad.addColorStop(0.5, 'rgba(128, 214, 228, 0.18)');
  grad.addColorStop(1, 'rgba(188, 242, 252, 0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y + 48, w, h - 94);
  ctx.strokeRect(x, y + 48, w, h - 94);

  // Middle glass shelf
  const shelfY = y + 48 + (h - 94) * 0.48;
  ctx.fillStyle = 'rgba(210, 249, 255, 0.45)';
  ctx.fillRect(x + 12, shelfY, w - 24, 16);
  ctx.lineWidth = 3.5;
  ctx.strokeRect(x + 12, shelfY, w - 24, 16);

  // Diagonal reflection streaks
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y + 48, w, h - 94);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  const streaks = [
    [x + 120, 48],
    [x + 185, 20],
    [x + w * 0.56, 56],
    [x + w - 190, 36],
  ];
  for (const [sx, sw] of streaks) {
    ctx.beginPath();
    ctx.moveTo(sx, y + 48);
    ctx.lineTo(sx + sw, y + 48);
    ctx.lineTo(sx + sw - 95, y + h - 46);
    ctx.lineTo(sx - 95, y + h - 46);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Wood base
  ctx.fillStyle = '#a4805d';
  ctx.lineWidth = 6;
  ctx.fillRect(x - 14, y + h - 46, w + 28, 28);
  ctx.strokeRect(x - 14, y + h - 46, w + 28, 28);

  ctx.fillStyle = '#4f3b2e';
  ctx.fillRect(x - 22, y + h - 18, w + 44, 18);
  ctx.strokeRect(x - 22, y + h - 18, w + 44, 18);
  ctx.restore();
}

export function buildPdfFilename(state: ShopState): string {
  const cls = state.studentClass.trim().replace(/[^a-zA-Z0-9_-]/g, '') || 'Class';
  const name =
    state.studentName
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'Student';
  return `${cls}-${name}-my-shop.pdf`;
}

export async function buildShopPosterCanvas(
  state: ShopState,
  glassCanvas?: HTMLCanvasElement | null
): Promise<HTMLCanvasElement> {
  const font = getFontOption(state.fontId);
  await document.fonts.ready;
  await Promise.all([
    document.fonts.load(`400 44px ${font.family}`),
    document.fonts.load("800 96px 'Chicken Pie', sans-serif"),
  ]);

  // A4 portrait at ~200 DPI
  const W = 1654;
  const H = 2339;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create PDF canvas.');

  // Outer cream frame
  ctx.fillStyle = '#fff5dc';
  ctx.fillRect(0, 0, W, H);

  // Poster inner card
  const pad = 34;
  const innerW = W - pad * 2;
  const innerH = H - pad * 2;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, pad, innerW, innerH, 36);
  ctx.clip();

  // Upper coral-pink wall
  const wallH = 1230;
  const wallGrad = ctx.createLinearGradient(0, pad, 0, wallH);
  wallGrad.addColorStop(0, '#ff8588');
  wallGrad.addColorStop(1, '#f76372');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(pad, pad, innerW, wallH);

  // Radial sunburst behind storekeeper
  const sunGrad = ctx.createRadialGradient(W / 2, 850, 60, W / 2, 850, 560);
  sunGrad.addColorStop(0, 'rgba(255, 224, 182, 0.55)');
  sunGrad.addColorStop(1, 'rgba(255, 224, 182, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(pad, pad, innerW, wallH);

  // Lower blue tiled floor
  ctx.fillStyle = '#1b6fa8';
  ctx.fillRect(pad, wallH, innerW, H - pad - wallH);
  ctx.strokeStyle = 'rgba(13, 56, 89, 0.35)';
  ctx.lineWidth = 4;
  for (let gx = pad; gx < W - pad; gx += 120) {
    ctx.beginPath();
    ctx.moveTo(gx, wallH);
    ctx.lineTo(gx, H - pad);
    ctx.stroke();
  }
  for (let gy = wallH; gy < H - pad; gy += 110) {
    ctx.beginPath();
    ctx.moveTo(pad, gy);
    ctx.lineTo(W - pad, gy);
    ctx.stroke();
  }

  // Decorative stars
  drawStar(ctx, 175, 195, 30, '#ffd93d');
  drawStar(ctx, 155, 420, 34, '#ffd93d');
  drawStar(ctx, W - 165, 235, 26, '#ffd93d');
  drawStar(ctx, W - 145, 535, 36, '#38bdf8');
  drawStar(ctx, 135, 1910, 36, '#ffd93d');
  drawStar(ctx, W - 135, 1895, 36, '#ffd93d');
  drawStar(ctx, W - 145, 2030, 34, '#ef4444');

  // Top Cloud Banner ("My shop!") - double-pass stroke then fill so no inner lines appear
  ctx.save();
  const cx = W / 2;
  const cy = 225;
  const puffs = [
    [-470, 20, 95],
    [-330, -55, 115],
    [-160, -85, 125],
    [25, -90, 125],
    [210, -80, 120],
    [380, -45, 110],
    [480, 25, 92],
    [380, 88, 105],
    [200, 110, 110],
    [15, 115, 112],
    [-180, 110, 110],
    [-355, 86, 102],
  ];
  const traceCloud = () => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 520, 135, 0, 0, Math.PI * 2);
    for (const [px, py, pr] of puffs) {
      ctx.moveTo(cx + px + pr, cy + py);
      ctx.arc(cx + px, cy + py, pr, 0, Math.PI * 2);
    }
  };
  ctx.strokeStyle = '#2b211c';
  ctx.lineWidth = 16;
  traceCloud();
  ctx.stroke();

  ctx.fillStyle = '#fff5d6';
  traceCloud();
  ctx.fill();
  ctx.restore();

  // Colorful "My shop!" letters
  const titleChars = [
    { ch: 'M', col: '#d7263d' },
    { ch: 'y', col: '#1d4ed8' },
    { ch: ' ', col: '#2b211c' },
    { ch: 's', col: '#eab308' },
    { ch: 'h', col: '#1d4ed8' },
    { ch: 'o', col: '#d7263d' },
    { ch: 'p', col: '#15803d' },
    { ch: '!', col: '#1d4ed8' },
  ];
  ctx.save();
  ctx.font = "900 154px 'Chicken Pie', 'Nunito', sans-serif";
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  let totalTitleW = 0;
  for (const item of titleChars) {
    totalTitleW += ctx.measureText(item.ch).width + 6;
  }
  let tx = W / 2 - totalTitleW / 2;
  for (const item of titleChars) {
    const w = ctx.measureText(item.ch).width;
    if (item.ch !== ' ') {
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#2b211c';
      ctx.lineJoin = 'round';
      ctx.strokeText(item.ch, tx, cy + 8);
      ctx.fillStyle = item.col;
      ctx.fillText(item.ch, tx, cy + 8);
    }
    tx += w + 6;
  }
  ctx.restore();

  // Student Name & Class pill (if entered)
  if (state.studentName.trim() || state.studentClass.trim()) {
    const label = `${state.studentName.trim() || 'Student'}${
      state.studentClass.trim() ? ` (${state.studentClass.trim()})` : ''
    }`;
    ctx.save();
    ctx.font = `700 32px ${font.family}`;
    const tw = ctx.measureText(label).width;
    const pillW = Math.min(540, tw + 44);
    ctx.fillStyle = 'rgba(255, 245, 214, 0.94)';
    ctx.strokeStyle = '#2b211c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(W - pad - pillW - 24, pad + 20, pillW, 56, 28);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b211c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, W - pad - pillW / 2 - 24, pad + 49, pillW - 24);
    ctx.restore();
  }

  // Storekeeper behind the glass counter
  const counterX = 115;
  const counterY = 980;
  const counterW = W - 230;
  const counterH = 660;

  if (state.storekeeperMode === 'custom' && state.customCharacter) {
    await drawCustomCharOnCanvas(
      ctx,
      state.customCharacter,
      W / 2,
      counterY + 345,
      780
    );
  } else {
    const preset =
      STOREKEEPER_PRESETS.find((p) => p.id === state.presetId) ??
      STOREKEEPER_PRESETS[0];
    const rawKeeperCanvas = await loadTransparentImage(preset.src);
    const keeperCanvas = trimTransparentBounds(rawKeeperCanvas);
    const maxW = 720;
    const maxH = 740;
    const ratio = Math.min(maxW / keeperCanvas.width, maxH / keeperCanvas.height);
    const dw = keeperCanvas.width * ratio;
    const dh = keeperCanvas.height * ratio;
    // Anchor bottom of storekeeper behind the counter & curtain
    ctx.drawImage(
      keeperCanvas,
      W / 2 - dw / 2,
      counterY + 345 - dh,
      dw,
      dh
    );
  }

  // Draped curtain behind the glass case (obscures storekeeper lower edge/feet)
  try {
    const curtainCanvas = await loadTransparentImage('./curtain.jpg');
    const sy = Math.round(curtainCanvas.height * 0.25);
    const sh = Math.round(curtainCanvas.height * 0.50);
    ctx.drawImage(
      curtainCanvas,
      0,
      sy,
      curtainCanvas.width,
      sh,
      counterX + 95,
      counterY + 135,
      counterW - 190,
      counterH - 220
    );
  } catch {
    // Ignore if curtain fails to load
  }

  // Three.js Glass Counter (already contains the 3D items inside its 2 shelves!)
  if (glassCanvas && glassCanvas.width > 0 && glassCanvas.height > 0) {
    ctx.drawImage(glassCanvas, counterX - 40, counterY - 40, counterW + 80, counterH + 75);
  } else {
    // Vector fallback: draw items + vector glass counter
    const slotCoords = [
      { x: counterX + counterW * 0.24, y: counterY + 235 },
      { x: counterX + counterW * 0.50, y: counterY + 235 },
      { x: counterX + counterW * 0.76, y: counterY + 235 },
      { x: counterX + counterW * 0.24, y: counterY + 460 },
      { x: counterX + counterW * 0.50, y: counterY + 460 },
      { x: counterX + counterW * 0.76, y: counterY + 460 },
    ];

    for (const item of state.items.slice(0, 6)) {
      const pos = slotCoords[item.slotIndex];
      if (!pos) continue;
      const img = await loadImgSafe(item.dataUrl);
      if (!img) continue;

      ctx.save();
      ctx.fillStyle = 'rgba(22, 65, 82, 0.28)';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y + 62, 95, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const maxItemW = 240 * item.scale;
      const maxItemH = 165 * item.scale;
      const ratio = Math.min(maxItemW / img.width, maxItemH / img.height);
      const iw = img.width * ratio;
      const ih = img.height * ratio;
      ctx.drawImage(img, pos.x - iw / 2, pos.y + 62 - ih, iw, ih);
    }

    drawVectorGlassCounterFallback(ctx, counterX, counterY, counterW, counterH);
  }

  // Bottom Sentence Card (matching 1st attachment)
  const cardX = 115;
  const cardY = 1690;
  const cardW = W - 230;
  const cardH = 540;

  ctx.save();
  ctx.fillStyle = '#f47888';
  ctx.strokeStyle = '#2b211c';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 38);
  ctx.fill();
  ctx.stroke();

  const innerCardX = cardX + 22;
  const innerCardY = cardY + 22;
  const innerCardW = cardW - 44;
  const innerCardH = cardH - 44;
  ctx.fillStyle = '#fff5d6';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(innerCardX, innerCardY, innerCardW, innerCardH, 26);
  ctx.fill();
  ctx.stroke();

  // Clip text inside the cream card
  ctx.beginPath();
  ctx.roundRect(innerCardX + 12, innerCardY + 12, innerCardW - 24, innerCardH - 24, 20);
  ctx.clip();

  // Auto-size text to fit neatly inside the card
  const textMaxW = innerCardW - 72;
  const textMaxH = innerCardH - 46;
  let bodySize = Math.round(48 * font.scale);
  let titleSize = Math.round(62 * font.scale);
  let lineHeight = Math.round(bodySize * 1.38);

  const rowTokens = state.rows.map((r) => buildRowTokens(r.left, r.right));
  let wrappedRows: StyledToken[][][] = [];

  for (let attempt = 0; attempt < 12; attempt++) {
    ctx.font = `400 ${bodySize}px ${font.family}`;
    wrappedRows = rowTokens.map((t) => wrapTokens(ctx, t, textMaxW));
    const totalLines = wrappedRows.reduce((acc, lines) => acc + lines.length, 0);
    const neededH =
      titleSize * 1.35 + 18 + totalLines * lineHeight + (wrappedRows.length - 1) * 14;
    if (neededH <= textMaxH || bodySize <= 24) {
      break;
    }
    bodySize -= 3;
    titleSize = Math.round(bodySize * 1.26);
    lineHeight = Math.round(bodySize * 1.35);
  }

  // Draw heading "Welcome to my shop!"
  let curY = innerCardY + 34 + titleSize * 0.78;
  ctx.fillStyle = '#2b211c';
  ctx.font = `700 ${titleSize}px ${font.family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Welcome to my shop!', W / 2, curY, textMaxW);

  curY += lineHeight + 10;

  // Draw each wrapped sentence centered
  ctx.font = `400 ${bodySize}px ${font.family}`;
  ctx.textAlign = 'left';

  for (const lines of wrappedRows) {
    for (const line of lines) {
      let lineW = 0;
      for (const tok of line) {
        lineW += ctx.measureText(tok.text).width;
      }
      let lx = W / 2 - lineW / 2;
      for (const tok of line) {
        ctx.fillStyle = tok.color;
        ctx.fillText(tok.text, lx, curY);
        lx += ctx.measureText(tok.text).width;
      }
      curY += lineHeight;
    }
    curY += 12;
  }

  ctx.restore();
  ctx.restore();

  // Outer card border stroke
  ctx.save();
  ctx.strokeStyle = '#2b211c';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(pad, pad, innerW, innerH, 36);
  ctx.stroke();
  ctx.restore();

  return canvas;
}

export async function buildShopPdf(
  state: ShopState,
  glassCanvas?: HTMLCanvasElement | null
): Promise<{ blob: Blob; filename: string }> {
  const canvas = await buildShopPosterCanvas(state, glassCanvas);
  const jpeg = canvas.toDataURL('image/jpeg', 0.93);
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
    compress: true,
  });
  pdf.addImage(
    jpeg,
    'JPEG',
    0,
    0,
    pdf.internal.pageSize.getWidth(),
    pdf.internal.pageSize.getHeight()
  );

  return {
    blob: pdf.output('blob'),
    filename: buildPdfFilename(state),
  };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result ?? '');
      resolve(value.split(',')[1] ?? '');
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
