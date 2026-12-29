import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Lang } from '../types/marketplace';

interface PWAInstallButtonProps {
  lang: Lang;
  variant?: 'topbar' | 'footer' | 'mobileBanner';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang,
  variant = 'topbar',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  if (variant === 'mobileBanner' && dismissed) {
    return null;
  }

  const label =
    lang === 'bn'
      ? isIOS
        ? 'হোম স্ক্রিনে যোগ করুন'
        : 'অ্যাপ ইনস্টল'
      : isIOS
      ? 'Add App'
      : 'Install App';

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'topbar' ? (
        <button
          type="button"
          data-testid="pwa-install-btn-topbar"
          onClick={handleClick}
          className="hidden sm:inline-flex px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 font-semibold text-xs text-white items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          {isIOS ? (
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Download className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{label}</span>
        </button>
      ) : variant === 'mobileBanner' ? (
        <div
          data-testid="pwa-install-banner-mobile"
          className="sm:hidden mx-2.5 mt-2 rounded-xl border border-neutral-200 bg-white px-3 py-2.5 flex items-center justify-between gap-2.5 shadow-xs"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Foodron BD"
              className="w-9 h-9 rounded-lg shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#2E3138] truncate">
                {lang === 'bn' ? 'Foodron BD অ্যাপ ইনস্টল করুন' : 'Install Foodron BD App'}
              </p>
              <p className="text-[11px] text-neutral-500 truncate">
                {lang === 'bn'
                  ? 'হোম স্ক্রিন থেকে দ্রুত অর্ডার করুন'
                  : 'Faster ordering from your home screen'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleClick}
              className="px-2.5 py-1.5 rounded-lg bg-[#E21B70] hover:bg-[#c81663] text-white text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer"
            >
              {lang === 'bn' ? 'ইনস্টল' : 'Install'}
            </button>
            <button
              type="button"
              aria-label="Dismiss install banner"
              onClick={() => setDismissed(true)}
              className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          data-testid="pwa-install-btn-footer"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 hover:text-white hover:underline transition-colors text-left font-semibold cursor-pointer"
        >
          {isIOS ? (
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Download className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>
            {lang === 'bn' ? 'মোবাইল অ্যাপ ইনস্টল করুন (PWA)' : 'Install Mobile App (PWA)'}
          </span>
        </button>
      )}

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="pwa-ios-guide-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-neutral-200 p-5 shadow-xl space-y-3 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/pwa-192x192.png"
                  alt="Foodron BD"
                  className="w-10 h-10 rounded-xl shrink-0"
                />
                <div>
                  <h3 className="text-sm font-bold text-[#2E3138]">
                    {lang === 'bn'
                      ? 'iPhone / iPad-এ ইনস্টল করুন'
                      : 'Install on iPhone / iPad'}
                  </h3>
                  <p className="text-[11px] text-neutral-500">Foodron BD</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close install guide"
                onClick={() => setShowIOSGuide(false)}
                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-2 text-xs text-neutral-700 leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-[#FFF0F6] text-[#E21B70] font-bold text-[11px] flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  {lang === 'bn' ? (
                    <>
                      Safari নিচের বারে <strong>Share</strong>{' '}
                      <Share className="inline w-3.5 h-3.5 align-text-bottom text-[#E21B70]" />{' '}
                      বাটনে ট্যাপ করুন।
                    </>
                  ) : (
                    <>
                      Tap the <strong>Share</strong>{' '}
                      <Share className="inline w-3.5 h-3.5 align-text-bottom text-[#E21B70]" />{' '}
                      button in the Safari toolbar.
                    </>
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-[#FFF0F6] text-[#E21B70] font-bold text-[11px] flex items-center justify-center shrink-0">
                  2
                </span>
                <span>
                  {lang === 'bn' ? (
                    <>
                      নিচে স্ক্রোল করে <strong>Add to Home Screen</strong> নির্বাচন করুন।
                    </>
                  ) : (
                    <>
                      Scroll down and tap <strong>Add to Home Screen</strong>.
                    </>
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-[#FFF0F6] text-[#E21B70] font-bold text-[11px] flex items-center justify-center shrink-0">
                  3
                </span>
                <span>
                  {lang === 'bn' ? (
                    <>
                      উপরে <strong>Add</strong> চাপলেই অ্যাপ আইকন আপনার হোম স্ক্রিনে চলে আসবে।
                    </>
                  ) : (
                    <>
                      Tap <strong>Add</strong> to launch Foodron BD right from your home screen.
                    </>
                  )}
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2 rounded-xl bg-[#E21B70] hover:bg-[#c81663] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {lang === 'bn' ? 'বুঝেছি' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
