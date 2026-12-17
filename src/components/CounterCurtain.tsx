import React, { useEffect, useState } from 'react';
import { loadTransparentImage } from '../utils/imageTransparency';

interface CounterCurtainProps {
  className?: string;
}

/**
 * Renders the Nano Banana draped shop curtain with its white background stripped,
 * cropped tightly to the curtain artwork so it sits neatly behind the glass case.
 */
export const CounterCurtain: React.FC<CounterCurtainProps> = ({
  className = '',
}) => {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadTransparentImage('./curtain.jpg').then((canvas) => {
      if (cancelled) return;
      // Crop vertically to the actual curtain (roughly y: 26%..74% of the 16:9 image)
      const sy = Math.round(canvas.height * 0.25);
      const sh = Math.round(canvas.height * 0.50);
      const out = document.createElement('canvas');
      out.width = canvas.width;
      out.height = sh;
      const ctx = out.getContext('2d');
      if (ctx) {
        ctx.drawImage(canvas, 0, sy, canvas.width, sh, 0, 0, out.width, out.height);
        setSrc(out.toDataURL('image/png'));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!src) return null;

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      className={`w-full h-full object-fill pointer-events-none select-none ${className}`}
      draggable={false}
    />
  );
};
