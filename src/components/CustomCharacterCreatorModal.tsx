import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Check,
  ImagePlus,
  Loader2,
  Pencil,
  RotateCcw,
  RotateCw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CustomCharacterData } from '../types';
import { DrawingCanvas } from './DrawingCanvas';
import { extractFeatheredHead, warmUpHeadSegmenter } from '../utils/headSegmenter';

interface CustomCharacterCreatorModalProps {
  isOpen: boolean;
  title: string;
  subtitle: string;
  initialCharacter?: CustomCharacterData | null;
  onClose: () => void;
  onComplete: (character: CustomCharacterData) => void;
}

export const CustomCharacterCreatorModal: React.FC<
  CustomCharacterCreatorModalProps
> = ({ isOpen, title, subtitle, initialCharacter, onClose, onComplete }) => {
  const [bodyDataUrl, setBodyDataUrl] = useState<string | null>(null);
  const [headDataUrl, setHeadDataUrl] = useState<string | null>(null);
  const [headX, setHeadX] = useState(0.5);
  const [headY, setHeadY] = useState(0.24);
  const [headScale, setHeadScale] = useState(1.0);
  const [headTilt, setHeadTilt] = useState(0);

  const [step, setStep] = useState<'draw-body' | 'attach-head'>('draw-body');
  const [cameraActive, setCameraActive] = useState(false);
  const [drawHeadActive, setDrawHeadActive] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [cameraError, setCameraError] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraFileRef = useRef<HTMLInputElement | null>(null);
  const galleryFileRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setDrawHeadActive(false);
      return;
    }
    warmUpHeadSegmenter();
    setStep('draw-body');
    setDrawHeadActive(false);
    setStatusNote('');
    setCameraError('');
    if (initialCharacter) {
      setBodyDataUrl(initialCharacter.bodyDataUrl);
      setHeadDataUrl(initialCharacter.headDataUrl);
      setHeadX(initialCharacter.headX ?? 0.5);
      setHeadY(initialCharacter.headY ?? 0.24);
      setHeadScale(initialCharacter.headScale ?? 1.0);
      setHeadTilt(initialCharacter.headTilt ?? 0);
    } else {
      setBodyDataUrl(null);
      setHeadDataUrl(null);
      setHeadX(0.5);
      setHeadY(0.24);
      setHeadScale(1.0);
      setHeadTilt(0);
    }
  }, [isOpen, initialCharacter]);

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const handleOpenCamera = async () => {
    setCameraError('');
    setDrawHeadActive(false);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      cameraFileRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setCameraError('Camera permission unavailable — opening photo picker instead.');
      cameraFileRef.current?.click();
    }
  };

  const processHeadSource = async (src: string) => {
    setIsProcessing(true);
    setStatusNote('Cutting out head shape...');
    try {
      const result = await extractFeatheredHead(src);
      setHeadDataUrl(result.dataUrl);
      setStatusNote(
        result.detectedFace
          ? 'Head cut out! Use the arrows to place it on your character.'
          : 'Head ready! Use the arrows to place it on your character.'
      );
    } catch {
      setStatusNote('Could not process that photo. Try another one or draw the head!');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCaptureVideo = async () => {
    const video = videoRef.current;
    if (!video) return;
    const w = video.videoWidth || 640;
    const h = video.videoHeight || 640;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // Mirror selfie capture
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/png');
    stopCamera();
    await processHeadSource(dataUrl);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        await processHeadSource(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-[28px] storybook-border storybook-shadow bg-[#fffaf0] p-4 sm:p-6 flex flex-col gap-4 max-h-[95vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#3a2e28]">{title}</h2>
            <p className="text-sm sm:text-base text-[#3a2e28]/80">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-11 h-11 rounded-full storybook-btn bg-[#ffd93d] flex items-center justify-center shrink-0"
            aria-label="Close"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Step Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setStep('draw-body');
            }}
            className={`px-4 py-2 rounded-xl storybook-border font-bold text-base cursor-pointer ${
              step === 'draw-body' ? 'bg-[#ffd93d]' : 'bg-white/80'
            }`}
          >
            1. Draw Character Body
          </button>
          <button
            type="button"
            onClick={() => {
              if (!bodyDataUrl) {
                setStatusNote('Draw and save your character body first, or attach a head!');
              }
              setStep('attach-head');
            }}
            className={`px-4 py-2 rounded-xl storybook-border font-bold text-base cursor-pointer ${
              step === 'attach-head' ? 'bg-[#ffd93d]' : 'bg-white/80'
            }`}
          >
            2. Add / Adjust Photo Head (Optional)
          </button>
        </div>

        {step === 'draw-body' ? (
          <div className="flex flex-col items-center gap-3">
            <DrawingCanvas
              mode="object"
              canvasWidth={480}
              canvasHeight={420}
              initialDataUrl={bodyDataUrl}
              exportLabel={headDataUrl ? 'Save Body & Adjust Head' : 'Save Character'}
              onExport={(dataUrl) => {
                setBodyDataUrl(dataUrl);
                if (headDataUrl) {
                  setStep('attach-head');
                } else {
                  onComplete({
                    bodyDataUrl: dataUrl,
                    headDataUrl: null,
                    headX,
                    headY,
                    headScale,
                    headTilt,
                  });
                }
              }}
              onCancel={onClose}
            />
            <button
              type="button"
              onClick={() => setStep('attach-head')}
              className="px-4 py-2 rounded-xl storybook-border bg-[#e0f2fe] font-bold text-sm sm:text-base cursor-pointer hover:bg-[#bae6fd]"
            >
              Want to take a photo for the head? Click here after saving your body!
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            {/* Left: Preview Stage */}
            <div className="flex flex-col items-center gap-3">
              <div className="relative w-full max-w-[340px] aspect-square rounded-2xl storybook-border bg-white overflow-hidden flex items-center justify-center">
                {bodyDataUrl ? (
                  <img
                    src={bodyDataUrl}
                    alt="Drawn body"
                    className="w-full h-full object-contain pointer-events-none"
                  />
                ) : (
                  <div className="text-center p-4 text-[#3a2e28]/60 font-bold">
                    No body drawn yet — go to Step 1 to draw a body, or just use a head!
                  </div>
                )}
                {headDataUrl && (
                  <img
                    src={headDataUrl}
                    alt="Attached head"
                    className="absolute object-contain pointer-events-none drop-shadow-[0_3px_5px_rgba(0,0,0,0.25)]"
                    style={{
                      left: `${headX * 100}%`,
                      top: `${headY * 100}%`,
                      width: `${38 * headScale}%`,
                      height: 'auto',
                      transform: `translate(-50%, -50%) rotate(${headTilt}deg)`,
                    }}
                  />
                )}
              </div>

              {/* Position / Scale / Tilt Controls */}
              {headDataUrl && (
                <div className="w-full max-w-[340px] rounded-2xl storybook-border bg-[#fff4dd] p-3 flex flex-col gap-2">
                  <div className="text-sm font-bold text-center">Adjust Head Position</div>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setHeadX((v) => Math.max(0.1, v - 0.04))}
                      className="p-2 rounded-xl storybook-border bg-white cursor-pointer"
                      aria-label="Move head left"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeadY((v) => Math.max(0.08, v - 0.04))}
                      className="p-2 rounded-xl storybook-border bg-white cursor-pointer"
                      aria-label="Move head up"
                    >
                      <ArrowUp className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeadY((v) => Math.min(0.9, v + 0.04))}
                      className="p-2 rounded-xl storybook-border bg-white cursor-pointer"
                      aria-label="Move head down"
                    >
                      <ArrowDown className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeadX((v) => Math.min(0.9, v + 0.04))}
                      className="p-2 rounded-xl storybook-border bg-white cursor-pointer"
                      aria-label="Move head right"
                    >
                      <ArrowRight className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setHeadScale((v) => Math.max(0.45, v - 0.1))}
                      className="p-2 rounded-xl storybook-border bg-white cursor-pointer"
                      aria-label="Shrink head"
                    >
                      <ZoomOut className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeadScale((v) => Math.min(2.0, v + 0.1))}
                      className="p-2 rounded-xl storybook-border bg-white cursor-pointer"
                      aria-label="Enlarge head"
                    >
                      <ZoomIn className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeadTilt((v) => v - 8)}
                      className="p-2 rounded-xl storybook-border bg-white cursor-pointer"
                      aria-label="Tilt left"
                    >
                      <RotateCcw className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeadTilt((v) => v + 8)}
                      className="p-2 rounded-xl storybook-border bg-white cursor-pointer"
                      aria-label="Tilt right"
                    >
                      <RotateCw className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeadDataUrl(null)}
                      className="p-2 rounded-xl storybook-border bg-[#fee2e2] text-[#dc2626] cursor-pointer"
                      aria-label="Remove head"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Photo / Draw Head Tools */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleOpenCamera}
                  className="flex-1 min-w-[130px] py-3 px-4 rounded-2xl storybook-btn bg-[#38bdf8] font-bold flex items-center justify-center gap-2"
                >
                  <Camera className="w-5 h-5" />
                  <span>Take Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setDrawHeadActive(false);
                    galleryFileRef.current?.click();
                  }}
                  className="flex-1 min-w-[130px] py-3 px-4 rounded-2xl storybook-btn bg-[#ffd93d] font-bold flex items-center justify-center gap-2"
                >
                  <ImagePlus className="w-5 h-5" />
                  <span>Upload Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setDrawHeadActive((v) => !v);
                  }}
                  className="flex-1 min-w-[130px] py-3 px-4 rounded-2xl storybook-btn bg-[#f472b6] font-bold flex items-center justify-center gap-2"
                >
                  <Pencil className="w-5 h-5" />
                  <span>Draw Head</span>
                </button>
              </div>

              <input
                ref={cameraFileRef}
                type="file"
                accept="image/*"
                capture="user"
                className="hidden"
                onChange={handleFileChange}
              />
              <input
                ref={galleryFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />

              {isProcessing && (
                <div className="p-4 rounded-2xl storybook-border bg-[#fff4dd] flex items-center gap-3 font-bold">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>{statusNote || 'Cutting out head...'}</span>
                </div>
              )}

              {!isProcessing && (statusNote || cameraError) && (
                <div className="p-3 rounded-2xl storybook-border bg-[#fff4dd] text-sm font-bold">
                  {cameraError || statusNote}
                </div>
              )}

              {cameraActive && (
                <div className="flex flex-col items-center gap-2 p-3 rounded-2xl storybook-border bg-white">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="w-full max-w-[280px] rounded-xl border-2 border-[#3a2e28] -scale-x-100"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleCaptureVideo}
                      className="px-4 py-2 rounded-xl storybook-btn bg-[#4ade80] font-bold"
                    >
                      Snap Photo!
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="px-4 py-2 rounded-xl storybook-btn bg-[#fee2e2] font-bold"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {drawHeadActive && (
                <div className="p-2 rounded-2xl storybook-border bg-white">
                  <DrawingCanvas
                    mode="face"
                    canvasWidth={320}
                    canvasHeight={340}
                    initialDataUrl={headDataUrl}
                    exportLabel="Use This Head"
                    onExport={(url) => {
                      setHeadDataUrl(url);
                      setDrawHeadActive(false);
                    }}
                    onCancel={() => setDrawHeadActive(false)}
                  />
                </div>
              )}

              <button
                type="button"
                disabled={!bodyDataUrl && !headDataUrl}
                onClick={() =>
                  onComplete({
                    bodyDataUrl,
                    headDataUrl,
                    headX,
                    headY,
                    headScale,
                    headTilt,
                  })
                }
                className="mt-2 w-full py-3.5 px-5 rounded-2xl storybook-btn bg-[#4ade80] text-xl font-bold flex items-center justify-center gap-2"
              >
                <Check className="w-6 h-6" />
                <span>Done! Put in Story</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
