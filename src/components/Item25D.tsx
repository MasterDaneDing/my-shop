import React from 'react';

interface Item25DProps {
  src: string;
  alt: string;
  spinning: boolean;
  className?: string;
}

const SLICE_Z = [-5, -3.5, -2, -0.5, 1, 2.5, 4];

/**
 * Renders a 2D student drawing as a 2.5D extruded object by stacking
 * dark-ink extrusion slices between the front and back faces in CSS 3D space.
 */
export const Item25D: React.FC<Item25DProps> = ({
  src,
  alt,
  spinning,
  className = '',
}) => {
  return (
    <div
      className={`item-25d-stage relative flex items-center justify-center ${className}`}
    >
      <div
        className={`item-25d-body relative flex items-center justify-center ${
          spinning ? 'item-25d-spinning' : ''
        }`}
      >
        {/* Back face */}
        <img
          src={src}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          style={{
            transform: 'translateZ(-6px) rotateY(180deg)',
            backfaceVisibility: 'hidden',
          }}
        />

        {/* Extrusion thickness slices (dark ink rim) */}
        {SLICE_Z.map((z) => (
          <img
            key={z}
            src={src}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
            style={{
              transform: `translateZ(${z}px)`,
              filter: 'brightness(0.14) contrast(1.2)',
            }}
          />
        ))}

        {/* Front face (defines layout size) */}
        <img
          src={src}
          alt={alt}
          draggable={false}
          className="relative h-full w-full object-contain"
          style={{
            transform: 'translateZ(5.5px)',
            backfaceVisibility: 'hidden',
          }}
        />
      </div>
    </div>
  );
};
