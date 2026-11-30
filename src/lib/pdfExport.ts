import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export interface ExecutivePdfReportInput {
  title?: string;
  subtitle: string;
  summaryLines: string[];
  headers: string[];
  rows: Array<Array<string | number>>;
  headFillColor?: [number, number, number];
  filename: string;
  autoTableStartY?: number;
}

/**
 * Strip unsupported Unicode pictographs so jsPDF Helvetica never renders garbled glyphs.
 */
function sanitizePdfText(value: string | number): string {
  return String(value)
    .replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Generate and download an executive PDF performance report via jsPDF v4 + jspdf-autotable v5.
 */
export function exportExecutivePerformancePDF({
  title = "PERSONAL PERFORMANCE SYSTEM",
  subtitle,
  summaryLines,
  headers,
  rows,
  headFillColor = [79, 70, 229],
  filename,
  autoTableStartY,
}: ExecutivePdfReportInput): void {
  const doc = new jsPDF();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text(sanitizePdfText(title), 14, 20);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.setTextColor(100);
  doc.text(sanitizePdfText(subtitle), 14, 28);

  doc.setFontSize(10);
  doc.setTextColor(0);

  let y = 38;
  for (const line of summaryLines) {
    doc.text(sanitizePdfText(line), 14, y);
    y += 6;
  }

  const startY = autoTableStartY ?? Math.max(y + 4, 65);
  const sanitizedRows =
    rows.length > 0
      ? rows.map((row) => row.map((cell) => sanitizePdfText(cell)))
      : [["--", "No habit records available in this window", "--", "--", "--", "--"]];

  autoTable(doc, {
    startY,
    head: [headers.map((h) => sanitizePdfText(h))],
    body: sanitizedRows,
    theme: "grid",
    headStyles: { fillColor: headFillColor },
  });

  doc.save(filename);
}
