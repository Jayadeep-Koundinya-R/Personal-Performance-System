import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { isChunkLoadError, attemptChunkRecoveryReload } from "../lazyWithRetry";
import { SectionErrorBoundary } from "@/components/SectionErrorBoundary";
import { exportToCSV } from "../dataExport";

describe("Chunk Load Resilience & Export Reliability", () => {
  const originalLocation = window.location;

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });

  it("identifies dynamic module and chunk load errors accurately", () => {
    expect(isChunkLoadError(new TypeError("Failed to fetch dynamically imported module: https://example.com/assets/Streak.js"))).toBe(true);
    expect(isChunkLoadError(new Error("Importing a module script failed"))).toBe(true);
    expect(isChunkLoadError(new Error("ChunkLoadError: Loading chunk 12 failed"))).toBe(true);
    expect(isChunkLoadError(new Error("Network timeout reading JSON"))).toBe(false);
  });

  it("reloads at most once inside the 15s cooldown window", () => {
    const reloadMock = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, reload: reloadMock },
    });

    expect(attemptChunkRecoveryReload()).toBe(true);
    expect(reloadMock).toHaveBeenCalledTimes(1);

    // Second attempt inside cooldown must not cause a reload loop
    expect(attemptChunkRecoveryReload()).toBe(false);
    expect(reloadMock).toHaveBeenCalledTimes(1);
  });

  it("reloads the page on Retry Section when SectionErrorBoundary catches a chunk load failure", () => {
    const reloadMock = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, reload: reloadMock },
    });

    const spyConsole = vi.spyOn(console, "error").mockImplementation(() => {});
    const BrokenChunk = () => {
      throw new TypeError("Failed to fetch dynamically imported module: https://app.test/assets/StreakSection-old.js");
    };

    render(
      <SectionErrorBoundary sectionName="Streak">
        <BrokenChunk />
      </SectionErrorBoundary>
    );

    expect(screen.getByText(/Unable to load Streak/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Retry Section/i }));
    expect(reloadMock).toHaveBeenCalledTimes(1);
    spyConsole.mockRestore();
  });

  it("defers URL.revokeObjectURL during CSV export so browser download pipelines never race", () => {
    vi.useFakeTimers();
    const origCreate = (URL as any).createObjectURL;
    const origRevoke = (URL as any).revokeObjectURL;
    const createMock = vi.fn(() => "blob:pps-csv-test");
    const revokeMock = vi.fn();
    (URL as any).createObjectURL = createMock;
    (URL as any).revokeObjectURL = revokeMock;
    const origClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = vi.fn();

    try {
      exportToCSV([
        {
          id: "h1",
          name: "Deep Focus",
          category: "Productivity",
          priority: "High",
          period: "Daily",
          dueDate: "2026-11-30",
          completedDates: ["2026-11-30"],
          streak: 3,
          lastCompletedDate: "2026-11-30",
          freezeCredits: 2,
        },
      ]);

      expect(createMock).toHaveBeenCalledTimes(1);
      expect(revokeMock).not.toHaveBeenCalled();

      vi.advanceTimersByTime(1600);
      expect(revokeMock).toHaveBeenCalledWith("blob:pps-csv-test");
    } finally {
      HTMLAnchorElement.prototype.click = origClick;
      (URL as any).createObjectURL = origCreate;
      (URL as any).revokeObjectURL = origRevoke;
    }
  });
});
