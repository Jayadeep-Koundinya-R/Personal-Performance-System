import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "@/hooks/use-theme";
import { AuthProvider } from "@/hooks/use-auth";
import { DashboardProviders } from "@/providers/AppProviders";
import { DashboardSection } from "@/components/sections/DashboardSection";
import GuestTrialBanner from "@/components/ui/GuestTrialBanner";
import { formatLocalDate } from "@/lib/dashboard/recommendations";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
      onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    })),
    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn().mockReturnValue({}),
      unsubscribe: vi.fn(),
    })),
    removeChannel: vi.fn(),
  },
}));

vi.mock("@/lib/native-notifications", () => ({
  sendLoginNotification: vi.fn(),
  sendFreeTrialNotification: vi.fn(),
}));

function buildGuestHabits(count: number) {
  const today = formatLocalDate(new Date());
  return Array.from({ length: count }, (_, idx) => ({
    id: `habit_${idx + 1}`,
    name: `Task Item ${String(idx + 1).padStart(2, "0")}`,
    category: "Productivity",
    period: "Daily",
    priority: "Medium",
    dueDate: today,
    completedDates: [],
    streak: 0,
    createdAt: new Date().toISOString(),
  }));
}

function renderWithDashboardProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <DashboardProviders user={{ email: null, isGuest: true }}>
              {ui}
            </DashboardProviders>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("Dashboard Release UX Dropdowns & 47-Task Pagination", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("pps_guest", "true");
    localStorage.setItem("pps_guest_created_at", new Date().toISOString());
    localStorage.setItem("pps_guest_onboarded", "true");
    localStorage.setItem("pps_onboarding_completed", "true");
    localStorage.setItem("habits_guest", JSON.stringify(buildGuestHabits(47)));
  });

  it("folds 47 tasks in Priority View to 10 initially and expands all 47 on clicking Show 37 more tasks", () => {
    const { container } = renderWithDashboardProviders(<DashboardSection suppressNudge={true} />);

    // First 10 checkboxes visible initially, remaining 37 hidden until expanded
    expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(10);
    expect(screen.queryByText("Task Item 47")).toBeNull();

    const expandBtn = screen.getByText(/Show 37 more tasks/i).closest("button")!;
    fireEvent.click(expandBtn);

    expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(47);
    expect(screen.getAllByText("Task Item 47").length).toBeGreaterThan(0);

    const collapseBtn = screen.getByText(/Show top 10 only/i).closest("button")!;
    fireEvent.click(collapseBtn);

    expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(10);
    expect(screen.queryByText("Task Item 47")).toBeNull();
  });

  it("collapses Command Hub & Ecosystem and the 30-Day Activity Heatmap calendar by default until clicked", () => {
    localStorage.setItem("habits_guest", JSON.stringify(buildGuestHabits(2)));
    renderWithDashboardProviders(<DashboardSection suppressNudge={true} />);

    const commandHubToggle = screen.getByText("Command Hub & Ecosystem").closest("button")!;
    expect(commandHubToggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Consistency & Stats")).toBeNull();

    fireEvent.click(commandHubToggle);
    expect(commandHubToggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Consistency & Stats")).toBeInTheDocument();
    expect(screen.getByText("Scratchpad & Notes")).toBeInTheDocument();

    const heatmapToggle = screen.getByText("30-Day Activity Heatmap").closest("button")!;
    expect(heatmapToggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(/Daily completion intensity/i)).toBeNull();

    fireEvent.click(heatmapToggle);
    expect(heatmapToggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/Daily completion intensity/i)).toBeInTheDocument();
  });

  it("renders GuestTrialBanner with responsive vertical-stack classes to prevent 390px overlap", () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <GuestTrialBanner />
        </AuthProvider>
      </MemoryRouter>
    );

    const aside = screen.getByLabelText("Demo Trial Notification");
    expect(aside.className).toContain("flex-col");
    expect(aside.className).toContain("sm:flex-row");

    const messageSpan = screen.getByText(/create an account to keep progress/i);
    expect(messageSpan.className).not.toContain("shrink-0");
    expect(screen.getByRole("link", { name: /Save Progress \/ Sync Account/i })).toBeInTheDocument();
  });
});
