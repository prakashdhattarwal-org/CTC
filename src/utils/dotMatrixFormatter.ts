import type { PrintConfig, VehicleEntry } from '@/src/types';
import { BUSINESS_TIMEZONE, formatDateDDMMYYYY } from '@/src/utils/formatters';

export interface DotMatrixSlipOptions {
  config: PrintConfig;
  isReprint?: boolean;
  copyNumber?: number;
  totalCopies?: number;
  printedAtText?: string;
}

/**
 * Formats INR amounts using pure ASCII "Rs." so 8-bit and legacy dot matrix
 * printers (Epson LX/LQ, Generic/Text-Only drivers) never print garbled glyphs
 * or break fixed-width column alignment.
 */
export function formatDotMatrixCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
  return `Rs. ${formatted}`;
}

export function formatDotMatrixWeight(value: number, unit: 'KG' | 'Ton'): string {
  const safe = Number.isFinite(value) ? value : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: unit === 'Ton' ? 2 : 0,
    maximumFractionDigits: 3,
  }).format(safe);
  return `${formatted} ${unit}`;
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
  return `${map.day}-${map.month}-${map.year} ${hour}:${map.minute}:${map.second} IST`;
}

function padRight(text: string, width: number): string {
  if (text.length >= width) return text.slice(0, width);
  return text + ' '.repeat(width - text.length);
}

function padLeft(text: string, width: number): string {
  if (text.length >= width) return text.slice(0, width);
  return ' '.repeat(width - text.length) + text;
}

function centerText(text: string, width: number): string {
  if (text.length >= width) return text.slice(0, width);
  const totalPad = width - text.length;
  const left = Math.floor(totalPad / 2);
  const right = totalPad - left;
  return ' '.repeat(left) + text + ' '.repeat(right);
}

/**
 * Word-wraps a potentially long value into lines of max `maxValWidth` without
 * losing characters, aligning continuation lines cleanly under the value column.
 */
function wrapTextToWidth(value: string, maxValWidth: number): string[] {
  const clean = (value || '-').replace(/\s+/g, ' ').trim() || '-';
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
  return lines.length > 0 ? lines : ['-'];
}

function formatLabeledLines(
  label: string,
  value: string,
  totalWidth: number,
  labelWidth: number,
  borderedSides: boolean
): string[] {
  const prefix = `${padRight(label, labelWidth)}: `;
  const sideOverhead = borderedSides ? 4 : 0; // "| " + " |"
  const innerWidth = totalWidth - sideOverhead;
  const valWidth = Math.max(16, innerWidth - prefix.length);
  const wrapped = wrapTextToWidth(value, valWidth);
  const indent = ' '.repeat(prefix.length);

  return wrapped.map((chunk, idx) => {
    const content = padRight(`${idx === 0 ? prefix : indent}${chunk}`, innerWidth);
    return borderedSides ? `| ${content} |` : content;
  });
}

function formatTwoColRow(
  leftLabel: string,
  leftVal: string,
  rightLabel: string,
  rightVal: string,
  totalWidth: number,
  borderedSides: boolean
): string[] {
  const sideOverhead = borderedSides ? 4 : 0;
  const innerWidth = totalWidth - sideOverhead;
  const half = Math.floor((innerWidth - 3) / 2); // " | " separator in center
  const rightHalf = innerWidth - 3 - half;

  const leftPrefix = `${padRight(leftLabel, 11)}: `;
  const rightPrefix = `${padRight(rightLabel, 11)}: `;
  const leftWrapped = wrapTextToWidth(leftVal, Math.max(10, half - leftPrefix.length));
  const rightWrapped = wrapTextToWidth(rightVal, Math.max(10, rightHalf - rightPrefix.length));
  const rows = Math.max(leftWrapped.length, rightWrapped.length);
  const sep = borderedSides ? ' | ' : '   ';

  const result: string[] = [];
  for (let i = 0; i < rows; i++) {
    const lText =
      i < leftWrapped.length
        ? `${i === 0 ? leftPrefix : ' '.repeat(leftPrefix.length)}${leftWrapped[i]}`
        : '';
    const rText =
      i < rightWrapped.length
        ? `${i === 0 ? rightPrefix : ' '.repeat(rightPrefix.length)}${rightWrapped[i]}`
        : '';
    const line = `${padRight(lText, half)}${sep}${padRight(rText, rightHalf)}`;
    result.push(borderedSides ? `| ${line} |` : line);
  }
  return result;
}

