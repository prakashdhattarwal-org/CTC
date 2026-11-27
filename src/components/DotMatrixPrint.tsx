import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { doc, getDoc } from 'firebase/firestore';
import { AlertCircle, Printer, RefreshCw, X } from 'lucide-react';
import { db } from '@/src/firebase/firebaseConfig';
import type { PrintConfig, VehicleEntry } from '@/src/types';
import {
  buildDotMatrixSlipText,
  buildDotMatrixTestPageText,
  getCurrentKolkataPrintDateTime,
} from '@/src/utils/dotMatrixFormatter';
import '@/src/styles/dot-matrix-print.css';

interface DotMatrixPrintProps {
  open: boolean;
  entry?: VehicleEntry | null;
  printConfig: PrintConfig;
  mode?: 'entry' | 'test';
  isReprint?: boolean;
  forcePreview?: boolean;
  onClose: () => void;
}

function getPageCssRule(config: PrintConfig): string {
  const top = Math.max(0, config.topMarginMm);
  const left = Math.max(0, config.leftMarginMm);

  let sizeValue = `${config.paperWidthMm}mm ${config.paperHeightMm}mm`;
  if (config.paperSize === 'a4') {
    sizeValue = config.orientation === 'landscape' ? 'A4 landscape' : 'A4 portrait';
  } else if (config.paperSize === 'a5') {
    sizeValue = config.orientation === 'landscape' ? 'A5 landscape' : 'A5 portrait';
  } else if (config.orientation === 'landscape') {
    sizeValue = `${config.paperHeightMm}mm ${config.paperWidthMm}mm`;
  }

  return `@page { size: ${sizeValue}; margin: ${top}mm 4mm 4mm ${left}mm; }`;
}

