import React from 'react';
import { Sparkles, X } from 'lucide-react';
import { processDrawnItem } from '../utils/imageTransparency';
import { DrawingCanvas } from './DrawingCanvas';

interface ItemDrawModalProps {
  isOpen: boolean;
  slotIndex: number;
  initialDataUrl?: string | null;
  onClose: () => void;
  onSaveItem: (dataUrl: string, dims: { width: number; height: number }) => void;
}

export const ItemDrawModal: React.FC<ItemDrawModalProps> = ({
  isOpen,
  slotIndex,
  initialDataUrl,
  onClose,
  onSaveItem,
}) => {
  if (!isOpen) return null;

  const shelfLabel = slotIndex < 3 ? 'Top Shelf' : 'Bottom Shelf';
  const spotNum = (slotIndex % 3) + 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-3xl border-4 border-[#2b211c] bg-[#fff7e6] p-4 sm:p-5 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#2b211c] bg-[#ffd93d]">
              <Sparkles className="h-5 w-5 text-[#2b211c]" />
            </span>
            <div>
              <h2 className="text-xl font-extrabold text-[#2b211c]">
                Draw Shop Item #{slotIndex + 1}
              </h2>
              <p className="text-xs font-semibold text-[#6b5a4e]">
                {shelfLabel}, Spot {spotNum} (Max 6 items in your glass case)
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

        <DrawingCanvas
          mode="object"
          canvasWidth={460}
          canvasHeight={380}
          initialDataUrl={initialDataUrl}
          exportLabel="Put in Glass Case!"
          onExport={async (dataUrl) => {
            const processed = await processDrawnItem(dataUrl, 3.5);
            onSaveItem(processed.dataUrl, {
              width: processed.width,
              height: processed.height,
            });
            onClose();
          }}
          onCancel={onClose}
        />
      </div>
    </div>
  );
};
