import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Sparkles,
} from 'lucide-react';
import {
  computeGuideProgress,
  evaluateDynamicFieldGuide,
  formatStepLabel,
  inferFieldGuideKind,
  type FieldGuideFeedback,
  type GuideLang,
  type StepGuideItem,
} from '../lib/field-guide';

function toneClasses(tone: FieldGuideFeedback['tone']) {
  if (tone === 'error') {
    return {
      card: 'bg-red-950/95 border-red-400/70 text-white shadow-red-900/25',
      badge: 'bg-red-500 text-white',
      caret: 'bg-red-950 border-r border-b border-red-400/70',
      caretTop: 'bg-red-950 border-l border-t border-red-400/70',
      hint: 'text-red-200',
      icon: <AlertCircle className="w-3.5 h-3.5 text-red-300 shrink-0 mt-0.5" />,
    };
  }
  if (tone === 'warning') {
    return {
      card: 'bg-amber-950/95 border-amber-400/70 text-white shadow-amber-900/25',
      badge: 'bg-amber-500 text-amber-950',
      caret: 'bg-amber-950 border-r border-b border-amber-400/70',
      caretTop: 'bg-amber-950 border-l border-t border-amber-400/70',
      hint: 'text-amber-200',
      icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />,
    };
  }
  if (tone === 'valid') {
    return {
      card: 'bg-emerald-950/95 border-emerald-400/70 text-white shadow-emerald-900/25',
      badge: 'bg-emerald-500 text-white',
      caret: 'bg-emerald-950 border-r border-b border-emerald-400/70',
      caretTop: 'bg-emerald-950 border-l border-t border-emerald-400/70',
      hint: 'text-emerald-200',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />,
    };
  }
  return {
    card: 'bg-[#1F2229]/95 border-[#E21B70]/60 text-white shadow-black/30',
    badge: 'bg-[#E21B70] text-white',
    caret: 'bg-[#1F2229] border-r border-b border-[#E21B70]/60',
    caretTop: 'bg-[#1F2229] border-l border-t border-[#E21B70]/60',
    hint: 'text-pink-200',
    icon: <Lightbulb className="w-3.5 h-3.5 text-pink-300 shrink-0 mt-0.5" />,
  };
}

export interface FieldGuideNoteProps {
  step?: number;
  feedback: FieldGuideFeedback;
  lang: GuideLang;
  className?: string;
  children: React.ReactNode;
}

export function FieldGuideNote({
  step,
  feedback,
  lang,
  className = '',
  children,
}: FieldGuideNoteProps) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const open = hovered || focused;
  const styles = toneClasses(feedback.tone);

  return (
    <div
      data-field-guide-wrapped="true"
      className={`relative ${className}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocused(false);
        }
      }}
    >
      {children}

      {!open && feedback.tone === 'error' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-white animate-pulse z-20"
        />
      )}

      <div
        role="tooltip"
        aria-hidden={!open}
        data-testid={step ? `field-guide-tip-step-${step}` : 'field-guide-tip'}
        className={`pointer-events-none absolute left-0 bottom-full mb-2 z-[90] w-[min(300px,calc(100vw-2rem))] rounded-xl border px-3 py-2 text-[11px] leading-snug shadow-lg backdrop-blur-sm transition-all duration-150 ${
          styles.card
        } ${
          open
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 translate-y-1 scale-[0.98] invisible'
        }`}
      >
        <div className="flex items-start gap-2">
          {styles.icon}
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              {typeof step === 'number' && (
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wide ${styles.badge}`}>
                  {formatStepLabel(step, lang)}
                </span>
              )}
              <span className="font-bold text-[10px] uppercase tracking-wide opacity-90">
                {feedback.badge}
              </span>
            </div>
            <p className="font-medium text-[11px] text-white/95">{feedback.message}</p>
            {feedback.fixHint && (
              <p className={`text-[10.5px] font-semibold ${styles.hint}`}>{feedback.fixHint}</p>
            )}
          </div>
        </div>
        <span
          aria-hidden="true"
          className={`absolute left-5 -bottom-1.5 w-2.5 h-2.5 rotate-45 ${styles.caret}`}
        />
      </div>
    </div>
  );
}

export interface StepGuideSidebarProps {
  title: string;
  subtitle?: string;
  steps: StepGuideItem[];
  lang: GuideLang;
  compact?: boolean;
  className?: string;
}