/**
 * Builds a complete, fixed-width monochrome Dot Matrix Transport Entry Slip.
 * Supports 80-column and 132-column widths as well as pre-printed stationery mode.
 */
export function buildDotMatrixSlipText(
  entry: VehicleEntry,
  options: DotMatrixSlipOptions
): string {
  const { config, isReprint = false, copyNumber = 1, totalCopies = 1 } = options;
  const width = config.charactersPerLine === 132 ? 132 : 80;
  const prePrinted = Boolean(config.prePrintedForm);
  const printedAt = options.printedAtText || getCurrentKolkataPrintDateTime();

  const doubleRule = prePrinted ? '' : '='.repeat(width);
  const singleRule = prePrinted ? '' : `+${'-'.repeat(width - 2)}+`;
  const dashRule = prePrinted ? '' : '-'.repeat(width);
  const bordered = !prePrinted;
  const labelWidth = width >= 132 ? 15 : 12;

  const copyTag =
    totalCopies > 1
      ? `[COPY ${copyNumber}/${totalCopies}${isReprint ? ' - REPRINT' : ''}]`
      : isReprint
        ? '[REPRINT]'
        : '[ORIGINAL]';

  const lines: string[] = [];

  if (!prePrinted) {
    lines.push(doubleRule);
    lines.push(centerText('CTC - TRANSPORT MANAGEMENT SYSTEM', width));
    lines.push(centerText(`WEIGHBRIDGE & TRANSPORT ENTRY SLIP  ${copyTag}`, width));
    lines.push(doubleRule);
  } else {
    lines.push(centerText(`CTC - TRANSPORT MANAGEMENT SYSTEM  ${copyTag}`, width));
    lines.push('');
  }

  // Entry ID & Print Timestamp
  lines.push(
    ...formatTwoColRow('Entry ID', entry.id, 'Printed On', printedAt, width, bordered)
  );
  lines.push(
    ...formatTwoColRow(
      'Entry Date',
      formatDateDDMMYYYY(entry.entryDate),
      'Entry Time',
      `${entry.entryTime} IST`,
      width,
      bordered
    )
  );

  if (singleRule) lines.push(singleRule);

  // Highlighted RST Number & Vehicle Number band
  lines.push(
    ...formatTwoColRow(
      'RST NO.',
      entry.rstNumber,
      'VEHICLE NO.',
      entry.vehicleNumber,
      width,
      bordered
    )
  );

  if (singleRule) lines.push(singleRule);

  // Party & Route Details (two-column in 132-col mode, clean full-width wrapped rows in 80-col)
  if (width >= 132) {
    lines.push(
      ...formatTwoColRow(
        'Toll Plaza',
        entry.tollPlazaName,
        'Location',
        entry.locationName,
        width,
        bordered
      )
    );
    lines.push(
      ...formatTwoColRow(
        'Supplier',
        entry.supplierName,
        'Material',
        entry.materialName,
        width,
        bordered
      )
    );
    lines.push(
      ...formatTwoColRow(
        'Transporter',
        entry.transporterName,
        'Operator',
        entry.operatorName,
        width,
        bordered
      )
    );
  } else {
    lines.push(...formatLabeledLines('Toll Plaza', entry.tollPlazaName, width, labelWidth, bordered));
    lines.push(...formatLabeledLines('Supplier', entry.supplierName, width, labelWidth, bordered));
    lines.push(
      ...formatLabeledLines('Transporter', entry.transporterName, width, labelWidth, bordered)
    );
    lines.push(...formatLabeledLines('Location', entry.locationName, width, labelWidth, bordered));
    lines.push(...formatLabeledLines('Material', entry.materialName, width, labelWidth, bordered));
  }

  if (singleRule) lines.push(singleRule);

  // Weight Information
  const grossText = formatDotMatrixWeight(entry.grossWeight, entry.weightUnit);
  const tareText = formatDotMatrixWeight(entry.tareWeight, entry.weightUnit);
  const netText = formatDotMatrixWeight(entry.netWeight, entry.weightUnit);

  if (width >= 132) {
    const inner = bordered ? width - 4 : width;
    const colW = Math.floor((inner - 6) / 3);
    const col3W = inner - 6 - colW * 2;
    const w1 = `Gross Wt : ${padLeft(grossText, 16)}`;
    const w2 = `Tare Wt : ${padLeft(tareText, 16)}`;
    const w3 = `NET WT : ${padLeft(netText, 16)}`;
    if (w1.length <= colW && w2.length <= colW && w3.length <= col3W) {
      const wLine = `${padRight(w1, colW)} | ${padRight(w2, colW)} | ${padRight(w3, col3W)}`;
      lines.push(bordered ? `| ${wLine} |` : wLine);
    } else {
      lines.push(...formatLabeledLines('Gross Weight', grossText, width, labelWidth, bordered));
      lines.push(...formatLabeledLines('Tare Weight', tareText, width, labelWidth, bordered));
      lines.push(...formatLabeledLines('Net Weight', netText, width, labelWidth, bordered));
    }
  } else {
    const inner = bordered ? width - 4 : width;
    const colW = Math.floor((inner - 6) / 3);
    const col3W = inner - 6 - colW * 2;
    const s1 = `Gross: ${grossText}`;
    const s2 = `Tare: ${tareText}`;
    const s3 = `NET: ${netText}`;
    if (s1.length <= colW && s2.length <= colW && s3.length <= col3W) {
      const combined = `${padRight(s1, colW)} | ${padRight(s2, colW)} | ${padRight(s3, col3W)}`;
      lines.push(bordered ? `| ${combined} |` : combined);
    } else {
      lines.push(...formatLabeledLines('Gross Weight', grossText, width, labelWidth, bordered));
      lines.push(...formatLabeledLines('Tare Weight', tareText, width, labelWidth, bordered));
      lines.push(...formatLabeledLines('Net Weight', netText, width, labelWidth, bordered));
    }
  }

  if (dashRule) lines.push(bordered ? `|${'-'.repeat(width - 2)}|` : dashRule);

  // Transport Charges
  const ch1Text = formatDotMatrixCurrency(entry.charge1);
  const ch2Text = formatDotMatrixCurrency(entry.charge2);
  const totalChText = formatDotMatrixCurrency(entry.totalCharge);

  if (width >= 132) {
    const inner = bordered ? width - 4 : width;
    const colW = Math.floor((inner - 6) / 3);
    const col3W = inner - 6 - colW * 2;
    const c1 = `Charge 1 : ${padLeft(ch1Text, 16)}`;
    const c2 = `Charge 2: ${padLeft(ch2Text, 16)}`;
    const c3 = `TOTAL CHARGE: ${padLeft(totalChText, 16)}`;
    if (c1.length <= colW && c2.length <= colW && c3.length <= col3W) {
      const cLine = `${padRight(c1, colW)} | ${padRight(c2, colW)} | ${padRight(c3, col3W)}`;
      lines.push(bordered ? `| ${cLine} |` : cLine);
    } else {
      lines.push(...formatLabeledLines('Charge 1', ch1Text, width, labelWidth, bordered));
      lines.push(...formatLabeledLines('Charge 2', ch2Text, width, labelWidth, bordered));
      lines.push(...formatLabeledLines('Total Charge', totalChText, width, labelWidth, bordered));
    }
  } else {
    const inner = bordered ? width - 4 : width;
    const colW = Math.floor((inner - 6) / 3);
    const col3W = inner - 6 - colW * 2;
    const s1 = `Chg 1: ${ch1Text}`;
    const s2 = `Chg 2: ${ch2Text}`;
    const s3 = `TOTAL: ${totalChText}`;
    if (s1.length <= colW && s2.length <= colW && s3.length <= col3W) {
      const combined = `${padRight(s1, colW)} | ${padRight(s2, colW)} | ${padRight(s3, col3W)}`;
      lines.push(bordered ? `| ${combined} |` : combined);
    } else {
      lines.push(...formatLabeledLines('Charge 1', ch1Text, width, labelWidth, bordered));
      lines.push(...formatLabeledLines('Charge 2', ch2Text, width, labelWidth, bordered));
      lines.push(...formatLabeledLines('Total Charge', totalChText, width, labelWidth, bordered));
    }
  }

  if (singleRule) lines.push(singleRule);

  if (width < 132) {
    lines.push(...formatLabeledLines('Operator', entry.operatorName, width, labelWidth, bordered));
  } else {
    lines.push(
      ...formatLabeledLines(
        'Recorded By',
        `${entry.createdByName} (${entry.status.toUpperCase()})`,
        width,
        labelWidth,
        bordered
      )
    );
  }

  if (bordered) {
    lines.push(`|${' '.repeat(width - 2)}|`);
    lines.push(`|${' '.repeat(width - 2)}|`);
    const sigInner = width - 4;
    const underlineLen = width >= 132 ? 22 : 14;
    const leftSig = `Driver Signature: ${'_'.repeat(underlineLen)}`;
    const rightSig = `Authorized Signature: ${'_'.repeat(underlineLen)}`;
    const gap = Math.max(2, sigInner - leftSig.length - rightSig.length);
    const sigRow = padRight(`${leftSig}${' '.repeat(gap)}${rightSig}`, sigInner);
    lines.push(`| ${sigRow} |`);
    lines.push(doubleRule);
  } else {
    lines.push('');
    lines.push('');
    const underlineLen = width >= 132 ? 22 : 14;
    const leftSig = `Driver Signature: ${'_'.repeat(underlineLen)}`;
    const rightSig = `Authorized Signature: ${'_'.repeat(underlineLen)}`;
    const gap = Math.max(2, width - leftSig.length - rightSig.length);
    lines.push(`${leftSig}${' '.repeat(gap)}${rightSig}`);
  }

  return lines.join('\n');
}

