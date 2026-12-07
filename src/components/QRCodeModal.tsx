import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, QrCode, X, Copy, Check } from 'lucide-react';
import type { Lang } from '../types/marketplace';

interface QRCodeModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  value: string;
  lang: Lang;
}

export function QRCodeModal({ open, onClose, title, subtitle, value, lang }: QRCodeModalProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !value) return;
    QRCode.toDataURL(value, {
      width: 320,
      margin: 2,
      color: {
        dark: '#2E3138',
        light: '#FFFFFF',
      },
    })
      .then((url) => setDataUrl(url))
      .catch((err) => console.error('Failed to generate QR code:', err));
  }, [open, value]);

  if (!open) return null;

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `foodron-qr-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[9999] bg-black/55 flex items-center justify-center p-4 animate-fadeIn"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl w-full max-w-sm p-6 space-y-5 shadow-2xl text-center relative"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100"
          aria-label="Close QR Modal"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex flex-col items-center space-y-1">
          <div className="w-10 h-10 rounded-2xl bg-[#FFF0F6] text-[#E21B70] flex items-center justify-center mb-1">
            <QrCode className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-base text-[#2E3138]">{title}</h3>
          {subtitle && <p className="text-xs text-neutral-500">{subtitle}</p>}
        </div>

        <div className="bg-neutral-50 p-4 rounded-2xl border border-neutral-200 flex flex-col items-center justify-center">
          {dataUrl ? (
            <img src={dataUrl} alt="QR Code" className="w-56 h-56 rounded-xl shadow-xs" />
          ) : (
            <div className="w-56 h-56 flex items-center justify-center text-xs text-neutral-400">
              Generating QR Code...
            </div>
          )}
          <p className="text-[11px] text-neutral-500 mt-3 break-all font-mono">{value}</p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="py-2.5 px-3 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            <span>
              {copied ? (lang === 'bn' ? 'কপি হয়েছে!' : 'Copied!') : lang === 'bn' ? 'লিংক কপি' : 'Copy Link'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!dataUrl}
            className="py-2.5 px-3 rounded-xl bg-[#E21B70] hover:bg-[#C4135E] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Download className="w-4 h-4" />
            <span>{lang === 'bn' ? 'ডাউনলোড QR' : 'Download PNG'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
