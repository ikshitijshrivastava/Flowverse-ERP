import { buildCsvReport } from '../principalBiEngine';
import { APP_VERSION_INFO } from '../appVersion';
import { ComputedReport } from './reportTypes';
import { getIstDateIso } from '../istDate';

export function buildReportCsv(report: ComputedReport): string {
  const headers = report.columns.map((c) => c.label);
  const rows = report.rows.map((r) => report.columns.map((c) => r.cells[c.key] ?? ''));
  return buildCsvReport(headers, rows);
}

export function triggerReportCsvDownload(report: ComputedReport): string {
  const csv = buildReportCsv(report);
  const filename = `distributionflow-report-${String(report.number).padStart(2, '0')}-${report.id}.csv`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return filename;
}

/**
 * Rasterizes an on-screen SVG chart into a crisp PNG data URL via HTML5 Canvas
 * so both PDF export and WhatsApp image share include the live visual chart!
 */
export async function renderSvgToPngDataUrl(
  svgEl: SVGSVGElement | null,
  bgColor = '#ffffff',
  scale = 2
): Promise<string | null> {
  if (!svgEl || typeof document === 'undefined' || typeof window === 'undefined') return null;
  try {
    const serializer = new XMLSerializer();
    let svgString = serializer.serializeToString(svgEl);
    if (!svgString.includes('xmlns="http://www.w3.org/2000/svg"')) {
      svgString = svgString.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    const vb = svgEl.viewBox?.baseVal;
    const width = Math.max(320, Math.round((vb?.width || svgEl.clientWidth || 640)));
    const height = Math.max(180, Math.round((vb?.height || svgEl.clientHeight || 260)));

    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    return await new Promise<string | null>((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = width * scale;
          canvas.height = height * scale;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(url);
            resolve(null);
            return;
          }
          ctx.fillStyle = bgColor;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(url);
          resolve(canvas.toDataURL('image/png'));
        } catch {
          URL.revokeObjectURL(url);
          resolve(null);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  } catch {
    return null;
  }
}

/**
 * Generates an A4 PDF report using lazy-loaded jsPDF, embedding the live chart PNG,
 * summary cards, plain-English "What to do", formula note, and tabular rows.
 */
export async function downloadReportPdfWithChart(input: {
  report: ComputedReport;
  companyName: string;
  mainChartSvg: SVGSVGElement | null;
  secondaryChartSvg?: SVGSVGElement | null;
}): Promise<string> {
  const { report, companyName, mainChartSvg, secondaryChartSvg } = input;
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const filename = `distributionflow-report-${String(report.number).padStart(2, '0')}-${report.id}.pdf`;

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.text(`#${report.number} ${report.title}`.slice(0, 72), 12, 11);
  doc.setFontSize(8.5);
  doc.text(`${companyName} • Generated ${getIstDateIso()}${report.dataCovered ? ` • ${report.dataCovered.dateRangeLabel} (${report.dataCovered.recordsUsed} ${report.dataCovered.recordUnitEn})` : ''}`.slice(0, 105), 12, 18);

  let y = 31;

  // Summary cards row
  doc.setTextColor(15, 23, 42);
  const cards = report.summaryCards.slice(0, 4);
  const cardW = cards.length > 0 ? Math.floor(186 / cards.length) - 2 : 45;
  cards.forEach((c, idx) => {
    const x = 12 + idx * (cardW + 2);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, cardW, 16, 2, 2, 'FD');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(c.label.slice(0, 24), x + 2.5, y + 5.5);
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(String(c.value).slice(0, 20), x + 2.5, y + 12.5);
  });
  y += 22;

  // Embed Main Chart PNG inside PDF!
  const mainPng = await renderSvgToPngDataUrl(mainChartSvg, '#ffffff', 2);
  if (mainPng) {
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text(report.mainChart.title.slice(0, 80), 12, y);
    y += 3;
    doc.addImage(mainPng, 'PNG', 12, y, 186, 68);
    y += 73;
  }

  // Embed optional Secondary Chart PNG
  if (secondaryChartSvg && report.secondaryChart) {
    const secPng = await renderSvgToPngDataUrl(secondaryChartSvg, '#ffffff', 2);
    if (secPng) {
      if (y > 210) { doc.addPage(); y = 16; }
      doc.setFontSize(9.5);
      doc.setTextColor(30, 41, 59);
      doc.text(report.secondaryChart.title.slice(0, 80), 12, y);
      y += 3;
      doc.addImage(secPng, 'PNG', 12, y, 186, 52);
      y += 57;
    }
  }

  // What to do & Formula block
  if (y > 240) { doc.addPage(); y = 16; }
  doc.setFillColor(238, 242, 255);
  doc.roundedRect(12, y, 186, 14, 2, 2, 'F');
  doc.setFontSize(8.5);
  doc.setTextColor(49, 46, 129);
  doc.text(`What to do: ${report.whatToDo}`.slice(0, 110), 15, y + 6);
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Formula: ${report.howCalculated}`.slice(0, 125), 15, y + 11.5);
  y += 19;

  // Table rows (up to 30 rows per page cleanly)
  if (report.rows.length > 0) {
    const cols = report.columns.slice(0, 6);
    const colW = Math.floor(186 / Math.max(1, cols.length));
    doc.setFillColor(241, 245, 249);
    doc.rect(12, y, 186, 7, 'F');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    cols.forEach((col, ci) => {
      doc.text(col.label.slice(0, 18), 13.5 + ci * colW, y + 5);
    });
    y += 9;

    for (const row of report.rows.slice(0, 40)) {
      if (y > 280) {
        doc.addPage();
        y = 16;
      }
      cols.forEach((col, ci) => {
        const val = String(row.cells[col.key] ?? '').slice(0, 22);
        doc.text(val, 13.5 + ci * colW, y);
      });
      y += 6;
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(`${APP_VERSION_INFO.exportFooter} • Page ${p}/${totalPages}`, 12, 291);
  }
  doc.save(filename);
  return filename;
}

/**
 * Generates a crisp WhatsApp-ready PNG card (title + KPI summary + live SVG chart + action line)
 * and shares via native Android/iOS Web Share API (falling back cleanly to PNG download + WhatsApp text handoff).
 */
export async function shareReportOnWhatsAppAsImage(input: {
  report: ComputedReport;
  companyName: string;
  mainChartSvg: SVGSVGElement | null;
}): Promise<{ sharedNative: boolean; filename: string }> {
  const { report, companyName, mainChartSvg } = input;
  const filename = `report-${String(report.number).padStart(2, '0')}-${report.id}.png`;
  const chartPng = await renderSvgToPngDataUrl(mainChartSvg, '#ffffff', 2);

  let shareBlob: Blob | null = null;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 960;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Dark indigo header card
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, 128);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px "Noto Sans Devanagari", system-ui, sans-serif';
      ctx.fillText(`#${report.number} ${report.title}`, 36, 62);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '22px "Noto Sans Devanagari", system-ui, sans-serif';
      ctx.fillText(`${companyName} • ${getIstDateIso()}`, 36, 102);

      // Summary KPI tiles
      const cards = report.summaryCards.slice(0, 4);
      const cw = Math.floor((1080 - 72 - (cards.length - 1) * 16) / Math.max(1, cards.length));
      cards.forEach((c, idx) => {
        const x = 36 + idx * (cw + 16);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x, 152, cw, 104);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, 152, cw, 104);
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 20px "Noto Sans Devanagari", system-ui, sans-serif';
        ctx.fillText(c.label.slice(0, 22), x + 16, 188);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 30px "Noto Sans Devanagari", system-ui, sans-serif';
        ctx.fillText(String(c.value).slice(0, 18), x + 16, 234);
      });

      // Embed chart PNG
      if (chartPng) {
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            ctx.drawImage(img, 36, 282, 1008, 490);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = chartPng;
        });
      }

      // What to do footer
      ctx.fillStyle = '#eef2ff';
      ctx.fillRect(36, 796, 1008, 124);
      ctx.fillStyle = '#312e81';
      ctx.font = 'bold 23px "Noto Sans Devanagari", system-ui, sans-serif';
      ctx.fillText(`Action: ${report.whatToDo.slice(0, 74)}`, 56, 846);
      if (report.whatToDo.length > 74) {
        ctx.fillText(report.whatToDo.slice(74, 148), 56, 886);
      }

      shareBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
    }
  }

  const captionText = `*${companyName} — ${report.title}*\n${report.summaryCards
    .slice(0, 3)
    .map((c) => `• ${c.label}: ${c.value}`)
    .join('\n')}\nAction: ${report.whatToDo}`;

  if (shareBlob && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([shareBlob], filename, { type: 'image/png' });
      const navWithCanShare = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
      if (!navWithCanShare.canShare || navWithCanShare.canShare({ files: [file] })) {
        await navigator.share({ title: report.title, text: captionText, files: [file] });
        return { sharedNative: true, filename };
      }
    } catch {
      // fall back to PNG download + WhatsApp handoff
    }
  }

  if (shareBlob) {
    const url = URL.createObjectURL(shareBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
  const waUrl = `https://wa.me/?text=${encodeURIComponent(captionText)}`;
  if (typeof window !== 'undefined') {
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  }
  return { sharedNative: false, filename };
}
