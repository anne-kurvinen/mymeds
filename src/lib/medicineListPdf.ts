import { formatFrequencyLabel, formatShortDate, getLocalDateString } from './reminders';
import type { Medicine } from './types';

// WinAnsiEncoding (Windows-1252) byte encoding for Type1 Helvetica fonts
function toWinAnsiHex(str: string): string {
  const map: Record<number, number> = {
    0x2013: 0x96, // en-dash
    0x2014: 0x97, // em-dash
    0x2018: 0x91, // left single quote
    0x2019: 0x92, // right single quote
    0x201c: 0x93, // left double quote
    0x201d: 0x94, // right double quote
    0x2022: 0x95, // bullet
    0x2026: 0x85, // ellipsis
    0x20ac: 0x80, // euro
  };

  let hex = '';
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    let byte = 0x3f; // '?'
    if (code >= 0x20 && code <= 0x7e) {
      byte = code;
    } else if (code >= 0xa0 && code <= 0xff) {
      byte = code; // Latin-1 (includes å ä ö Å Ä Ö é ° ®)
    } else if (map[code] !== undefined) {
      byte = map[code];
    }
    hex += byte.toString(16).padStart(2, '0');
  }
  return `<${hex}>`;
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [''];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export interface MedicineListPdfOptions {
  medicines: Medicine[];
  patientName?: string;
  note?: string;
  generatedDate?: string;
}

/**
 * Generates a standards-compliant A4 PDF (PDF 1.4) of the deduplicated
 * Medicines & doses list with zero external dependencies.
 */
