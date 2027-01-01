import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, ShieldCheck, Upload, X, AlertCircle } from 'lucide-react';
import type { Lang } from '../types/marketplace';

interface SelfieCameraModalProps {
  open: boolean;
  lang: Lang;
  onCapture: (dataUrl: string) => void;
  onClose: () => void;
  onFallbackUpload: () => void;
}

export function SelfieCameraModal({
  open,
  lang,
  onCapture,
  onClose,
  onFallbackUpload,
}: SelfieCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<'starting' | 'ready' | 'captured' | 'error'>('starting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCapturedUrl(null);
    setErrorMsg(null);
    setStatus('starting');

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setStatus('error');
      setErrorMsg(
        lang === 'bn'
          ? 'এই ব্রাউজারে সরাসরি ক্যামেরা পাওয়া যায়নি। নিচের বাটন থেকে গ্যালারি বা ফোনের ক্যামেরা দিয়ে ছবি দিন।'
          : 'Live camera is unavailable in this browser. Use the upload button below to pick or snap a photo.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'user' },
          width: { ideal: 640 },
          height: { ideal: 640 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setStatus('ready');
    } catch (err: unknown) {
      stopCamera();
      setStatus('error');
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg(
          lang === 'bn'
            ? 'ক্যামেরার পারমিশন বন্ধ আছে। ব্রাউজার থেকে Allow করুন অথবা নিচের বাটন দিয়ে গ্যালারি থেকে ছবি আপলোড করুন।'
            : 'Camera permission was denied. Allow camera access or use Upload Photo below.'
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setErrorMsg(
          lang === 'bn'
            ? 'এই ডিভাইসে কোনো ক্যামেরা পাওয়া যায়নি। গ্যালারি থেকে পরিষ্কার ছবি আপলোড করুন।'
            : 'No camera device detected. Please upload a clear face photo from your device.'
        );
      } else {
        setErrorMsg(
          lang === 'bn'
            ? 'ক্যামেরা চালু করা যায়নি। আবার চেষ্টা করুন অথবা গ্যালারি থেকে ছবি দিন।'
            : 'Could not start the live camera. Retry or upload a photo from your device.'
        );
      }
    }
  }, [lang, stopCamera]);

  useEffect(() => {
    if (!open) {
      stopCamera();
      setCapturedUrl(null);
      setErrorMsg(null);
      return;
    }
    void startCamera();
    return () => {
      stopCamera();
    };
  }, [open, startCamera, stopCamera]);

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const size = 400;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Center-crop to square and mirror horizontally to match preview
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const side = Math.min(vw, vh);
    const sx = (vw - side) / 2;
    const sy = (vh - side) / 2;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, side, side, 0, 0, size, size);
    ctx.restore();

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    stopCamera();
    setCapturedUrl(dataUrl);
    setStatus('captured');
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'bn' ? 'লাইভ সেলফি ক্যামেরা' : 'Live Selfie Camera'}
      data-testid="selfie-camera-modal"
      className="fixed inset-0 z-[1000] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 max-w-sm w-full overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-[#E21B70] shrink-0" />
            <h3 className="text-sm font-bold text-[#2E3138] dark:text-white truncate">
              {lang === 'bn' ? 'লাইভ সেলফি তুলুন' : 'Take Verification Selfie'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label={lang === 'bn' ? 'ক্যামেরা বন্ধ করুন' : 'Close camera'}
            className="cursor-pointer p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-neutral-900 flex items-center justify-center">
            {status === 'captured' && capturedUrl ? (
              <img
                src={capturedUrl}
                alt={lang === 'bn' ? 'তোলা সেলফি প্রিভিউ' : 'Captured selfie preview'}
                data-testid="selfie-captured-preview"
                className="w-full h-full object-cover"
              />
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover -scale-x-100 ${
                    status === 'ready' ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                {status === 'ready' && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-6 rounded-full border-2 border-dashed border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.32)]"
                  />
                )}
                {status === 'starting' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white text-xs font-medium">
                    <RefreshCw className="w-5 h-5 animate-spin text-[#E21B70]" />
                    <span>
                      {lang === 'bn' ? 'ক্যামেরা চালু হচ্ছে...' : 'Starting front camera...'}
                    </span>
                  </div>
                )}
                {status === 'error' && (
                  <div
                    data-testid="selfie-camera-error"
                    className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-5 text-center text-white"
                  >
                    <AlertCircle className="w-8 h-8 text-amber-400" />
                    <p className="text-xs leading-relaxed text-neutral-200">{errorMsg}</p>
                  </div>
                )}
              </>
            )}
          </div>

          <p className="text-[11px] text-center text-neutral-500 dark:text-neutral-400">
            {status === 'captured'
              ? lang === 'bn'
                ? 'মুখ স্পষ্ট দেখা গেলে "এই ছবি ব্যবহার করুন" চাপুন।'
                : 'If your face is clear, tap Use This Selfie.'
              : lang === 'bn'
              ? 'ভালো আলোতে মুখটি গোল ফ্রেমের মাঝখানে রেখে ছবি তুলুন।'
              : 'Keep your face centered inside the circle in good lighting.'}
          </p>

          <div className="flex flex-col gap-2">
            {status === 'ready' && (
              <button
                type="button"
                data-testid="selfie-capture-btn"
                onClick={handleSnap}
                className="cursor-pointer w-full py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold inline-flex items-center justify-center gap-2"
              >
                <Camera className="w-4 h-4" />
                <span>{lang === 'bn' ? 'ছবি তুলুন' : 'Capture Photo'}</span>
              </button>
            )}

            {status === 'captured' && capturedUrl && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="cursor-pointer py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-50 text-xs font-semibold text-neutral-800 dark:text-white inline-flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'আবার তুলুন' : 'Retake'}</span>
                </button>
                <button
                  type="button"
                  data-testid="selfie-use-btn"
                  onClick={() => {
                    onCapture(capturedUrl);
                    stopCamera();
                    onClose();
                  }}
                  className="cursor-pointer py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'ব্যবহার করুন' : 'Use Selfie'}</span>
                </button>
              </div>
            )}

            {status === 'error' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="cursor-pointer py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-50 text-xs font-semibold text-neutral-800 dark:text-white inline-flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'আবার চেষ্টা' : 'Retry Camera'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    onClose();
                    onFallbackUpload();
                  }}
                  className="cursor-pointer py-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'ছবি আপলোড' : 'Upload Photo'}</span>
                </button>
              </div>
            )}

            {status !== 'error' && (
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  onClose();
                  onFallbackUpload();
                }}
                className="cursor-pointer w-full py-2 rounded-xl text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'অথবা ফাইল/গ্যালারি থেকে দিন' : 'Or upload from device instead'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