export function StepGuideSidebar({
  title,
  subtitle,
  steps,
  lang,
  compact = false,
  className = '',
}: StepGuideSidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const progress = useMemo(() => computeGuideProgress(steps), [steps]);

  const handleStepClick = useCallback((step: StepGuideItem) => {
    if (!step.targetId) return;
    const el = document.getElementById(step.targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const focusable = el.matches('input, select, textarea, button')
        ? el
        : el.querySelector<HTMLElement>('input, select, textarea, button');
      focusable?.focus({ preventScroll: true });
    }
  }, []);

  const body = (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-semibold">
          <span className="text-neutral-600 dark:text-neutral-300">
            {lang === 'bn' ? 'অগ্রগতি' : 'Progress'}
          </span>
          <span className="text-[#E21B70] tabular-nums">
            {progress.completedCount}/{progress.totalCount}{' '}
            {lang === 'bn' ? 'ধাপ সম্পন্ন' : 'ready'}
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#E21B70] to-emerald-500 transition-all duration-300"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
      </div>

      {progress.activeStep && (
        <div
          className={`rounded-xl border px-2.5 py-2 text-[11px] ${
            progress.activeStep.status === 'error'
              ? 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200'
              : 'bg-[#FFF0F6] border-[#E21B70]/25 text-[#2E3138] dark:bg-pink-950/30 dark:border-pink-800 dark:text-pink-100'
          }`}
        >
          <p className="font-bold flex items-center gap-1.5">
            {progress.activeStep.status === 'error' ? (
              <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-[#E21B70] shrink-0" />
            )}
            <span>
              {progress.activeStep.status === 'error'
                ? lang === 'bn'
                  ? `সঠিক করুন (${formatStepLabel(progress.activeStep.stepNumber, lang)})`
                  : `Fix ${formatStepLabel(progress.activeStep.stepNumber, lang)}`
                : lang === 'bn'
                ? `এরপর করুন (${formatStepLabel(progress.activeStep.stepNumber, lang)})`
                : `Next: ${formatStepLabel(progress.activeStep.stepNumber, lang)}`}
            </span>
          </p>
          <p className="mt-0.5 leading-snug opacity-90">
            {progress.activeStep.errorMessage || progress.activeStep.hint}
          </p>
        </div>
      )}

      <ol className={`space-y-1.5 ${compact ? 'grid grid-cols-1 sm:grid-cols-2 gap-1.5 space-y-0' : ''}`}>
        {steps.map((step) => {
          const isDone = step.status === 'done';
          const isError = step.status === 'error';
          const isActive = step.status === 'active' || progress.activeStep?.id === step.id;
          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => handleStepClick(step)}
                className={`cursor-pointer w-full text-left flex items-start gap-2 rounded-xl border px-2.5 py-2 transition-all ${
                  isError
                    ? 'border-red-300 bg-red-50/70 dark:bg-red-950/30 dark:border-red-800'
                    : isDone
                    ? 'border-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/25 dark:border-emerald-800'
                    : isActive
                    ? 'border-[#E21B70]/50 bg-[#FFF0F6]/70 dark:bg-pink-950/25 dark:border-pink-700'
                    : 'border-neutral-200/80 bg-neutral-50/60 hover:border-neutral-300 dark:bg-neutral-800/40 dark:border-neutral-700'
                }`}
              >
                <span
                  className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                    isError
                      ? 'bg-red-500 text-white'
                      : isDone
                      ? 'bg-emerald-500 text-white'
                      : isActive
                      ? 'bg-[#E21B70] text-white'
                      : 'bg-neutral-200 text-neutral-600 dark:bg-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  {isDone ? '✓' : isError ? '!' : step.stepNumber}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold text-[#2E3138] dark:text-white leading-tight">
                    {step.title}
                  </p>
                  <p
                    className={`text-[10px] leading-snug mt-0.5 ${
                      isError
                        ? 'text-red-700 dark:text-red-300 font-semibold'
                        : 'text-neutral-500 dark:text-neutral-400'
                    }`}
                  >
                    {isError && step.errorMessage ? step.errorMessage : step.hint}
                  </p>
                </div>
              </button>
            </li>
          );
        })}
      </ol>

      <p className="text-[10px] text-neutral-400 dark:text-neutral-500 leading-snug">
        {lang === 'bn'
          ? 'টিপ: যেকোনো ঘরে মাউস রাখলে বা ক্লিক করলে উপরেই লাইভ গাইড নোট খুলবে।'
          : 'Tip: Hover or focus any field to open its live guide note right above it.'}
      </p>
    </div>
  );

  return (
    <aside
      data-testid="step-guide-sidebar"
      className={`rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3.5 ${className}`}
    >
      <button
        type="button"
        onClick={() => setMobileOpen((v) => !v)}
        className="cursor-pointer w-full flex items-center justify-between gap-2 text-left lg:cursor-default"
      >
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#E21B70] flex items-center gap-1">
            <Lightbulb className="w-3 h-3" />
            <span>{lang === 'bn' ? 'ধাপে ধাপে ইউজার গাইড' : 'Step-by-Step Guide'}</span>
          </p>
          <h3 className="text-xs font-bold text-[#2E3138] dark:text-white truncate">{title}</h3>
          {subtitle && (
            <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
              {subtitle}
            </p>
          )}
        </div>
        <span className="lg:hidden inline-flex items-center gap-1 text-[10px] font-semibold text-[#E21B70] shrink-0">
          {progress.completedCount}/{progress.totalCount}
          {mobileOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </span>
      </button>

      <div className={`${mobileOpen ? 'block' : 'hidden'} lg:block mt-3 pt-2.5 border-t border-neutral-100 dark:border-neutral-800`}>
        {body}
      </div>
    </aside>
  );
}

