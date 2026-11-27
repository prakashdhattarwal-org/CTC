import type { PrintConfig, SeparatorStyle, TextAlignment, VehicleEntry } from '@/src/types';
import {
  BUSINESS_TIMEZONE,
  formatDateSlashDDMMYYYY,
} from '@/src/utils/formatters';

export interface DotMatrixSlipOptions {
  config: PrintConfig;
  isReprint?: boolean;
  copyNumber?: number;
  totalCopies?: number;
  printedAtText?: string;
}

const DIGIT_WORDS: Record<string, string> = {
  '0': 'ZERO',
  '1': 'ONE',
  '2': 'TWO',
  '3': 'THREE',
  '4': 'FOUR',
  '5': 'FIVE',
  '6': 'SIX',
  '7': 'SEVEN',
  '8': 'EIGHT',
  '9': 'NINE',
  '.': 'POINT',
};

/**
 * Converts a weight number into digit-by-digit uppercase words matching physical
 * weighbridge dot-matrix slips (e.g. 60380 KG -> "SIX ZERO THREE EIGHT ZERO kg").
 */
export function weightToDigitWords(value: number, unit: 'KG' | 'Ton'): string {
  if (!Number.isFinite(value) || value < 0) return '';
  const rounded = Math.round(value * 1000) / 1000;
  const rawStr = String(rounded);
  const words: string[] = [];
  for (const ch of rawStr) {
    if (DIGIT_WORDS[ch]) {
      words.push(DIGIT_WORDS[ch]);
    }
  }
  const unitLabel = unit === 'KG' ? 'kg' : 'Ton';
  return words.length > 0 ? `${words.join(' ')} ${unitLabel}` : '';
}

/**
 * Formats INR amounts using pure ASCII "Rs." so 8-bit and legacy dot matrix
 * printers (Epson LX/LQ, Generic/Text-Only drivers) never print garbled glyphs.
 */
export function formatDotMatrixCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
  return `Rs. ${formatted}`;
}

export function formatDotMatrixWeightValue(value: number, unit: 'KG' | 'Ton'): string {
  const safe = Number.isFinite(value) ? Math.round(value * 1000) / 1000 : 0;
  const formatted =
    unit === 'Ton'
      ? safe.toFixed(safe % 1 === 0 ? 2 : Math.min(3, (String(safe).split('.')[1] || '').length))
      : String(safe);
  const unitLabel = unit === 'KG' ? 'kg' : 'Ton';
  return `${formatted} ${unitLabel}`;
}

export function getCurrentKolkataPrintDateTime(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: BUSINESS_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const hour = map.hour === '24' ? '00' : map.hour;
  return `${map.day}/${map.month}/${map.year} ${hour}:${map.minute}:${map.second} IST`;
}

function padRight(text: string, width: number): string {
  if (text.length >= width) return text.slice(0, width);
  return text + ' '.repeat(width - text.length);
}

function alignText(text: string, width: number, alignment: TextAlignment): string {
  const clean = text.trim();
  if (!clean) return '';
  if (clean.length >= width) return clean.slice(0, width);
  if (alignment === 'left') return clean;
  if (alignment === 'right') return ' '.repeat(width - clean.length) + clean;
  const left = Math.floor((width - clean.length) / 2);
  return ' '.repeat(left) + clean;
}

function makeSeparator(width: number, style: SeparatorStyle): string {
  const ch = style === 'dotted' ? '.' : style === 'equals' ? '=' : '-';
  return ch.repeat(width);
}

/**
 * Word-wraps a string into lines of max `maxValWidth` without losing data.
 */
