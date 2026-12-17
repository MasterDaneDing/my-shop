import React, { useEffect, useRef, useState } from 'react';
import { COLOR_OPTIONS, getColorOption, getFontOption } from '../constants';
import { FontId, SentenceBlank, SentenceRow } from '../types';

interface SentenceBoxProps {
  fontId: FontId;
  rows: [SentenceRow, SentenceRow, SentenceRow];
  locked: boolean;
  onChangeBlank: (
    rowIndex: 0 | 1 | 2,
    side: 'left' | 'right',
    patch: Partial<SentenceBlank>
  ) => void;
}

interface BlankControlProps {
  blank: SentenceBlank;
  locked: boolean;
  placeholder: string;
  onChange: (patch: Partial<SentenceBlank>) => void;
}

const BlankControl: React.FC<BlankControlProps> = ({
  blank,
  locked,
  placeholder,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const popRef = useRef<HTMLDivElement | null>(null);
  const selectedColor = getColorOption(blank.colorId);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  const inputChars = Math.max(8, (blank.word || '').length + 2);

  return (
    <span
      ref={popRef}
      className="relative inline-flex flex-wrap items-baseline gap-1 align-baseline"
    >
      <button
        type="button"
        disabled={locked}
        onClick={() => setOpen((v) => !v)}
        title="Choose a colour"
        className="inline-flex items-center gap-1 rounded-lg border-2 border-[#2b211c]/35 bg-white/85 px-1.5 py-0.5 text-[0.82em] font-bold transition hover:border-[#2b211c] focus:outline-none disabled:opacity-60"
        style={{
          color: selectedColor ? selectedColor.textHex : '#6b5a4e',
          borderColor: selectedColor ? selectedColor.hex : undefined,
        }}
      >
        {selectedColor ? (
          <>
            <span
              className="inline-block h-3 w-3 rounded-full border border-[#2b211c]/40 shrink-0"
              style={{ backgroundColor: selectedColor.hex }}
            />
            <span>{selectedColor.name}</span>
          </>
        ) : (
          <span className="text-[#8a7568]">[c]</span>
        )}
      </button>

      <input
        type="text"
        value={blank.word}
        disabled={locked}
        maxLength={28}
        placeholder={placeholder}
        aria-label="Item word"
        onChange={(e) => onChange({ word: e.target.value })}
        style={{
          width: `${Math.min(18, inputChars)}ch`,
          color: selectedColor ? selectedColor.textHex : '#2b211c',
        }}
        className="min-w-[8ch] max-w-full border-b-[3px] border-[#2b211c]/60 bg-transparent px-1 text-center font-inherit focus:border-[#e11d48] focus:outline-none placeholder:text-[#b4a090]"
      />

      {open && (
        <div
          role="listbox"
          aria-label="Select a colour"
          className="absolute left-0 bottom-full z-40 mb-1.5 w-60 rounded-2xl border-3 border-[#2b211c] bg-[#fffaf0] p-2 shadow-xl"
        >
          <p className="mb-1.5 px-1 text-xs font-extrabold uppercase tracking-wide text-[#6b5a4e]">
            Pick a colour
          </p>
          <div className="grid grid-cols-1 gap-1 max-h-56 overflow-y-auto">
            {COLOR_OPTIONS.map((c) => {
              const active = c.id === blank.colorId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onChange({ colorId: c.id });
                    setOpen(false);
                  }}
                  className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-sm font-bold transition ${
                    active
                      ? 'bg-[#ffe4e6] ring-2 ring-[#2b211c]'
                      : 'hover:bg-[#fff0d4]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="inline-block h-4 w-4 rounded-full border-2 border-[#2b211c]"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span style={{ color: c.textHex }}>{c.name}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[#6b5a4e]">
                    {c.hex}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </span>
  );
};

export const SentenceBox: React.FC<SentenceBoxProps> = ({
  fontId,
  rows,
  locked,
  onChangeBlank,
}) => {
  const font = getFontOption(fontId);

  return (
    <div
      className="relative mx-auto w-full rounded-[26px] border-[4px] border-[#2b211c] bg-[#f47888] p-1.5 shadow-lg"
      style={{
        fontFamily: font.family,
      }}
    >
      <div className="rounded-[20px] border-[3px] border-[#2b211c] bg-[#fff5d6] px-4 py-3.5 sm:px-6 sm:py-4 text-center">
        <p
          className="mb-2 font-extrabold tracking-wide text-[#2b211c]"
          style={{
            fontSize: `calc(clamp(1.2rem, 2.5vw, 1.7rem) * ${font.scale})`,
            lineHeight: 1.25,
          }}
        >
          Welcome to my shop!
        </p>

        <div
          className="flex flex-col gap-2 text-[#2b211c]"
          style={{
            fontSize: `calc(clamp(0.95rem, 1.95vw, 1.28rem) * ${font.scale})`,
            lineHeight: 1.45,
          }}
        >
          {([0, 1, 2] as const).map((rowIndex) => {
            const row = rows[rowIndex];
            return (
              <div
                key={rowIndex}
                className="flex flex-wrap items-baseline justify-center gap-x-1.5 gap-y-1 break-words"
              >
                <span>You can buy a</span>
                <BlankControl
                  blank={row.left}
                  locked={locked}
                  placeholder="_______"
                  onChange={(patch) => onChangeBlank(rowIndex, 'left', patch)}
                />
                <span>or a</span>
                <span className="inline-flex items-baseline gap-0.5">
                  <BlankControl
                    blank={row.right}
                    locked={locked}
                    placeholder="_______"
                    onChange={(patch) => onChangeBlank(rowIndex, 'right', patch)}
                  />
                  <span>.</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