/**
 * Generates an alignment & calibration test page displaying horizontal rulers,
 * vertical line markers, character spacing, line spacing, and paper boundaries.
 */
export function buildDotMatrixTestPageText(config: PrintConfig): string {
  const width = config.charactersPerLine === 132 ? 132 : 80;
  const lines: string[] = [];

  // Build tens & units horizontal alignment rulers
  let tensRuler = '';
  let onesRuler = '';
  for (let col = 1; col <= width; col++) {
    tensRuler += col % 10 === 0 ? String(Math.floor(col / 10) % 10) : ' ';
    onesRuler += String(col % 10);
  }

  lines.push(`+${'-'.repeat(width - 2)}+`);
  lines.push(`|${centerText(`CTC DOT MATRIX PRINTER ALIGNMENT & CALIBRATION TEST (${width} COLS)`, width - 2)}|`);
  lines.push(`+${'-'.repeat(width - 2)}+`);
  lines.push(tensRuler);
  lines.push(onesRuler);
  lines.push('-'.repeat(width));

  const infoRows = [
    `L01 | Paper Size : ${config.paperSize.toUpperCase()} (${config.paperWidthMm}x${config.paperHeightMm}mm) | Orient: ${config.orientation.toUpperCase()}`,
    `L02 | Font       : ${config.fontFamily}, ${config.fontSizePt}pt | Line Spacing: ${config.lineSpacing} | Cols: ${width}`,
    `L03 | Margins    : Left=${config.leftMarginMm}mm, Top=${config.topMarginMm}mm | Copies=${config.copies} | PrePrint=${config.prePrintedForm ? 'YES' : 'NO'}`,
    `L04 | Printed At : ${getCurrentKolkataPrintDateTime()}`,
    `L05 | Horizontal : Verify col 1 '|' and col ${width} '|' sit inside tractor edges.`,
    `L06 | Vertical   : Confirm L01..L16 spacing matches stationery feed.`,
  ];

  for (const row of infoRows) {
    lines.push(`| ${padRight(row, width - 4)} |`);
  }

  lines.push(`+${'-'.repeat(width - 2)}+`);

  // Sample Stress Test (Long names, large weights, large INR charges)
  const sampleLines = [
    `L07 | SAMPLE VEHICLE: MH-12-TR-9988  | RST NO.: RST-2026-88412`,
    `L08 | LONG SUPPLIER : Shree Mahalaxmi Minerals, Aggregates & Roadways Infrastructure Pvt. Ltd.`,
    `L09 | WEIGHT CHECK  : Gross: 125.75 Ton | Tare: 24.50 Ton | Net: 101.25 Ton`,
    `L10 | CHARGE CHECK  : Chg1: Rs. 1,45,000.00 | Chg2: Rs. 12,500.00 | Tot: Rs. 1,57,500.00`,
  ];

  for (const s of sampleLines) {
    const wrapped = wrapTextToWidth(s, width - 4);
    for (const chunk of wrapped) {
      lines.push(`| ${padRight(chunk, width - 4)} |`);
    }
  }

  for (let lineNum = 11; lineNum <= 16; lineNum++) {
    const marker = `L${String(lineNum).padStart(2, '0')} | ---- Vertical Line Spacing & Paper Boundary Marker ----`;
    lines.push(`| ${padRight(marker, width - 4)} |`);
  }

  lines.push(onesRuler);
  lines.push(`+${'-'.repeat(width - 2)}+`);
  return lines.join('\n');
}

/**
 * Modular adapter contract for future ESC/P raw printer drivers (e.g., local USB/Serial agent).
 * Note: Browser `window.print()` cannot send raw ESC/P hardware commands directly;
 * this function intentionally prepares plain text / ESC-P line payloads only.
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
