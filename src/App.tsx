import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Download,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Rotate3d,
  Sparkles,
  Trash2,
  Type,
  UserPlus,
} from 'lucide-react';
import { CustomCharacterCreatorModal } from './components/CustomCharacterCreatorModal';
import { CounterCurtain } from './components/CounterCurtain';
import { GlassCounter3D } from './components/GlassCounter3D';
import { ItemDrawModal } from './components/ItemDrawModal';
import { PuppetStorekeeper } from './components/PuppetStorekeeper';
import { SentenceBox } from './components/SentenceBox';
import { SpinShowcaseModal } from './components/SpinShowcaseModal';
import { TeacherModal } from './components/TeacherModal';
import {
  DEFAULT_SHOP_STATE,
  FONT_OPTIONS,
  STOREKEEPER_PRESETS,
} from './constants';
import { CustomCharacterData, SentenceBlank, ShopItem, ShopState } from './types';
import { postToDrive, readScriptUrl, TEACHER_PASSWORD } from './utils/driveClient';
import { buildStandaloneHtml5 } from './utils/htmlExporter';
import { blobToBase64, buildShopPdf, downloadBlob } from './utils/shopPdf';

const STORAGE_KEY = 'my-shop.draft.v1';

function loadSavedState(): ShopState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SHOP_STATE;
    const parsed = JSON.parse(raw) as Partial<ShopState>;
    return {
      ...DEFAULT_SHOP_STATE,
      ...parsed,
      rows:
        Array.isArray(parsed.rows) && parsed.rows.length === 3
          ? (parsed.rows as ShopState['rows'])
          : DEFAULT_SHOP_STATE.rows,
      items: Array.isArray(parsed.items) ? parsed.items.slice(0, 6) : [],
    };
  } catch {
    return DEFAULT_SHOP_STATE;
  }
}