function wrapTextToWidth(value: string, maxValWidth: number): string[] {
  const clean = (value || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxValWidth) return [clean];

  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (word.length > maxValWidth) {
      if (current) {
        lines.push(current);
        current = '';
      }
      for (let i = 0; i < word.length; i += maxValWidth) {
        lines.push(word.slice(i, i + maxValWidth));
      }
      continue;
    }

    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxValWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function formatTwoColPairs(
  leftItems: { label: string; value: string }[],
  rightItems: { label: string; value: string }[],
  totalWidth: number
): string[] {
  const gapBetweenCols = totalWidth >= 132 ? 6 : 3;
  const leftColWidth = Math.floor((totalWidth - gapBetweenCols) / 2);
  const rightColWidth = totalWidth - gapBetweenCols - leftColWidth;
  const leftLabelW = 12; // "TRANSPORTER "
  const rightLabelW = 14; // "MATERIAL NAME "

  const rows = Math.max(leftItems.length, rightItems.length);
  const output: string[] = [];

  for (let i = 0; i < rows; i++) {
    const lItem = leftItems[i];
    const rItem = rightItems[i];

    const lPrefix = lItem ? `${padRight(lItem.label, leftLabelW)}: ` : '';
    const rPrefix = rItem ? `${padRight(rItem.label, rightLabelW)}: ` : '';

    const lWrapped = lItem
      ? wrapTextToWidth(lItem.value, Math.max(8, leftColWidth - lPrefix.length))
      : [];
    const rWrapped = rItem
      ? wrapTextToWidth(rItem.value, Math.max(8, rightColWidth - rPrefix.length))
      : [];

    const subRows = Math.max(lWrapped.length || (lItem ? 1 : 0), rWrapped.length || (rItem ? 1 : 0));
    for (let s = 0; s < subRows; s++) {
      const lChunk =
        s < lWrapped.length
          ? `${s === 0 ? lPrefix : ' '.repeat(lPrefix.length)}${lWrapped[s]}`
          : '';
      const rChunk =
        s < rWrapped.length
          ? `${s === 0 ? rPrefix : ' '.repeat(rPrefix.length)}${rWrapped[s]}`
          : '';
      if (rChunk) {
        output.push(`${padRight(lChunk, leftColWidth)}${' '.repeat(gapBetweenCols)}${rChunk}`);
      } else {
        output.push(lChunk);
      }
    }
  }

  return output;
}

function buildWeightDateTimeSuffix(dateStr?: string | null, timeStr?: string | null): string {
  const parts: string[] = [];
  const dFormatted = dateStr ? formatDateSlashDDMMYYYY(dateStr) : '';
  if (dFormatted) parts.push(`Date:${dFormatted}`);
  if (timeStr && timeStr.trim()) parts.push(`Time:${timeStr.trim()}`);
  return parts.join(' ');
}

/**
 * Builds a fixed-width monochrome Dot Matrix Transport Entry Slip closely matching
 * tractor-feed continuous weighbridge stationery (no side vertical box walls, dashed
 * horizontal separators, optional-field omission, separate Gross/Tare timestamps).
 */
export function buildDotMatrixSlipText(
  entry: VehicleEntry,
  options: DotMatrixSlipOptions
): string {
  const { config, isReprint = false, copyNumber = 1, totalCopies = 1 } = options;
  const width = config.charactersPerLine === 132 ? 132 : 80;
  const prePrinted = Boolean(config.prePrintedForm);
  const sepLine = prePrinted ? '' : makeSeparator(width, config.separatorStyle || 'dashed');

  const lines: string[] = [];

  // A. Company Header
  if (!prePrinted) {
    const companyTitle = (config.companyName || 'CTC TRANSPORT MANAGEMENT SYSTEM').trim();
    for (const chunk of wrapTextToWidth(companyTitle, width)) {
      lines.push(alignText(chunk, width, config.headerAlignment || 'center'));
    }
    if (config.branchName && config.branchName.trim()) {
      for (const chunk of wrapTextToWidth(config.branchName, width)) {
        lines.push(alignText(chunk, width, config.headerAlignment || 'center'));
      }
    }
    if (config.headerText && config.headerText.trim()) {
      for (const chunk of wrapTextToWidth(config.headerText, width)) {
        lines.push(alignText(chunk, width, config.headerAlignment || 'center'));
      }
    }
    if (config.subtitle && config.subtitle.trim()) {
      for (const chunk of wrapTextToWidth(config.subtitle, width)) {
        lines.push(alignText(chunk, width, config.headerAlignment || 'center'));
      }
    }
  }

  // Only add copy/reprint marker when printing multiple copies or reprinting
  if (totalCopies > 1 || isReprint) {
    const tags: string[] = [];
    if (totalCopies > 1) tags.push(`COPY ${copyNumber}/${totalCopies}`);
    if (isReprint) tags.push('REPRINT');
    lines.push(alignText(`[${tags.join(' - ')}]`, width, config.headerAlignment || 'center'));
  }

  lines.push('');

  // B. Two-Column Vehicle & Transport Details (RST NO & VEHICLE NO always shown; empty optional fields hidden)
  const leftItems: { label: string; value: string }[] = [
    { label: 'RST NO', value: entry.rstNumber },
  ];
  if (entry.supplierName && entry.supplierName.trim()) {
    leftItems.push({ label: 'SUPPLIER', value: entry.supplierName });
  }
  if (entry.transporterName && entry.transporterName.trim()) {
    leftItems.push({ label: 'TRANSPORTER', value: entry.transporterName });
  }

  const rightItems: { label: string; value: string }[] = [
    { label: 'VEHICLE NO', value: entry.vehicleNumber },
  ];
  if (entry.materialName && entry.materialName.trim()) {
    rightItems.push({ label: 'MATERIAL NAME', value: entry.materialName });
  }
  if (entry.locationName && entry.locationName.trim()) {
    rightItems.push({ label: 'LOCATION', value: entry.locationName });
  }

  lines.push(...formatTwoColPairs(leftItems, rightItems, width));

  // C. Weight Details (only show if at least Gross or Tare weight is present)
  const hasGross = entry.grossWeight !== null && entry.grossWeight !== undefined;
  const hasTare = entry.tareWeight !== null && entry.tareWeight !== undefined;
  const hasValidNet =
    hasGross &&
    hasTare &&
    entry.netWeight !== null &&
    entry.netWeight !== undefined &&
    (entry.tareWeight as number) <= (entry.grossWeight as number);

  if (hasGross || hasTare) {
    if (sepLine) lines.push(sepLine);

    const wtLabelCol = 15; // "GROSS WT:      "
    const wtValueCol = width >= 132 ? 22 : 18;
    const rightColStart = wtLabelCol + wtValueCol + 3;
    const rightColAvail = Math.max(20, width - rightColStart);

    if (hasGross) {
      const grossTxt = formatDotMatrixWeightValue(entry.grossWeight as number, entry.weightUnit);
      const dtSuffix = buildWeightDateTimeSuffix(entry.grossWeightDate, entry.grossWeightTime);
      const prefix = `${padRight('GROSS WT:', wtLabelCol)}${padRight(grossTxt, wtValueCol)}`;
      lines.push(dtSuffix ? `${padRight(prefix, rightColStart)}${dtSuffix}` : prefix.trimEnd());
    }

    if (hasTare) {
      const tareTxt = formatDotMatrixWeightValue(entry.tareWeight as number, entry.weightUnit);
      const dtSuffix = buildWeightDateTimeSuffix(entry.tareWeightDate, entry.tareWeightTime);
      const prefix = `${padRight('TARE  WT:', wtLabelCol)}${padRight(tareTxt, wtValueCol)}`;
      lines.push(dtSuffix ? `${padRight(prefix, rightColStart)}${dtSuffix}` : prefix.trimEnd());
    }

    if (hasValidNet) {
      const netVal = entry.netWeight as number;
      const netTxt = formatDotMatrixWeightValue(netVal, entry.weightUnit);
      const wordsTxt = weightToDigitWords(netVal, entry.weightUnit);
      const prefix = `${padRight('NET   WT:', wtLabelCol)}${padRight(netTxt, wtValueCol)}`;
      const wordChunks = wrapTextToWidth(wordsTxt, rightColAvail);
      if (wordChunks.length === 0) {
        lines.push(prefix.trimEnd());
      } else {
        wordChunks.forEach((chunk, idx) => {
          if (idx === 0) {
            lines.push(`${padRight(prefix, rightColStart)}${chunk}`);
          } else {
            lines.push(`${' '.repeat(rightColStart)}${chunk}`);
          }
        });
      }
    }
  }

  // D. Charges Section (hidden completely if both Charge 1 and Charge 2 are empty)
  const hasC1 = entry.charge1 !== null && entry.charge1 !== undefined;
  const hasC2 = entry.charge2 !== null && entry.charge2 !== undefined;

  if (hasC1 || hasC2) {
    if (sepLine) lines.push(sepLine);

    const c1Val = hasC1 ? (entry.charge1 as number) : 0;
    const c2Val = hasC2 ? (entry.charge2 as number) : 0;
    const totalVal =
      entry.totalCharge !== null && entry.totalCharge !== undefined
        ? entry.totalCharge
        : Math.round((c1Val + c2Val) * 100) / 100;

    const chargeParts: string[] = [];
    if (hasC1) chargeParts.push(`Charges (1): ${formatDotMatrixCurrency(c1Val)}`);
    if (hasC2) chargeParts.push(`Charges (2): ${formatDotMatrixCurrency(c2Val)}`);
    chargeParts.push(`Charges (Total): ${formatDotMatrixCurrency(totalVal)}`);

    const minSpacing = 3;
    const minRowLen =
      chargeParts.reduce((acc, s) => acc + s.length, 0) +
      minSpacing * (chargeParts.length - 1);

    if (minRowLen <= width) {
      if (chargeParts.length === 1) {
        lines.push(chargeParts[0]);
      } else {
        const extraSpace = width - chargeParts.reduce((acc, s) => acc + s.length, 0);
        const gapCount = chargeParts.length - 1;
        const baseGap = Math.max(minSpacing, Math.min(8, Math.floor(extraSpace / gapCount)));
        lines.push(chargeParts.join(' '.repeat(baseGap)));
      }
    } else {
      for (const part of chargeParts) {
        lines.push(part);
      }
    }
  }

  // E. Operator Signature Section
  if (sepLine) lines.push(sepLine);
  const opName = entry.operatorName ? entry.operatorName.trim() : '';
  lines.push(opName ? `OPERATOR'S SIGNATURE:  ${opName}` : `OPERATOR'S SIGNATURE:`);
  lines.push('');
  lines.push('');
  if (sepLine) lines.push(sepLine);

  // F. Footer
  const footerAlign = config.footerAlignment || 'center';
  lines.push(alignText('THANKS', width, footerAlign));
  lines.push(alignText('WELCOME', width, footerAlign));

  return lines.join('\n');
}

/**
 * Generates an alignment & calibration test page displaying horizontal rulers,
 * vertical line markers, character spacing, line spacing, separator preview, and paper boundaries.
 */
export function buildDotMatrixTestPageText(config: PrintConfig): string {
  const width = config.charactersPerLine === 132 ? 132 : 80;
  const sep = makeSeparator(width, config.separatorStyle || 'dashed');
  const lines: string[] = [];

  let tensRuler = '';
  let onesRuler = '';
  for (let col = 1; col <= width; col++) {
    tensRuler += col % 10 === 0 ? String(Math.floor(col / 10) % 10) : ' ';
    onesRuler += String(col % 10);
  }

  lines.push(alignText(config.companyName || 'CTC TRANSPORT MANAGEMENT SYSTEM', width, config.headerAlignment || 'center'));
  if (config.branchName?.trim()) {
    lines.push(alignText(config.branchName, width, config.headerAlignment || 'center'));
  }
  lines.push(alignText(`DOT MATRIX ALIGNMENT TEST PAGE (${width} COLS)`, width, 'center'));
  lines.push(sep);
  lines.push(tensRuler);
  lines.push(onesRuler);
  lines.push(sep);

  const infoRows = [
    `L01 | Paper: ${config.paperSize.toUpperCase()} (${config.paperWidthMm}x${config.paperHeightMm}mm) | Copies: ${config.copies}`,
    `L02 | Font : ${config.fontFamily} ${config.fontSizePt}pt | CharGap: ${config.characterSpacingPx}px | LineSp: ${config.lineSpacing}`,
    `L03 | Margin: Left ${config.leftMarginMm}mm, Top ${config.topMarginMm}mm | Align H:${config.headerAlignment} F:${config.footerAlignment}`,
    `L04 | Separator Style: ${config.separatorStyle.toUpperCase()} | PrePrinted: ${config.prePrintedForm ? 'YES' : 'NO'}`,
    `L05 | Printed At: ${getCurrentKolkataPrintDateTime()}`,
    `L06 | Bounds: Col 1 '|' and Col ${width} '|' must fit inside tractor paper.`,
  ];

  for (const row of infoRows) {
    lines.push(`| ${padRight(row, width - 4)} |`);
  }

  lines.push(sep);

  for (let lineNum = 7; lineNum <= 14; lineNum++) {
    const marker = `L${String(lineNum).padStart(2, '0')} | Vertical Feed & Tractor Alignment Marker`;
    lines.push(`| ${padRight(marker, width - 4)} |`);
  }

  lines.push(onesRuler);
  lines.push(sep);
  lines.push(alignText('THANKS', width, config.footerAlignment || 'center'));
  lines.push(alignText('WELCOME', width, config.footerAlignment || 'center'));
  return lines.join('\n');
}

/**
 * Modular adapter contract for future ESC/P raw printer drivers (e.g., local USB/Serial agent).
 * Note: Browser `window.print()` cannot send raw ESC/P hardware commands directly;
 * this function intentionally prepares plain text line payloads only.
 */
export interface EscpPayloadSpec {
  lines: string[];
  charactersPerLine: 80 | 132;
  copies: number;
  autoCutRequested: boolean;
}

export function prepareModularEscpPayload(
  entry: VehicleEntry,
  config: PrintConfig,
  isReprint = false
): EscpPayloadSpec {
  const slip = buildDotMatrixSlipText(entry, { config, isReprint });
  return {
    lines: slip.split('\n'),
    charactersPerLine: config.charactersPerLine,
    copies: config.copies,
    autoCutRequested: config.autoCut,
  };
}
