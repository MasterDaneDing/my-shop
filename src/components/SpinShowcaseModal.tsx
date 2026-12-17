import React, { useState } from 'react';
import { Pause, Play, Rotate3d, X } from 'lucide-react';
import { ShopItem } from '../types';
import { GlassCounter3D } from './GlassCounter3D';
import { Item25D } from './Item25D';

interface SpinShowcaseModalProps {
  isOpen: boolean;
  items: ShopItem[];
  initialSlot: number;
  onClose: () => void;
}

export const SpinShowcaseModal: React.FC<SpinShowcaseModalProps> = ({
  isOpen,
  items,
  initialSlot,
  onClose,
}) => {
  const [viewMode, setViewMode] = useState<'cabinet' | 'item'>('cabinet');
  const [selectedSlot, setSelectedSlot] = useState(initialSlot);
  const [spinning, setSpinning] = useState(true);

  if (!isOpen || items.length === 0) return null;

  const activeItem =
    items.find((it) => it.slotIndex === selectedSlot) ?? items[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-xl rounded-3xl border-4 border-[#2b211c] bg-[#fff7e6] p-5 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#2b211c] bg-[#38bdf8]">
              <Rotate3d className="h-5 w-5 text-[#2b211c]" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-[#2b211c]">
                3D Shelf Showcase
              </h2>
              <p className="text-xs font-semibold text-[#6b5a4e]">
                {viewMode === 'cabinet'
                  ? 'Full 2-level glass cabinet spinning in 3D'
                  : `Item #${activeItem.slotIndex + 1} spinning in 2.5D`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="retro-btn rounded-xl bg-white px-3 py-1.5 text-sm font-bold text-[#2b211c] flex items-center gap-1"
          >
            <X className="h-4 w-4" />
            Close
          </button>
        </div>

        {/* Mode Tabs: Spin Cabinet vs Spin Single Item */}
        <div className="mb-3 flex gap-2">
          <button
            type="button"
            onClick={() => setViewMode('cabinet')}
            className={`retro-btn rounded-xl px-3 py-1.5 text-xs font-extrabold ${
              viewMode === 'cabinet'
                ? 'bg-[#ffd93d] text-[#2b211c]'
                : 'bg-white text-[#6b5a4e]'
            }`}
          >
            Spin Glass Shelf
          </button>
          <button
            type="button"
            onClick={() => setViewMode('item')}
            className={`retro-btn rounded-xl px-3 py-1.5 text-xs font-extrabold ${
              viewMode === 'item'
                ? 'bg-[#ffd93d] text-[#2b211c]'
                : 'bg-white text-[#6b5a4e]'
            }`}
          >
            Spin Single Item
          </button>
        </div>

        {/* Display Stage */}
        <div
          className="relative flex h-72 flex-col items-center justify-center overflow-hidden rounded-2xl border-3 border-[#2b211c] p-3"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, #fff2df 0%, #f998a1 65%, #e56272 100%)',
          }}
        >
          {viewMode === 'cabinet' ? (
            <div className="h-full w-full">
              <GlassCounter3D items={items} autoSpin={spinning} />
            </div>
          ) : (
            <>
              <Item25D
                src={activeItem.dataUrl}
                alt={`Shop item ${activeItem.slotIndex + 1}`}
                spinning={spinning}
                className="h-44 w-44"
              />
              <div
                aria-hidden="true"
                className="mt-2 h-4 w-32 rounded-full bg-[#123c4f]/30 blur-[2px]"
              />
            </>
          )}
        </div>

        {/* Controls */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {viewMode === 'item' &&
              items.map((it) => {
                const active = it.slotIndex === activeItem.slotIndex;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => setSelectedSlot(it.slotIndex)}
                    className={`rounded-xl border-2 px-2.5 py-1 text-xs font-extrabold transition ${
                      active
                        ? 'border-[#2b211c] bg-[#ffd93d] text-[#2b211c]'
                        : 'border-[#2b211c]/30 bg-white text-[#6b5a4e] hover:border-[#2b211c]'
                    }`}
                  >
                    #{it.slotIndex + 1}
                  </button>
                );
              })}
          </div>

          <button
            type="button"
            onClick={() => setSpinning((v) => !v)}
            className="retro-btn rounded-xl bg-[#4ade80] px-3.5 py-1.5 text-sm font-extrabold text-[#2b211c] flex items-center gap-1.5"
          >
            {spinning ? (
              <>
                <Pause className="h-4 w-4" />
                Pause
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Spin
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