export const DotMatrixPrint: React.FC<DotMatrixPrintProps> = ({
  open,
  entry,
  printConfig,
  mode = 'entry',
  isReprint = false,
  forcePreview = false,
  onClose,
}) => {
  const [resolvedEntry, setResolvedEntry] = useState<VehicleEntry | null>(entry ?? null);
  const [loadingOriginal, setLoadingOriginal] = useState(false);
  const [printedAtText, setPrintedAtText] = useState(() => getCurrentKolkataPrintDateTime());
  const autoTriggeredRef = useRef(false);

  // Sync incoming entry and refresh from Firestore read-only so reprints always reflect unmodified saved data
  useEffect(() => {
    if (!open) {
      autoTriggeredRef.current = false;
      return;
    }

    setPrintedAtText(getCurrentKolkataPrintDateTime());

    if (mode === 'test' || !entry) {
      setResolvedEntry(entry ?? null);
      return;
    }

    setResolvedEntry(entry);
    let active = true;
    setLoadingOriginal(true);

    getDoc(doc(db, 'vehicleEntries', entry.id))
      .then((snap) => {
        if (active && snap.exists()) {
          setResolvedEntry(snap.data() as VehicleEntry);
        }
      })
      .catch(() => {
        // Fallback safely to passed saved entry if offline
      })
      .finally(() => {
        if (active) setLoadingOriginal(false);
      });

    return () => {
      active = false;
    };
  }, [open, entry, mode]);

  // Apply body isolation class & dynamic @page rule while preview/print portal is active
  useEffect(() => {
    if (!open) return;

    document.body.classList.add('ctc-dot-matrix-printing');
    const styleEl = document.createElement('style');
    styleEl.setAttribute('data-ctc-dm-page', 'true');
    styleEl.textContent = getPageCssRule(printConfig);
    document.head.appendChild(styleEl);

    return () => {
      document.body.classList.remove('ctc-dot-matrix-printing');
      styleEl.remove();
    };
  }, [open, printConfig]);

  // Trigger browser print automatically when preview-before-print is disabled and forcePreview is false
  useEffect(() => {
    if (
      open &&
      !forcePreview &&
      !printConfig.showPreviewBeforePrint &&
      !loadingOriginal &&
      !autoTriggeredRef.current &&
      (mode === 'test' || resolvedEntry)
    ) {
      autoTriggeredRef.current = true;
      const timer = window.setTimeout(() => {
        window.print();
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [open, forcePreview, printConfig.showPreviewBeforePrint, loadingOriginal, mode, resolvedEntry]);

  const slipPages = useMemo(() => {
    if (mode === 'test') {
      return [buildDotMatrixTestPageText(printConfig)];
    }
    if (!resolvedEntry) return [];

    const totalCopies = Math.min(5, Math.max(1, Math.round(printConfig.copies || 1)));
    const result: string[] = [];
    for (let i = 1; i <= totalCopies; i++) {
      result.push(
        buildDotMatrixSlipText(resolvedEntry, {
          config: printConfig,
          isReprint,
          copyNumber: i,
          totalCopies,
          printedAtText,
        })
      );
    }
    return result;
  }, [mode, resolvedEntry, printConfig, isReprint, printedAtText]);

  if (!open || typeof document === 'undefined') return null;

  const fontStack =
    printConfig.fontFamily === 'monospace'
      ? 'monospace'
      : `'${printConfig.fontFamily}', 'Courier New', Courier, monospace`;

  const charSpacing = `${printConfig.characterSpacingPx ?? 0}px`;

  const effectiveWidthMm =
    printConfig.paperSize === 'a4'
      ? printConfig.orientation === 'landscape'
        ? 297
        : 210
      : printConfig.paperSize === 'a5'
        ? printConfig.orientation === 'landscape'
          ? 210
          : 148
        : printConfig.orientation === 'landscape'
          ? printConfig.paperHeightMm
          : printConfig.paperWidthMm;

  const handlePrintClick = () => {
    setPrintedAtText(getCurrentKolkataPrintDateTime());
    window.setTimeout(() => {
      window.print();
    }, 30);
  };

  const modalContent = (
    <div className="ctc-dm-print-portal">
      <div className="ctc-dm-preview-backdrop" role="dialog" aria-modal="true" aria-label="Dot Matrix Print Preview">
        <div className="ctc-dm-preview-dialog">
          {/* Preview Toolbar (hidden when printing) */}
          <div className="ctc-dm-no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-white">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                {mode === 'test'
                  ? 'Dot Matrix Alignment Test Preview'
                  : isReprint
                    ? 'Dot Matrix Reprint Preview'
                    : 'Dot Matrix Print Preview'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {printConfig.paperSize.toUpperCase()} ({effectiveWidthMm}x{printConfig.paperHeightMm}mm) ·{' '}
                {printConfig.charactersPerLine} cols · {printConfig.fontFamily} {printConfig.fontSizePt}pt ·{' '}
                Char gap {printConfig.characterSpacingPx ?? 0}px · Line {printConfig.lineSpacing} ·{' '}
                {printConfig.copies} {printConfig.copies === 1 ? 'copy' : 'copies'} · L {printConfig.leftMarginMm}mm / T {printConfig.topMarginMm}mm
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePrintClick}
                disabled={loadingOriginal || slipPages.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-medium rounded-lg disabled:opacity-50"
              >
                {isReprint ? <RefreshCw className="w-4 h-4" /> : <Printer className="w-4 h-4" />}
                Print Now
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium rounded-lg"
              >
                <X className="w-4 h-4" />
                Close
              </button>
            </div>
          </div>

          {/* Browser print capability note */}
          {printConfig.autoCut && (
            <div className="ctc-dm-no-print px-5 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center gap-2 text-xs text-amber-900">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
              <span>
                Auto-cut is enabled in saved preferences; enable auto-cut or tear-off in your OS printer driver preferences (browsers cannot send raw ESC/P cutter commands directly).
              </span>
            </div>
          )}

          {/* Monochrome Preview Stage */}
          <div className="ctc-dm-paper-stage">
            {loadingOriginal ? (
              <div className="ctc-dm-no-print p-8 text-center text-sm text-slate-600">
                Retrieving original entry record from Firestore...
              </div>
            ) : slipPages.length === 0 ? (
              <div className="ctc-dm-no-print p-8 text-center text-sm text-slate-600">
                No entry selected for Dot Matrix printing.
              </div>
            ) : (
              <div
                className="ctc-dm-sheet"
                style={{
                  width: `${effectiveWidthMm}mm`,
                  paddingTop: `${printConfig.topMarginMm}mm`,
                  paddingLeft: `${printConfig.leftMarginMm}mm`,
                  paddingRight: '4mm',
                  paddingBottom: '4mm',
                }}
              >
                {slipPages.map((slipText, idx) => {
                  const isLast = idx === slipPages.length - 1;
                  const usePageBreak =
                    !isLast && printConfig.paperSize !== 'continuous';
                  return (
                    <div
                      key={idx}
                      className={`ctc-dm-copy-block ${usePageBreak ? 'ctc-dm-copy-break' : ''}`}
                    >
                      <pre
                        className="ctc-dm-slip"
                        style={{
                          fontFamily: fontStack,
                          fontSize: `${printConfig.fontSizePt}pt`,
                          lineHeight: printConfig.lineSpacing,
                          letterSpacing: charSpacing,
                        }}
                      >
                        {slipText}
                      </pre>
                      {!isLast && printConfig.paperSize === 'continuous' && (
                        <div
                          className="ctc-dm-tear-divider"
                          style={{
                            fontFamily: fontStack,
                            fontSize: `${printConfig.fontSizePt}pt`,
                            lineHeight: printConfig.lineSpacing,
                            letterSpacing: charSpacing,
                          }}
                        >
                          {'- '.repeat(Math.floor(printConfig.charactersPerLine / 2))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