export function App() {
  const [state, setState] = useState<ShopState>(loadSavedState);
  const [drawSlot, setDrawSlot] = useState<number | null>(null);
  const [charModalOpen, setCharModalOpen] = useState(false);
  const [teacherOpen, setTeacherOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingHtml, setSavingHtml] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const [spinModalSlot, setSpinModalSlot] = useState<number | null>(null);

  const glassCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const activePreset =
    STOREKEEPER_PRESETS.find((p) => p.id === state.presetId) ??
    STOREKEEPER_PRESETS[0];

  const handleBlankChange = (
    rowIndex: 0 | 1 | 2,
    side: 'left' | 'right',
    patch: Partial<SentenceBlank>
  ) => {
    setState((prev) => {
      const nextRows = [...prev.rows] as ShopState['rows'];
      nextRows[rowIndex] = {
        ...nextRows[rowIndex],
        [side]: {
          ...nextRows[rowIndex][side],
          ...patch,
        },
      };
      return { ...prev, rows: nextRows };
    });
  };

  const handleSaveItem = (
    slotIndex: number,
    dataUrl: string,
    dims: { width: number; height: number }
  ) => {
    setState((prev) => {
      const existing = prev.items.filter((it) => it.slotIndex !== slotIndex);
      const nextItem: ShopItem = {
        id: `item-${slotIndex}-${Date.now()}`,
        slotIndex,
        dataUrl,
        width: dims.width,
        height: dims.height,
        scale: 1,
      };
      return {
        ...prev,
        items: [...existing, nextItem].sort((a, b) => a.slotIndex - b.slotIndex),
      };
    });
  };

  const handleDeleteItem = (slotIndex: number) => {
    if (state.locked) return;
    setState((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.slotIndex !== slotIndex),
    }));
  };

  const handleCustomCharacterComplete = (character: CustomCharacterData) => {
    setState((prev) => ({
      ...prev,
      storekeeperMode: 'custom',
      customCharacter: character,
    }));
    setCharModalOpen(false);
  };

  const hasNameAndClass =
    state.studentName.trim().length > 0 && state.studentClass.trim().length > 0;

  const handleFinished = async () => {
    if (saving || state.locked) return;
    if (!hasNameAndClass) {
      setSaveError('Please write your Name and Class at the top before saving.');
      return;
    }
    setSaving(true);
    setSaveError('');
    setSaveMessage('Creating your HQ Shop PDF...');

    try {
      const [builtPdf, builtHtml] = await Promise.all([
        buildShopPdf(state, glassCanvasRef.current),
        buildStandaloneHtml5(state, glassCanvasRef.current),
      ]);
      const scriptUrl = readScriptUrl();

      if (!scriptUrl) {
        // Interactive HTML5 is Drive-only; never write it to the device.
        downloadBlob(builtPdf.blob, builtPdf.filename);
        setState((prev) => ({ ...prev, locked: true, lastSave: 'download' }));
        setSaveMessage(
          `Downloaded ${builtPdf.filename}. The interactive HTML5 was NOT saved (no Google Drive link set).`
        );
        return;
      }

      setSaveMessage('Sending PDF & Interactive HTML5 to Google Drive...');
      const [pdfBase64, htmlBase64] = await Promise.all([
        blobToBase64(builtPdf.blob),
        blobToBase64(builtHtml.blob),
      ]);

      const [pdfResult, htmlResult] = await Promise.all([
        postToDrive({
          scriptUrl,
          filename: builtPdf.filename,
          pdfBase64,
          mimeType: 'application/pdf',
          password: TEACHER_PASSWORD,
        }),
        postToDrive({
          scriptUrl,
          filename: builtHtml.filename,
          pdfBase64: htmlBase64,
          mimeType: 'text/html',
          password: TEACHER_PASSWORD,
        }),
      ]);

      if (!pdfResult.ok) {
        setSaveError(pdfResult.message);
        setSaveMessage('');
        return;
      }
      if (!htmlResult.ok) {
        setSaveError(`PDF saved, but HTML5 failed: ${htmlResult.message}`);
        setSaveMessage('');
        return;
      }

      setState((prev) => ({ ...prev, locked: true, lastSave: 'drive' }));
      setSaveMessage(
        `Sent ${builtPdf.filename} and ${builtHtml.filename} to Google Drive!`
      );
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not create PDF.');
      setSaveMessage('');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHtml5 = async () => {
    if (savingHtml || !hasNameAndClass) return;
    setSavingHtml(true);
    setSaveError('');
    setSaveMessage('Building your interactive HTML5 shop...');
    try {
      const scriptUrl = readScriptUrl();
      if (!scriptUrl) {
        setSaveError('No Google Drive link is set up, so the HTML5 file was not saved.');
        setSaveMessage('');
        return;
      }
      const built = await buildStandaloneHtml5(state, glassCanvasRef.current);
      setSaveMessage('Sending interactive HTML5 to Google Drive...');
      const result = await postToDrive({
        scriptUrl,
        filename: built.filename,
        pdfBase64: await blobToBase64(built.blob),
        mimeType: 'text/html',
        password: TEACHER_PASSWORD,
      });
      if (!result.ok) {
        setSaveError(result.message);
        setSaveMessage('');
        return;
      }
      setSaveMessage(result.detail);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not create HTML5 file.');
      setSaveMessage('');
    } finally {
      setSavingHtml(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const built = await buildShopPdf(state, glassCanvasRef.current);
      downloadBlob(built.blob, built.filename);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const itemBySlot = (slot: number) =>
    state.items.find((it) => it.slotIndex === slot);

  return (
    <div className="min-h-dvh px-2.5 py-3 sm:px-5 sm:py-5">
      {/* Top Student & Teacher Bar */}
      <header className="mx-auto mb-3 flex max-w-7xl flex-wrap items-center justify-between gap-3 rounded-2xl border-3 border-[#2b211c] bg-[#fff7e6] px-4 py-2.5 shadow-md">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-xl border-2 border-[#2b211c] bg-[#ffd93d] px-2.5 py-1 text-sm font-extrabold">
            My Shop!
          </span>
          <input
            type="text"
            value={state.studentName}
            disabled={state.locked}
            onChange={(e) => {
              setSaveError('');
              setState((prev) => ({ ...prev, studentName: e.target.value }));
            }}
            placeholder="Your Name"
            className={`w-36 sm:w-44 rounded-xl border-2 bg-white px-3 py-1 text-sm font-bold focus:outline-none disabled:opacity-65 ${
              !state.studentName.trim() ? 'border-[#d7263d]' : 'border-[#2b211c]'
            }`}
          />
          <input
            type="text"
            value={state.studentClass}
            disabled={state.locked}
            onChange={(e) => {
              setSaveError('');
              setState((prev) => ({ ...prev, studentClass: e.target.value }));
            }}
            placeholder="Class (e.g. 2A)"
            className={`w-28 sm:w-32 rounded-xl border-2 bg-white px-3 py-1 text-sm font-bold focus:outline-none disabled:opacity-65 ${
              !state.studentClass.trim() ? 'border-[#d7263d]' : 'border-[#2b211c]'
            }`}
          />
        </div>

        <button
          type="button"
          onClick={() => setTeacherOpen(true)}
          className="retro-btn rounded-xl bg-white px-3 py-1.5 text-sm font-extrabold text-[#2b211c] flex items-center gap-1.5"
        >
          <KeyRound className="h-4 w-4" />
          Teacher
        </button>
      </header>

      {/* Main Workspace: Poster on Left, Controls on Right */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 lg:grid-cols-[1.18fr_0.82fr] lg:items-start">
        {/* LEFT: Interactive Poster */}
        <section className="shop-poster-shadow relative overflow-hidden rounded-[32px] border-4 border-[#2b211c] bg-[#fff5dc] p-2.5 sm:p-3.5">
          <div className="relative overflow-hidden rounded-[24px] border-3 border-[#2b211c]">
            {/* Upper Coral Wall + Sunburst */}
            <div
              className="relative px-3 pt-4 pb-2 sm:px-6"
              style={{
                background:
                  'radial-gradient(circle at 50% 62%, rgba(255,224,182,0.55) 0%, rgba(255,224,182,0) 56%), linear-gradient(180deg, #ff8588 0%, #f76372 100%)',
              }}
            >
              {/* Decorative Sparkles */}
              <Sparkles className="pointer-events-none absolute left-4 top-5 h-6 w-6 text-[#ffd93d] drop-shadow" />
              <Sparkles className="pointer-events-none absolute right-5 top-6 h-6 w-6 text-[#38bdf8] drop-shadow" />

              {/* Cloud Title Banner */}
              <div className="relative mx-auto mb-1 max-w-md rounded-full border-4 border-[#2b211c] bg-[#fff5d6] px-6 py-2 text-center shadow-md">
                <h1
                  className="text-3xl sm:text-5xl font-black tracking-wide select-none"
                  style={{ fontFamily: "'Chicken Pie', sans-serif" }}
                >
                  <span className="text-[#d7263d]" style={{ WebkitTextStroke: '1.5px #2b211c' }}>M</span>
                  <span className="text-[#1d4ed8]" style={{ WebkitTextStroke: '1.5px #2b211c' }}>y</span>{' '}
                  <span className="text-[#eab308]" style={{ WebkitTextStroke: '1.5px #2b211c' }}>s</span>
                  <span className="text-[#1d4ed8]" style={{ WebkitTextStroke: '1.5px #2b211c' }}>h</span>
                  <span className="text-[#d7263d]" style={{ WebkitTextStroke: '1.5px #2b211c' }}>o</span>
                  <span className="text-[#15803d]" style={{ WebkitTextStroke: '1.5px #2b211c' }}>p</span>
                  <span className="text-[#1d4ed8]" style={{ WebkitTextStroke: '1.5px #2b211c' }}>!</span>
                </h1>
              </div>

              {/* Storekeeper + Glass Counter Stage */}
              <div className="relative mx-auto mt-1 h-[380px] sm:h-[450px] max-w-[660px]">
                {/* LAYER 1: Animated Puppet-Pin Storekeeper BEHIND Counter */}
                <div className="pointer-events-none absolute inset-x-0 top-0 bottom-[105px] z-10 flex items-end justify-center">
                  <div className="h-[290px] w-[290px] sm:h-[345px] sm:w-[345px]">
                    <PuppetStorekeeper
                      mode={state.storekeeperMode}
                      preset={activePreset}
                      customCharacter={state.customCharacter}
                    />
                  </div>
                </div>

                {/* LAYER 1.5: Draped Curtain BEHIND Glass Case (hides storekeeper lower edge/feet) */}
                <div className="pointer-events-none absolute inset-x-[12.5%] bottom-[34px] z-[15] h-[155px] sm:h-[180px]">
                  <CounterCurtain />
                </div>

                {/* LAYER 2: Semi-Transparent Three.js 3D Glass Counter WITH 6 Items Inside */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[250px] sm:h-[290px]">
                  <GlassCounter3D items={state.items} canvasRefOut={glassCanvasRef} />
                </div>

                {/* LAYER 3: Interactive Hitboxes for the 6 Shelf Slots */}
                <div className="absolute inset-x-0 bottom-0 z-30 h-[250px] sm:h-[290px]">
                  {/* Top Shelf (slots 0, 1, 2) */}
                  <div className="absolute inset-x-[13%] top-[21%] h-[29%] grid grid-cols-3 gap-x-3 px-2">
                    {[0, 1, 2].map((slotIdx) => {
                      const item = itemBySlot(slotIdx);
                      return (
                        <div
                          key={slotIdx}
                          className="group relative flex h-full min-h-0 items-end justify-center pb-1"
                        >
                          {item ? (
                            !state.locked && (
                              <div className="absolute inset-0 flex items-center justify-center gap-1 opacity-0 transition group-hover:opacity-100">
                                <button
                                  type="button"
                                  onClick={() => setSpinModalSlot(slotIdx)}
                                  title="Spin in 3D"
                                  className="rounded-lg border-2 border-[#2b211c] bg-[#38bdf8] p-1 text-[#2b211c] shadow"
                                >
                                  <Rotate3d className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDrawSlot(slotIdx)}
                                  title="Edit item"
                                  className="rounded-lg border-2 border-[#2b211c] bg-[#ffd93d] p-1 text-[#2b211c] shadow"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteItem(slotIdx)}
                                  title="Remove item"
                                  className="rounded-lg border-2 border-[#2b211c] bg-[#ffe4e6] p-1 text-[#d7263d] shadow"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )
                          ) : (
                            !state.locked && (
                              <button
                                type="button"
                                onClick={() => setDrawSlot(slotIdx)}
                                className="mb-1 flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl border-2 border-dashed border-[#134e6f]/45 bg-white/30 text-[#134e6f] opacity-75 transition hover:opacity-100 hover:bg-white/60 hover:scale-105"
                                title={`Draw item #${slotIdx + 1}`}
                              >
                                <Plus className="h-4 w-4" />
                              </button>
                            )
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Bottom Shelf (slots 3, 4, 5) */}
                  <div className="absolute inset-x-[13%] top-[53%] h-[29%] grid grid-cols-3 gap-x-3 px-2">
                    {[3, 4, 5].map((slotIdx) => {
                      const item = itemBySlot(slotIdx);
                      return (
                        <div
                          key={slotIdx}
                          className="group relative flex h-full min-h-0 items-end justify-center pb-1"
                        >
                          {item ? (
                            !state.locked && (
                              <div className="absolute inset-0 flex items-center justify-center gap-1 opacity-0 transition group-hover:opacity-100">
                                <button
                                  type="button"
                                  onClick={() => setSpinModalSlot(slotIdx)}
                                  title="Spin in 3D"
                                  className="rounded-lg border-2 border-[#2b211c] bg-[#38bdf8] p-1 text-[#2b211c] shadow"
                                >
                                  <Rotate3d className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDrawSlot(slotIdx)}
                                  title="Edit item"
                                  className="rounded-lg border-2 border-[#2b211c] bg-[#ffd93d] p-1 text-[#2b211c] shadow"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteItem(slotIdx)}
                                  title="Remove item"
                                  className="rounded-lg border-2 border-[#2b211c] bg-[#ffe4e6] p-1 text-[#d7263d] shadow"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )
                          ) : (
                            !state.locked && (
                              <button
                                type="button"
                                onClick={() => setDrawSlot(slotIdx)}
                                className="mb-1 flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl border-2 border-dashed border-[#134e6f]/45 bg-white/30 text-[#134e6f] opacity-75 transition hover:opacity-100 hover:bg-white/60 hover:scale-105"
                                title={`Draw item #${slotIdx + 1}`}
                              >
                                <Plus className="h-4 w-4" />
                              </button>
                            )
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Lower Blue Tiled Floor + Sentence Box */}
            <div
              className="px-3 pb-4 pt-3 sm:px-6 sm:pb-6"
              style={{
                backgroundColor: '#1b6fa8',
                backgroundImage:
                  'linear-gradient(to right, rgba(13,56,89,0.28) 2px, transparent 2px), linear-gradient(to bottom, rgba(13,56,89,0.28) 2px, transparent 2px)',
                backgroundSize: '54px 48px',
              }}
            >
              <SentenceBox
                fontId={state.fontId}
                rows={state.rows}
                locked={state.locked}
                onChangeBlank={handleBlankChange}
              />
            </div>
          </div>
        </section>

        {/* RIGHT: Studio Controls */}
        <aside className="flex flex-col gap-4">
          {/* 1. Storekeeper Selector */}
          <div className="rounded-3xl border-4 border-[#2b211c] bg-[#fff7e6] p-4 shadow-md">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-[#2b211c]">
                1. Choose Storekeeper
              </h2>
              <button
                type="button"
                disabled={state.locked}
                onClick={() => setCharModalOpen(true)}
                className={`retro-btn rounded-xl px-3 py-1.5 text-xs sm:text-sm font-extrabold flex items-center gap-1.5 ${
                  state.storekeeperMode === 'custom'
                    ? 'bg-[#4ade80] text-[#2b211c]'
                    : 'bg-[#ffd93d] text-[#2b211c]'
                }`}
              >
                <Camera className="h-4 w-4" />
                {state.customCharacter ? 'Edit My Character' : 'Make My Own!'}
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {STOREKEEPER_PRESETS.map((preset) => {
                const selected =
                  state.storekeeperMode === 'preset' && state.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={state.locked}
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        storekeeperMode: 'preset',
                        presetId: preset.id,
                      }))
                    }
                    className={`flex flex-col items-center rounded-2xl border-2 p-1.5 transition ${
                      selected
                        ? 'border-[#2b211c] bg-[#ffd93d] ring-2 ring-[#2b211c]'
                        : 'border-[#2b211c]/25 bg-white hover:border-[#2b211c]'
                    }`}
                  >
                    <img
                      src={preset.src}
                      alt={preset.name}
                      className="h-14 w-14 object-contain"
                    />
                    <span className="mt-0.5 truncate w-full text-center text-[11px] font-extrabold text-[#2b211c]">
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>

            {state.storekeeperMode === 'custom' && state.customCharacter && (
              <div className="mt-2.5 flex items-center justify-between rounded-xl border-2 border-[#2b211c] bg-[#dcfce7] px-3 py-1.5 text-xs font-extrabold text-[#166534]">
                <span className="flex items-center gap-1.5">
                  <UserPlus className="h-4 w-4" />
                  Using your custom photo + body character!
                </span>
                <button
                  type="button"
                  disabled={state.locked}
                  onClick={() => setCharModalOpen(true)}
                  className="underline"
                >
                  Edit
                </button>
              </div>
            )}
          </div>

          {/* 2. Font Picker ("Choose a font!") */}
          <div className="rounded-3xl border-4 border-[#2b211c] bg-[#fff7e6] p-4 shadow-md">
            <div className="mb-2.5 flex items-center gap-2">
              <Type className="h-5 w-5 text-[#2b211c]" />
              <h2 className="text-lg font-extrabold text-[#2b211c]">
                2. Choose a font!
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {FONT_OPTIONS.map((font) => {
                const active = state.fontId === font.id;
                return (
                  <button
                    key={font.id}
                    type="button"
                    disabled={state.locked}
                    onClick={() =>
                      setState((prev) => ({ ...prev, fontId: font.id }))
                    }
                    style={{ fontFamily: font.family }}
                    className={`retro-btn rounded-xl px-2.5 py-2 text-sm font-bold text-[#2b211c] ${
                      active ? 'bg-[#38bdf8]' : 'bg-white'
                    }`}
                  >
                    {font.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Draw Items (Max 6) */}
          <div className="rounded-3xl border-4 border-[#2b211c] bg-[#fff7e6] p-4 shadow-md">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-[#2b211c]">
                3. Draw Shop Items
              </h2>
              <div className="flex items-center gap-2">
                {state.items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSpinModalSlot(state.items[0].slotIndex)}
                    className="retro-btn rounded-xl bg-[#38bdf8] px-2.5 py-1 text-xs font-extrabold text-[#2b211c] flex items-center gap-1"
                  >
                    <Rotate3d className="h-3.5 w-3.5" />
                    Spin!
                  </button>
                )}
                <span className="rounded-lg bg-[#ffe4e6] px-2.5 py-0.5 text-xs font-extrabold text-[#d7263d]">
                  {state.items.length} / 6 items
                </span>
              </div>
            </div>
            <p className="mb-2.5 text-xs font-semibold text-[#6b5a4e]">
              Tap any box (or tap + inside the glass case) to draw an item!
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2, 3, 4, 5].map((slotIdx) => {
                const item = itemBySlot(slotIdx);
                return (
                  <div
                    key={slotIdx}
                    className="relative flex h-16 items-center justify-center rounded-2xl border-2 border-[#2b211c]/30 bg-white p-1"
                  >
                    {item ? (
                      <>
                        <button
                          type="button"
                          disabled={state.locked}
                          onClick={() => setDrawSlot(slotIdx)}
                          className="flex h-full w-full items-center justify-center"
                          title={`Edit item #${slotIdx + 1}`}
                        >
                          <img
                            src={item.dataUrl}
                            alt={`Item ${slotIdx + 1}`}
                            className="max-h-12 max-w-full object-contain"
                          />
                        </button>
                        {!state.locked && (
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(slotIdx)}
                            className="absolute -right-1.5 -top-1.5 rounded-full border-2 border-[#2b211c] bg-[#ffe4e6] p-0.5 text-[#d7263d]"
                            title="Remove"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={state.locked}
                        onClick={() => setDrawSlot(slotIdx)}
                        className="flex h-full w-full flex-col items-center justify-center gap-0.5 text-xs font-bold text-[#6b5a4e] hover:text-[#2b211c]"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Item {slotIdx + 1}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4. Big "Finished!" Button */}
          <div className="rounded-3xl border-4 border-[#2b211c] bg-[#fff7e6] p-4 shadow-md">
            {!hasNameAndClass && !state.locked && (
              <p className="mb-2.5 rounded-xl border-2 border-[#d7263d]/40 bg-[#ffe4e6] px-3 py-1.5 text-center text-xs font-extrabold text-[#9f1239]">
                Write your Name and Class at the top to unlock saving!
              </p>
            )}
            <button
              type="button"
              disabled={!hasNameAndClass || saving || state.locked}
              onClick={handleFinished}
              className="retro-btn w-full rounded-2xl bg-[#22c55e] py-4 text-2xl font-black tracking-wide text-white flex items-center justify-center gap-2.5"
            >
              {saving ? (
                <>
                  <Loader2 className="h-7 w-7 animate-spin" />
                  Sending...
                </>
              ) : state.locked ? (
                <>
                  <CheckCircle2 className="h-7 w-7" />
                  Saved!
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-7 w-7" />
                  Finished!
                </>
              )}
            </button>

            {saveMessage && (
              <p className="mt-2.5 rounded-xl border-2 border-[#16a34a]/40 bg-[#dcfce7] px-3 py-2 text-center text-sm font-extrabold text-[#166534]">
                {saveMessage}
              </p>
            )}

            <button
              type="button"
              disabled={!hasNameAndClass || savingHtml}
              onClick={() => void handleSaveHtml5()}
              className="retro-btn mt-2.5 w-full rounded-xl bg-[#ffd93d] py-2.5 text-sm font-extrabold text-[#2b211c] flex items-center justify-center gap-2"
            >
              <Download className="h-4 w-4" />
              {savingHtml ? 'Sending to Drive...' : 'Save Interactive HTML5 to Google Drive'}
            </button>
            {saveError && (
              <div className="mt-2.5 rounded-xl border-2 border-[#e11d48]/40 bg-[#ffe4e6] px-3 py-2 text-center text-sm font-bold text-[#9f1239]">
                <p>{saveError}</p>
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg border-2 border-[#2b211c] bg-white px-3 py-1 text-xs font-extrabold text-[#2b211c]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download HQ PDF Instead
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Modals */}
      <ItemDrawModal
        isOpen={drawSlot !== null}
        slotIndex={drawSlot ?? 0}
        initialDataUrl={
          drawSlot !== null ? itemBySlot(drawSlot)?.dataUrl ?? null : null
        }
        onClose={() => setDrawSlot(null)}
        onSaveItem={(dataUrl, dims) => {
          if (drawSlot !== null) {
            handleSaveItem(drawSlot, dataUrl, dims);
          }
        }}
      />

      <CustomCharacterCreatorModal
        isOpen={charModalOpen}
        title="Make Your Storekeeper!"
        subtitle="Step 1: Draw the body. Step 2: Take a photo, upload a picture, or draw a head!"
        initialCharacter={state.customCharacter}
        onClose={() => setCharModalOpen(false)}
        onComplete={handleCustomCharacterComplete}
      />

      <TeacherModal
        isOpen={teacherOpen}
        locked={state.locked}
        onClose={() => setTeacherOpen(false)}
        onUnlock={() => setState((prev) => ({ ...prev, locked: false }))}
        onResetAll={() => {
          localStorage.removeItem(STORAGE_KEY);
          setState(DEFAULT_SHOP_STATE);
          setSaveMessage('');
          setSaveError('');
        }}
      />

      <SpinShowcaseModal
        isOpen={spinModalSlot !== null}
        items={state.items}
        initialSlot={spinModalSlot ?? 0}
        onClose={() => setSpinModalSlot(null)}
      />
    </div>
  );
}

export default App;