/**
 * App-wide delegated hover/focus guide overlay.
 * Automatically renders a dynamic floating note ABOVE every form field
 * across Admin, Vendor, Rider, Checkout, Auth, and Customer dashboards
 * that isn't already wrapped in <FieldGuideNote>.
 */
export function GlobalFieldGuideOverlay({ lang }: { lang: GuideLang }) {
  const activeElRef = useRef<HTMLElement | null>(null);
  const [tip, setTip] = useState<{
    rect: DOMRect;
    step: number | null;
    feedback: FieldGuideFeedback;
  } | null>(null);

  const computeForElement = useCallback(
    (el: HTMLElement | null) => {
      if (!el) return null;
      if (el.closest('[data-field-guide-wrapped="true"]')) return null;
      if (el.dataset.noFieldGuide === 'true') return null;

      const tag = el.tagName.toLowerCase();
      if (tag !== 'input' && tag !== 'select' && tag !== 'textarea') return null;
      const inputEl = el as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
      if (
        tag === 'input' &&
        ['hidden', 'checkbox', 'radio', 'file', 'submit', 'button', 'range', 'color'].includes(
          (inputEl as HTMLInputElement).type.toLowerCase()
        )
      ) {
        return null;
      }
      if ((inputEl as HTMLInputElement).disabled) return null;

      const rect = el.getBoundingClientRect();
      if (rect.width < 40 || rect.height < 18) return null;

      // Compute visible step number within nearest <form>
      let step: number | null = null;
      const form = el.closest('form');
      if (form) {
        const fields = Array.from(
          form.querySelectorAll<HTMLElement>('input, select, textarea')
        ).filter((node) => {
          if (node.dataset.noFieldGuide === 'true') return false;
          const t = node.tagName.toLowerCase();
          if (
            t === 'input' &&
            ['hidden', 'checkbox', 'radio', 'file', 'submit', 'button', 'range', 'color'].includes(
              (node as HTMLInputElement).type.toLowerCase()
            )
          ) {
            return false;
          }
          const r = node.getBoundingClientRect();
          return r.width >= 40 && r.height >= 18;
        });
        const idx = fields.indexOf(el);
        if (idx >= 0 && fields.length > 1) {
          step = idx + 1;
        }
      }

      // Extract label text from associated <label> or parent container
      let labelText = '';
      if (inputEl.id) {
        const lbl = document.querySelector(`label[for="${CSS.escape(inputEl.id)}"]`);
        if (lbl) labelText = lbl.textContent?.trim() || '';
      }
      if (!labelText) {
        const wrappingLabel = el.closest('label');
        if (wrappingLabel) labelText = wrappingLabel.textContent?.trim() || '';
      }
      if (!labelText) {
        const parentLabel = el.parentElement?.querySelector('label');
        if (parentLabel) labelText = parentLabel.textContent?.trim() || '';
      }

      const customHint = el.dataset.guideHint || undefined;
      const placeholder = inputEl.getAttribute('placeholder');
      const ariaLabel = inputEl.getAttribute('aria-label');
      const kind = inferFieldGuideKind({
        type: inputEl.getAttribute('type'),
        name: inputEl.getAttribute('name'),
        id: inputEl.id,
        placeholder,
        ariaLabel,
        labelText,
        inputMode: inputEl.getAttribute('inputmode'),
      });

      const minLenAttr = Number(inputEl.getAttribute('minlength'));
      const minAttr = inputEl.getAttribute('min');
      const maxAttr = inputEl.getAttribute('max');

      const feedback = evaluateDynamicFieldGuide({
        kind,
        value: inputEl.value || '',
        lang,
        required: inputEl.hasAttribute('required'),
        label: (ariaLabel || labelText || '').slice(0, 36) || undefined,
        customHint,
        minLength: Number.isFinite(minLenAttr) && minLenAttr > 0 ? minLenAttr : undefined,
        min: minAttr !== null && minAttr !== '' ? Number(minAttr) : undefined,
        max: maxAttr !== null && maxAttr !== '' ? Number(maxAttr) : undefined,
      });

      return { rect, step, feedback };
    },
    [lang]
  );

  useEffect(() => {
    const update = (target: EventTarget | null) => {
      const el = target instanceof HTMLElement ? target : null;
      const res = computeForElement(el);
      if (res && el) {
        activeElRef.current = el;
        setTip(res);
      }
    };

    const handlePointerOver = (e: PointerEvent) => {
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (!el) return;
      const field = el.closest<HTMLElement>('input, select, textarea');
      if (field) update(field);
    };

    const handlePointerOut = (e: PointerEvent) => {
      if (!activeElRef.current) return;
      const related = e.relatedTarget instanceof HTMLElement ? e.relatedTarget : null;
      if (related && activeElRef.current.contains(related)) return;
      if (document.activeElement === activeElRef.current) return;
      activeElRef.current = null;
      setTip(null);
    };

    const handleFocusIn = (e: FocusEvent) => {
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA')) {
        update(el);
      }
    };

    const handleFocusOut = () => {
      activeElRef.current = null;
      setTip(null);
    };

    const handleInputOrChange = () => {
      if (activeElRef.current) {
        setTip(computeForElement(activeElRef.current));
      }
    };

    const handleScrollOrResize = () => {
      if (activeElRef.current) {
        if (!document.body.contains(activeElRef.current)) {
          activeElRef.current = null;
          setTip(null);
          return;
        }
        setTip(computeForElement(activeElRef.current));
      }
    };

    document.addEventListener('pointerover', handlePointerOver, true);
    document.addEventListener('pointerout', handlePointerOut, true);
    document.addEventListener('focusin', handleFocusIn, true);
    document.addEventListener('focusout', handleFocusOut, true);
    document.addEventListener('input', handleInputOrChange, true);
    document.addEventListener('change', handleInputOrChange, true);
    window.addEventListener('scroll', handleScrollOrResize, { passive: true, capture: true });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });

    return () => {
      document.removeEventListener('pointerover', handlePointerOver, true);
      document.removeEventListener('pointerout', handlePointerOut, true);
      document.removeEventListener('focusin', handleFocusIn, true);
      document.removeEventListener('focusout', handleFocusOut, true);
      document.removeEventListener('input', handleInputOrChange, true);
      document.removeEventListener('change', handleInputOrChange, true);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [computeForElement]);

  if (!tip) return null;

  const styles = toneClasses(tip.feedback.tone);
  const placeBelow = tip.rect.top < 104;
  const maxWidth = 286;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const clampedLeft = Math.max(12, Math.min(tip.rect.left, vw - maxWidth - 12));
  const caretOffset = Math.max(14, Math.min(maxWidth - 24, tip.rect.left - clampedLeft + 18));

  return (
    <div
      role="tooltip"
      data-testid="global-field-guide-tip"
      style={{
        left: `${clampedLeft}px`,
        top: placeBelow ? `${tip.rect.bottom + 8}px` : undefined,
        bottom: placeBelow ? undefined : `${window.innerHeight - tip.rect.top + 8}px`,
        maxWidth: `${maxWidth}px`,
      }}
      className={`pointer-events-none fixed z-[9990] w-[calc(100vw-1.5rem)] rounded-xl border px-3 py-2 text-[11px] leading-snug shadow-xl backdrop-blur-sm transition-opacity duration-100 ${styles.card}`}
    >
      <div className="flex items-start gap-2">
        {styles.icon}
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {tip.step !== null && (
              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wide ${styles.badge}`}>
                {formatStepLabel(tip.step, lang)}
              </span>
            )}
            <span className="font-bold text-[10px] uppercase tracking-wide opacity-90">
              {tip.feedback.badge}
            </span>
          </div>
          <p className="font-medium text-[11px] text-white/95">{tip.feedback.message}</p>
          {tip.feedback.fixHint && (
            <p className={`text-[10.5px] font-semibold ${styles.hint}`}>{tip.feedback.fixHint}</p>
          )}
        </div>
      </div>
      <span
        aria-hidden="true"
        style={{ left: `${caretOffset}px` }}
        className={`absolute w-2.5 h-2.5 rotate-45 ${
          placeBelow ? `-top-1.5 ${styles.caretTop}` : `-bottom-1.5 ${styles.caret}`
        }`}
      />
    </div>
  );
}
