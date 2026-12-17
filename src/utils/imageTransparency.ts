const transparentCache = new Map<string, Promise<HTMLCanvasElement>>();

/**
 * Loads an image and flood-fills contiguous near-white background pixels
 * starting from all four borders, preserving interior white details (eyes, gloves, tofu).
 */
export function loadTransparentImage(src: string): Promise<HTMLCanvasElement> {
  const cached = transparentCache.get(src);
  if (cached) return cached;

  const promise = new Promise<HTMLCanvasElement>((resolve, reject) => {
    const img = new Image();
    if (src.startsWith('http://') || src.startsWith('https://')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(canvas);
        return;
      }
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;

      // Check if image already has transparent corners
      const cornerAlpha = data[3];
      if (cornerAlpha < 20) {
        resolve(canvas);
        return;
      }

      const visited = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0;
      let tail = 0;

      const isNearWhite = (idx: number) => {
        const p = idx * 4;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const a = data[p + 3];
        if (a < 10) return true;
        return r >= 238 && g >= 238 && b >= 238;
      };

      const enqueue = (x: number, y: number) => {
        if (x < 0 || x >= w || y < 0 || y >= h) return;
        const idx = y * w + x;
        if (visited[idx]) return;
        if (!isNearWhite(idx)) return;
        visited[idx] = 1;
        queue[tail++] = idx;
      };

      for (let x = 0; x < w; x++) {
        enqueue(x, 0);
        enqueue(x, h - 1);
      }
      for (let y = 1; y < h - 1; y++) {
        enqueue(0, y);
        enqueue(w - 1, y);
      }

      while (head < tail) {
        const idx = queue[head++];
        const x = idx % w;
        const y = (idx - x) / w;
        data[idx * 4 + 3] = 0;

        enqueue(x + 1, y);
        enqueue(x - 1, y);
        enqueue(x, y + 1);
        enqueue(x, y - 1);
      }

      // Soften 1px fringe adjacent to cleared background
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = y * w + x;
          if (visited[idx]) continue;
          const p = idx * 4;
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          if (r > 215 && g > 215 && b > 215) {
            if (
              visited[idx - 1] ||
              visited[idx + 1] ||
              visited[idx - w] ||
              visited[idx + w]
            ) {
              data[p + 3] = Math.round(data[p + 3] * 0.35);
            }
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
      resolve(canvas);
    };
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });

  transparentCache.set(src, promise);
  return promise;
}

/**
 * Crops a drawn item tightly to its non-transparent bounds and adds a crisp
 * black/dark-ink outline around all colored strokes so it stands out clearly
 * inside the glass case and rests flush on the shelf.
 */
export function processDrawnItem(
  dataUrl: string,
  outlinePx = 3.5
): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = w;
      srcCanvas.height = h;
      const sctx = srcCanvas.getContext('2d');
      if (!sctx) {
        resolve({ dataUrl, width: w, height: h });
        return;
      }
      sctx.drawImage(img, 0, 0);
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

      if (maxX < minX || maxY < minY) {
        resolve({ dataUrl, width: w, height: h });
        return;
      }

      const pad = Math.ceil(outlinePx) + 2;
      const cropW = maxX - minX + 1;
      const cropH = maxY - minY + 1;
      const outW = cropW + pad * 2;
      const outH = cropH + pad * 2;

      // Build black silhouette of the cropped drawing
      const silCanvas = document.createElement('canvas');
      silCanvas.width = cropW;
      silCanvas.height = cropH;
      const silCtx = silCanvas.getContext('2d');
      if (!silCtx) {
        resolve({ dataUrl, width: w, height: h });
        return;
      }
      silCtx.drawImage(srcCanvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
      silCtx.globalCompositeOperation = 'source-in';
      silCtx.fillStyle = '#1e1612';
      silCtx.fillRect(0, 0, cropW, cropH);

      // Stamp silhouette around a circle for a clean uniform black outline
      const outCanvas = document.createElement('canvas');
      outCanvas.width = outW;
      outCanvas.height = outH;
      const octx = outCanvas.getContext('2d');
      if (!octx) {
        resolve({ dataUrl, width: w, height: h });
        return;
      }

      const steps = 16;
      for (let i = 0; i < steps; i++) {
        const angle = (i * Math.PI * 2) / steps;
        const ox = Math.cos(angle) * outlinePx;
        const oy = Math.sin(angle) * outlinePx;
        octx.drawImage(silCanvas, pad + ox, pad + oy);
      }
      // Also stamp inner ring for thicker/smoother joins
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI * 2) / 8;
        const ox = Math.cos(angle) * (outlinePx * 0.5);
        const oy = Math.sin(angle) * (outlinePx * 0.5);
        octx.drawImage(silCanvas, pad + ox, pad + oy);
      }

      // Draw original colored artwork on top
      octx.drawImage(srcCanvas, minX, minY, cropW, cropH, pad, pad, cropW, cropH);

      resolve({
        dataUrl: outCanvas.toDataURL('image/png'),
        width: outW,
        height: outH,
      });
    };
    img.onerror = () => resolve({ dataUrl, width: 300, height: 300 });
    img.src = dataUrl;
  });
}
