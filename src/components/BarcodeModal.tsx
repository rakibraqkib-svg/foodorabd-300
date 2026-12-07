import React, { useEffect, useState } from 'react';
import { Barcode, Check, Copy, Download, Printer, X } from 'lucide-react';
import { encodeCode128B } from '../lib/barcode';
import type { Lang } from '../types/marketplace';
import { BarcodeGraphic } from './BarcodeGraphic';

export interface BarcodeCodeOption {
  id: string;
  label: string;
  value: string;
  caption?: string;
}

interface BarcodeModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  value?: string;
  codes?: BarcodeCodeOption[];
  metaLines?: string[];
  lang: Lang;
}

export function BarcodeModal({
  open,
  onClose,
  title,
  subtitle,
  value,
  codes,
  metaLines,
  lang,
}: BarcodeModalProps) {
  const options: BarcodeCodeOption[] =
    codes && codes.length > 0
      ? codes
      : value
      ? [{ id: 'primary', label: lang === 'bn' ? 'অর্ডার কোড' : 'Order Code', value }]
      : [];

  const [selectedId, setSelectedId] = useState<string>(options[0]?.id || 'primary');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open && options[0]) {
      setSelectedId(options[0].id);
      setCopied(false);
    }
  }, [open, title, value, codes?.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || options.length === 0) return null;

  const activeOption = options.find((o) => o.id === selectedId) || options[0];
  const encoded = encodeCode128B(activeOption.value);

  const handleCopy = () => {
    navigator.clipboard?.writeText(encoded.value).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPng = () => {
    const scale = 3;
    const barHeight = 140;
    const padX = 24;
    const padTop = 36;
    const padBottom = 56;
    const canvasWidth = encoded.totalModules * scale + padX * 2;
    const canvasHeight = barHeight + padTop + padBottom;

    const canvas = document.createElement('canvas');
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    ctx.fillStyle = '#E21B70';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`FOODRON · ${activeOption.label.toUpperCase()}`, canvasWidth / 2, 22);

    ctx.fillStyle = '#111827';
    for (const bar of encoded.bars) {
      ctx.fillRect(padX + bar.x * scale, padTop, bar.width * scale, barHeight);
    }

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(encoded.value, canvasWidth / 2, padTop + barHeight + 28);

    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `foodron-barcode-${encoded.value.toLowerCase().replace(/[^a-z0-9_-]/g, '-')}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid="barcode-modal"
      className="fixed inset-0 z-[9999] bg-black/55 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl text-center relative"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 print:hidden"
          aria-label="Close Barcode Modal"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex flex-col items-center space-y-1">
          <div className="w-10 h-10 rounded-2xl bg-[#FFF0F6] text-[#E21B70] flex items-center justify-center mb-1">
            <Barcode className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-base text-[#2E3138]">{title}</h3>
          {subtitle && <p className="text-xs text-neutral-500">{subtitle}</p>}
        </div>

        {options.length > 1 && (
          <div
            role="tablist"
            aria-label="Barcode type"
            className="flex flex-wrap items-center justify-center gap-1.5 print:hidden"
          >
            {options.map((opt) => {
              const active = opt.id === activeOption.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedId(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                    active
                      ? 'bg-[#E21B70] text-white border-[#E21B70]'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:border-[#E21B70]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        <div
          id="foodron-printable-barcode-label"
          className="bg-white p-5 rounded-2xl border-2 border-dashed border-neutral-200 flex flex-col items-center justify-center space-y-2.5"
        >
          <div className="w-full flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-neutral-400 border-b border-neutral-100 pb-1.5">
            <span className="text-[#E21B70]">FOODRON CODE-128</span>
            <span>{activeOption.label}</span>
          </div>

          <BarcodeGraphic
            value={activeOption.value}
            barHeight={78}
            className="w-full py-1"
            testId="barcode-modal-graphic"
          />

          {activeOption.caption && (
            <p className="text-[11px] text-neutral-500">{activeOption.caption}</p>
          )}

          {metaLines && metaLines.length > 0 && (
            <div className="w-full pt-2 border-t border-neutral-100 text-[11px] text-neutral-600 space-y-0.5 text-left">
              {metaLines.map((line, i) => (
                <p key={i} className="truncate">
                  {line}
                </p>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 print:hidden">
          <button
            type="button"
            onClick={handleCopy}
            className="py-2.5 px-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? (lang === 'bn' ? 'কপি!' : 'Copied!') : lang === 'bn' ? 'কপি' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="py-2.5 px-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'প্রিন্ট' : 'Print'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            className="py-2.5 px-2.5 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'ডাউনলোড' : 'Save PNG'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