export function buildMedicineListPdfBytes(options: MedicineListPdfOptions): Uint8Array {
  const {
    medicines,
    patientName = '',
    note = '',
    generatedDate = getLocalDateString(),
  } = options;

  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN = 44;
  const CONTENT_W = PAGE_W - MARGIN * 2;

  // Column x-positions and widths
  const col1X = MARGIN + 6;
  const col2X = MARGIN + 185;
  const col3X = MARGIN + 355;

  const pageStreams: string[] = [];
  let cmds: string[] = [];
  let y = PAGE_H - MARGIN;

  const pushText = (
    x: number,
    yPos: number,
    text: string,
    font: 'F1' | 'F2',
    size: number,
    rgb: [number, number, number] = [0.12, 0.11, 0.13]
  ) => {
    cmds.push(
      `BT /${font} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg 1 0 0 1 ${x.toFixed(2)} ${yPos.toFixed(2)} Tm ${toWinAnsiHex(text)} Tj ET`
    );
  };

  const pushRect = (
    x: number,
    yPos: number,
    w: number,
    h: number,
    rgb: [number, number, number]
  ) => {
    cmds.push(
      `${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x.toFixed(2)} ${yPos.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`
    );
  };

  const pushLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    rgb: [number, number, number] = [0.89, 0.87, 0.86],
    width = 0.6
  ) => {
    cmds.push(
      `${width} w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`
    );
  };

  const drawTableHeader = () => {
    pushRect(MARGIN, y - 22, CONTENT_W, 22, [0.98, 0.96, 0.96]);
    pushText(col1X, y - 15, 'MEDICINE & STRENGTH', 'F2', 8.5, [0.4, 0.38, 0.4]);
    pushText(col2X, y - 15, 'DOSE', 'F2', 8.5, [0.4, 0.38, 0.4]);
    pushText(col3X, y - 15, 'SCHEDULE / NOTES', 'F2', 8.5, [0.4, 0.38, 0.4]);
    pushLine(MARGIN, y - 22, MARGIN + CONTENT_W, y - 22, [0.85, 0.82, 0.81], 0.8);
    y -= 26;
  };

  const startNewPage = (isFirst: boolean) => {
    if (cmds.length > 0) {
      pageStreams.push(cmds.join('\n'));
      cmds = [];
    }
    y = PAGE_H - MARGIN;

    // Crimson top accent bar
    pushRect(MARGIN, y + 6, CONTENT_W, 4, [0.784, 0.118, 0.294]);
    y -= 14;

    if (isFirst) {
      pushText(MARGIN, y, 'Medication List', 'F2', 18, [0.12, 0.11, 0.13]);
      pushText(
        PAGE_W - MARGIN - 115,
        y + 2,
        `Date: ${formatShortDate(generatedDate)}`,
        'F1',
        9.5,
        [0.4, 0.38, 0.4]
      );
      y -= 18;

      if (patientName.trim()) {
        pushText(MARGIN, y, `Patient: ${patientName.trim()}`, 'F2', 10.5, [0.12, 0.11, 0.13]);
        y -= 15;
      }

      pushText(
        MARGIN,
        y,
        `Total medicines: ${medicines.length}`,
        'F1',
        9.5,
        [0.4, 0.38, 0.4]
      );
      y -= 14;

      if (note.trim()) {
        const noteLines = wrapText(`Note: ${note.trim()}`, 95);
        for (const nl of noteLines) {
          pushText(MARGIN, y, nl, 'F1', 9.5, [0.25, 0.23, 0.25]);
          y -= 13;
        }
        y -= 4;
      } else {
        y -= 6;
      }
    } else {
      pushText(MARGIN, y, 'Medication List (continued)', 'F2', 12, [0.12, 0.11, 0.13]);
      y -= 18;
    }

    drawTableHeader();
  };

  startNewPage(true);

  const sorted = [...medicines].sort((a, b) => a.name.localeCompare(b.name));

  for (const med of sorted) {
    const medTitle = med.strength ? `${med.name} ${med.strength}` : med.name;
    const doseStr = med.doseText || 'Not stated';

    const detailParts: string[] = [];
    if (med.timesOfDay.length > 0 || med.frequencyType === 'every_n_days') {
      detailParts.push(formatFrequencyLabel(med));
    }
    if (med.timeOfDayCategory && med.timeOfDayCategory !== 'Not stated') {
      detailParts.push(med.timeOfDayCategory);
    }
    if (med.notes) {
      // Keep notes concise on PDF row
      const firstSegment = med.notes.split('·')[0].trim();
      if (firstSegment) detailParts.push(firstSegment);
    }
    const detailStr = detailParts.join(' · ') || '—';

    const col1Lines = wrapText(medTitle, 28);
    const col2Lines = wrapText(doseStr, 27);
    const col3Lines = wrapText(detailStr, 26);

    const maxLines = Math.max(col1Lines.length, col2Lines.length, col3Lines.length);
    const rowHeight = maxLines * 13 + 12;

    if (y - rowHeight < MARGIN + 36) {
      startNewPage(false);
    }

    let lineY = y - 11;
    for (let i = 0; i < maxLines; i++) {
      if (col1Lines[i]) {
        pushText(col1X, lineY, col1Lines[i], i === 0 ? 'F2' : 'F1', 9.5, [0.12, 0.11, 0.13]);
      }
      if (col2Lines[i]) {
        pushText(col2X, lineY, col2Lines[i], 'F1', 9.5, [0.12, 0.11, 0.13]);
      }
      if (col3Lines[i]) {
        pushText(col3X, lineY, col3Lines[i], 'F1', 9, [0.4, 0.38, 0.4]);
      }
      lineY -= 13;
    }

    y -= rowHeight;
    pushLine(MARGIN, y, MARGIN + CONTENT_W, y, [0.92, 0.9, 0.89], 0.5);
  }

  if (cmds.length > 0) {
    pageStreams.push(cmds.join('\n'));
  }

  // Add footer with page numbers to each page stream
  const totalPages = pageStreams.length;
  const finalizedStreams = pageStreams.map((stream, index) => {
    const footer = [
      `0.5 w 0.89 0.87 0.86 RG ${MARGIN} ${MARGIN + 16} m ${MARGIN + CONTENT_W} ${MARGIN + 16} l S`,
      `BT /F1 8 Tf 0.45 0.43 0.45 rg 1 0 0 1 ${MARGIN} ${MARGIN + 4} Tm ${toWinAnsiHex(
        'Generated by MyMeds · This list does not replace advice from your doctor or pharmacist.'
      )} Tj ET`,
      `BT /F1 8 Tf 0.45 0.43 0.45 rg 1 0 0 1 ${PAGE_W - MARGIN - 48} ${MARGIN + 4} Tm ${toWinAnsiHex(
        `Page ${index + 1} of ${totalPages}`
      )} Tj ET`,
    ].join('\n');
    return `${stream}\n${footer}`;
  });

  // Assemble PDF objects
  // Obj 1: Catalog, Obj 2: Pages, Obj 3: Helvetica, Obj 4: Helvetica-Bold
  // Pages start at Obj 5 (pair of Page obj + Content stream obj)
  const objects: string[] = [];
  const pageObjNums: number[] = [];

  for (let i = 0; i < finalizedStreams.length; i++) {
    pageObjNums.push(5 + i * 2);
  }

  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj`);
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>\nendobj`
  );
  objects.push(
    `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj`
  );
  objects.push(
    `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj`
  );

  for (let i = 0; i < finalizedStreams.length; i++) {
    const pageNum = 5 + i * 2;
    const contentNum = pageNum + 1;
    const stream = finalizedStreams[i];
    const byteLen = new TextEncoder().encode(stream).length;

    objects.push(
      `${pageNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentNum} 0 R >>\nendobj`
    );
    objects.push(
      `${contentNum} 0 obj\n<< /Length ${byteLen} >>\nstream\n${stream}\nendstream\nendobj`
    );
  }

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let byteOffset = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    byteOffset += b.length;
  };

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  for (const obj of objects) {
    offsets.push(byteOffset);
    pushStr(obj + '\n');
  }

  const xrefStart = byteOffset;
  pushStr(`xref\n0 ${objects.length + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  );

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const pdf = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    pdf.set(c, pos);
    pos += c.length;
  }
  return pdf;
}

export function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function buildPlainTextMedicineList(
  medicines: Medicine[],
  patientName?: string,
  note?: string
): string {
  const sorted = [...medicines].sort((a, b) => a.name.localeCompare(b.name));
  const lines: string[] = [
    note?.trim() || 'Attached is my current medication list.',
    '',
    `Medication List (${formatShortDate(getLocalDateString())})`,
  ];
  if (patientName?.trim()) {
    lines.push(`Patient: ${patientName.trim()}`);
  }
  lines.push('');
  for (const med of sorted) {
    const title = med.strength ? `${med.name} ${med.strength}` : med.name;
    lines.push(`- ${title}: ${med.doseText || 'Dose not stated'}`);
  }
  lines.push('');
  lines.push('Generated with MyMeds.');
  return lines.join('\n');
}
