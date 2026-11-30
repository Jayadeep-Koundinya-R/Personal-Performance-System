import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import PwaInstallBanner from "../PwaInstallBanner";
import * as nativeNotifications from "@/lib/native-notifications";

vi.mock("framer-motion", () => ({
  motion: {
    div: (props: React.HTMLAttributes<HTMLDivElement>) => <div {...props} />,
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/lib/native-notifications", () => ({
  isNativeMobile: vi.fn(() => false),
}));

describe("PwaInstallBanner", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(nativeNotifications.isNativeMobile).mockReturnValue(false);
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: false,
        media: "",
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  it("renders install prompt when beforeinstallprompt fires and calls prompt on Install click", async () => {
    render(<PwaInstallBanner />);
    expect(screen.queryByRole("region", { name: /install pps application/i })).toBeNull();

    const promptMock = vi.fn().mockResolvedValue(undefined);
    const event = new Event("beforeinstallprompt") as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
    };
    event.prompt = promptMock;
    event.userChoice = Promise.resolve({ outcome: "accepted", platform: "web" });

    fireEvent(window, event);

    expect(screen.getByRole("region", { name: /install pps application/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^install$/i }));
    await waitFor(() => {
      expect(promptMock).toHaveBeenCalledTimes(1);
    });
    expect(localStorage.getItem("pps_pwa_install_dismissed")).toBe("true");
  });

  it("persists dismissal in localStorage when dismiss button is clicked", () => {
    render(<PwaInstallBanner />);
    const event = new Event("beforeinstallprompt") as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
    };
    event.prompt = vi.fn();
    event.userChoice = Promise.resolve({ outcome: "dismissed", platform: "web" });
    fireEvent(window, event);

    fireEvent.click(screen.getByRole("button", { name: /dismiss install app prompt/i }));
    expect(screen.queryByRole("region", { name: /install pps application/i })).toBeNull();
    expect(localStorage.getItem("pps_pwa_install_dismissed")).toBe("true");
  });

  it("does not render on native mobile", () => {
    vi.mocked(nativeNotifications.isNativeMobile).mockReturnValue(true);
    render(<PwaInstallBanner />);
    const event = new Event("beforeinstallprompt");
    fireEvent(window, event);
    expect(screen.queryByRole("region", { name: /install pps application/i })).toBeNull();
  });
});
