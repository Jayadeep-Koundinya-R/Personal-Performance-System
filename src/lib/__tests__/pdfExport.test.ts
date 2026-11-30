import { describe, it, expect, vi, beforeEach } from "vitest";
import { exportExecutivePerformancePDF } from "../pdfExport";

const saveSpy = vi.fn();
const textSpy = vi.fn();

vi.mock("jspdf", () => ({
  jsPDF: vi.fn().mockImplementation(() => ({
    setFont: vi.fn(),
    setFontSize: vi.fn(),
    setTextColor: vi.fn(),
    text: textSpy,
    save: saveSpy,
  })),
}));

const autoTableSpy = vi.fn();
vi.mock("jspdf-autotable", () => ({
  default: (...args: any[]) => autoTableSpy(...args),
}));

describe("exportExecutivePerformancePDF (jsPDF v4 + autoTable v5)", () => {
  beforeEach(() => {
    saveSpy.mockClear();
    textSpy.mockClear();
    autoTableSpy.mockClear();
  });

  it("renders summary lines, sanitizes emojis, calls autoTable(doc, ...) and saves PDF", () => {
    exportExecutivePerformancePDF({
      subtitle: "Executive Performance Report (WEEKLY)",
      summaryLines: ["Date Generated: 2026-11-26", "Total Completions: 12"],
      headers: ["Rank", "Habit Name", "Category", "Completions", "Rate %", "Status"],
      rows: [["#1", "Read 20 pages 📚", "Learning", "6 / 7 days", "86%", "STRONG"]],
      filename: "PPS_Test.pdf",
    });

    expect(textSpy).toHaveBeenCalledWith("PERSONAL PERFORMANCE SYSTEM", 14, 20);
    expect(autoTableSpy).toHaveBeenCalledTimes(1);
    const [, tableConfig] = autoTableSpy.mock.calls[0];
    expect(tableConfig.body).toEqual([["#1", "Read 20 pages", "Learning", "6 / 7 days", "86%", "STRONG"]]);
    expect(saveSpy).toHaveBeenCalledWith("PPS_Test.pdf");
  });

  it("handles empty rows gracefully with fallback row", () => {
    exportExecutivePerformancePDF({
      subtitle: "Executive Performance Report",
      summaryLines: ["Completions: 0"],
      headers: ["Rank", "Habit Name", "Category", "Completions", "Rate %", "Status"],
      rows: [],
      filename: "PPS_Empty.pdf",
    });

    expect(autoTableSpy).toHaveBeenCalledTimes(1);
    const [, tableConfig] = autoTableSpy.mock.calls[0];
    expect(tableConfig.body[0][1]).toContain("No habit records");
    expect(saveSpy).toHaveBeenCalledWith("PPS_Empty.pdf");
  });
});
