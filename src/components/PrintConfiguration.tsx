import React from 'react';
import { Eye, Printer, Save, Sliders } from 'lucide-react';
import type {
  MonospaceFontOption,
  PageOrientation,
  PaperSizeOption,
  PrintConfig,
  SeparatorStyle,
  TextAlignment,
} from '@/src/types';

export type DraftPrintConfig = Omit<PrintConfig, 'updatedBy' | 'updatedAt'>;

interface PrintConfigurationProps {
  draftPrint: DraftPrintConfig;
  setDraftPrint: React.Dispatch<React.SetStateAction<DraftPrintConfig>>;
  printConfig: PrintConfig;
  isAdmin: boolean;
  savingPrint: boolean;
  onSave: (e: React.FormEvent) => void | Promise<void>;
  onOpenTestPrint: () => void;
  onOpenSamplePreview: () => void;
}

export const PrintConfiguration: React.FC<PrintConfigurationProps> = ({
  draftPrint,
  setDraftPrint,
  printConfig,
  isAdmin,
  savingPrint,
  onSave,
  onOpenTestPrint,
  onOpenSamplePreview,
}) => {
  const handlePaperPresetChange = (size: PaperSizeOption) => {
    if (size === 'a4') {
      setDraftPrint((p) => ({ ...p, paperSize: size, paperWidthMm: 210, paperHeightMm: 297 }));
    } else if (size === 'a5') {
      setDraftPrint((p) => ({ ...p, paperSize: size, paperWidthMm: 148, paperHeightMm: 210 }));
    } else if (size === 'continuous') {
      setDraftPrint((p) => ({ ...p, paperSize: size, paperWidthMm: 215, paperHeightMm: 140 }));
    } else {
      setDraftPrint((p) => ({ ...p, paperSize: size }));
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
      <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-900" />
            Print Configuration (Dot Matrix &amp; Continuous Stationery)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure slip header text, alignment, tractor-feed paper dimensions, character spacing, and printer alignment.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onOpenSamplePreview}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" />
            Preview Sample Slip
          </button>
          <button
            type="button"
            onClick={onOpenTestPrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Test Page
          </button>
        </div>
      </div>

      {!isAdmin ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <div className="text-slate-500">Company Slip Header</div>
            <div className="font-medium text-slate-900 mt-0.5">
              {printConfig.companyName}
              {printConfig.branchName ? ` · ${printConfig.branchName}` : ''}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Paper Size &amp; Dimensions</div>
            <div className="font-medium text-slate-900 mt-0.5 uppercase">
              {printConfig.paperSize} ({printConfig.paperWidthMm} x {printConfig.paperHeightMm} mm)
            </div>
          </div>
          <div>
            <div className="text-slate-500">Columns, Font &amp; Spacing</div>
            <div className="font-medium text-slate-900 mt-0.5">
              {printConfig.charactersPerLine} cols · {printConfig.fontFamily} {printConfig.fontSizePt}pt · Char {printConfig.characterSpacingPx ?? 0}px · Line {printConfig.lineSpacing}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Margins, Alignment &amp; Copies</div>
            <div className="font-medium text-slate-900 mt-0.5">
              L {printConfig.leftMarginMm}mm / T {printConfig.topMarginMm}mm · {printConfig.copies}{' '}
              {printConfig.copies === 1 ? 'copy' : 'copies'} · {printConfig.separatorStyle}
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={onSave} className="space-y-6">
          {/* Header & Layout Branding */}
          <div className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Slip Header &amp; Footer Layout
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  required
                  value={draftPrint.companyName}
                  onChange={(e) =>
                    setDraftPrint((p) => ({ ...p, companyName: e.target.value }))
                  }
                  placeholder="e.g. SHREEJI INFRASTRUCTURE INDIA PVT. LTD."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Branch / Camp Name
                </label>
                <input
                  type="text"
                  value={draftPrint.branchName}
                  onChange={(e) =>
                    setDraftPrint((p) => ({ ...p, branchName: e.target.value }))
                  }
                  placeholder="e.g. BIJWAD CAMP-2"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Header Text (Optional)
                </label>
                <input
                  type="text"
                  value={draftPrint.headerText}
                  onChange={(e) =>
                    setDraftPrint((p) => ({ ...p, headerText: e.target.value }))
                  }
                  placeholder="Optional line below branch name"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Subtitle (Optional)
                </label>
                <input
                  type="text"
                  value={draftPrint.subtitle}
                  onChange={(e) =>
                    setDraftPrint((p) => ({ ...p, subtitle: e.target.value }))
                  }
                  placeholder="Optional secondary slip subtitle"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Header Alignment
                </label>
                <select
                  value={draftPrint.headerAlignment}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      headerAlignment: e.target.value as TextAlignment,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="center">Center</option>
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Footer Alignment
                </label>
                <select
                  value={draftPrint.footerAlignment}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      footerAlignment: e.target.value as TextAlignment,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="center">Center</option>
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Horizontal Separator Style
                </label>
                <select
                  value={draftPrint.separatorStyle}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      separatorStyle: e.target.value as SeparatorStyle,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="dashed">Dashed (----------)</option>
                  <option value="dotted">Dotted (..........)</option>
                  <option value="equals">Double Line (==========)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Paper, Columns & Spacing */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Paper Size, Typography &amp; Tractor Margins
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Paper Size
                </label>
                <select
                  value={draftPrint.paperSize}
                  onChange={(e) => handlePaperPresetChange(e.target.value as PaperSizeOption)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="continuous">Continuous Stationery</option>
                  <option value="a4">A4 (210 x 297 mm)</option>
                  <option value="a5">A5 (148 x 210 mm)</option>
                  <option value="custom">Custom Dimensions</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Paper Width (mm)
                </label>
                <input
                  type="number"
                  min={50}
                  max={500}
                  step={1}
                  value={draftPrint.paperWidthMm}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      paperWidthMm: Number(e.target.value) || 215,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Paper Height (mm)
                </label>
                <input
                  type="number"
                  min={50}
                  max={600}
                  step={1}
                  value={draftPrint.paperHeightMm}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      paperHeightMm: Number(e.target.value) || 140,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Characters Per Line
                </label>
                <select
                  value={draftPrint.charactersPerLine}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      charactersPerLine: Number(e.target.value) === 132 ? 132 : 80,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value={80}>80 Columns (Standard)</option>
                  <option value={132}>132 Columns (Wide / Condensed)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Monospace Font
                </label>
                <select
                  value={draftPrint.fontFamily}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      fontFamily: e.target.value as MonospaceFontOption,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Courier New">Courier New (Monospace)</option>
                  <option value="Lucida Console">Lucida Console</option>
                  <option value="Consolas">Consolas</option>
                  <option value="monospace">System Monospace</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Font Size (pt)
                </label>
                <input
                  type="number"
                  min={7}
                  max={18}
                  step={0.5}
                  value={draftPrint.fontSizePt}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      fontSizePt: Number(e.target.value) || 10,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Character Spacing (px)
                </label>
                <input
                  type="number"
                  min={0}
                  max={4}
                  step={0.25}
                  value={draftPrint.characterSpacingPx}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      characterSpacingPx: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Line Spacing
                </label>
                <input
                  type="number"
                  min={1.0}
                  max={2.5}
                  step={0.05}
                  value={draftPrint.lineSpacing}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      lineSpacing: Number(e.target.value) || 1.25,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Left Margin (mm)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step={0.5}
                  value={draftPrint.leftMarginMm}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      leftMarginMm: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Top Margin (mm)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step={0.5}
                  value={draftPrint.topMarginMm}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      topMarginMm: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Page Orientation
                </label>
                <select
                  value={draftPrint.orientation}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      orientation: e.target.value as PageOrientation,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Number of Copies (1–5)
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  step={1}
                  value={draftPrint.copies}
                  onChange={(e) =>
                    setDraftPrint((p) => ({
                      ...p,
                      copies: Number(e.target.value) || 1,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draftPrint.showPreviewBeforePrint}
                onChange={(e) =>
                  setDraftPrint((p) => ({ ...p, showPreviewBeforePrint: e.target.checked }))
                }
                className="rounded border-slate-300"
              />
              Show Print Preview before printing
            </label>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draftPrint.prePrintedForm}
                onChange={(e) =>
                  setDraftPrint((p) => ({ ...p, prePrintedForm: e.target.checked }))
                }
                className="rounded border-slate-300"
              />
              Pre-printed stationery mode (omit header &amp; rules)
            </label>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draftPrint.autoCut}
                onChange={(e) =>
                  setDraftPrint((p) => ({ ...p, autoCut: e.target.checked }))
                }
                className="rounded border-slate-300"
              />
              Auto-cut (compatible printers only)
            </label>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 space-y-1.5">
            <div className="font-semibold text-slate-800">
              Dot Matrix Printer Setup &amp; Browser Limitations (Epson LX / LQ &amp; Tractor-Feed)
            </div>
            <p>
              Browser printing controls paper size, monochrome monospace layout, and CSS margins via your operating system print dialog. Direct hardware ESC/P commands, tractor-feed tension, and automatic paper cutting cannot be triggered directly from a browser and must be enabled in your printer driver preferences:
            </p>
            <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
              <li>
                In Windows/macOS Printers &amp; Scanners → Printing Preferences, define a Custom Paper Form matching your stationery (e.g. 215mm x 140mm or 9.5&quot; x 5.5&quot;) and select Tractor / Continuous Feed.
              </li>
              <li>
                In the browser print dialog, set Margins to <strong>None</strong> or <strong>Minimum</strong> so the Left/Top margin values above control exact needle alignment, and uncheck &quot;Headers and footers&quot;.
              </li>
              <li>
                Use <strong>Preview Sample Slip</strong> or <strong>Print Test Page</strong> to verify column boundaries and tractor alignment before printing live slips.
              </li>
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onOpenSamplePreview}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-blue-900 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100"
            >
              <Eye className="w-4 h-4" />
              Preview Sample Slip
            </button>
            <button
              type="button"
              onClick={onOpenTestPrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              <Printer className="w-4 h-4" />
              Preview &amp; Print Test Page
            </button>
            <button
              type="submit"
              disabled={savingPrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-medium rounded-lg disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {savingPrint ? 'Saving...' : 'Save Print Configuration'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
