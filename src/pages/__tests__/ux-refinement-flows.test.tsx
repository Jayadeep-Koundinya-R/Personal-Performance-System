import { describe, it, expect, beforeEach, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "@/hooks/use-auth";
import { ThemeProvider } from "@/hooks/use-theme";
import { SubscriptionProvider } from "@/hooks/use-subscription";
import { HabitsProvider, useHabits } from "@/hooks/use-habits";
import { FocusTimerProvider } from "@/hooks/use-focus-timer";
import { UserSettingsProvider } from "@/hooks/use-user-settings";
import { useAuth } from "@/hooks/use-auth";
import { FEATURE_FLAGS } from "@/config/features";
import { DashboardCommandHub } from "@/components/dashboard/v2/DashboardCommandHub";
import CalendarSection from "@/components/sections/CalendarSection";
import GuestTrialBanner from "@/components/ui/GuestTrialBanner";
import { GuidedTooltipTour } from "@/components/onboarding/GuidedTooltipTour";
import { ContextualUpgradeModal } from "@/components/pricing/ContextualUpgradeModal";
import { ProAiPerformanceAgentBox } from "@/components/dashboard/v2/ProAiPerformanceAgentBox";
import { HeroDemoWalkthrough } from "@/components/home/HeroDemoWalkthrough";
import OnboardingPage from "@/pages/Onboarding";

vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...rest }: any) => <div {...rest}>{children}</div>,
    aside: ({ children, ...rest }: any) => <aside {...rest}>{children}</aside>,
    li: ({ children, ...rest }: any) => <li {...rest}>{children}</li>,
    h3: ({ children, ...rest }: any) => <h3 {...rest}>{children}</h3>,
    p: ({ children, ...rest }: any) => <p {...rest}>{children}</p>,
    button: ({ children, ...rest }: any) => <button {...rest}>{children}</button>,
    span: ({ children, ...rest }: any) => <span {...rest}>{children}</span>,
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));

vi.mock("@/integrations/supabase/client", () => {
  const ch: any = {
    on: () => ch,
    subscribe: () => ({ unsubscribe: vi.fn() }),
    unsubscribe: vi.fn(),
  };
  return {
    supabase: {
      auth: {
        getSession: () => Promise.resolve({ data: { session: null }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
        signOut: () => Promise.resolve({ error: null }),
      },
      channel: () => ch,
      removeChannel: vi.fn(),
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: () => Promise.resolve({ data: null, error: null }),
            order: () => Promise.resolve({ data: [], error: null }),
          }),
        }),
        upsert: () => Promise.resolve({ error: null }),
      }),
    },
  };
});

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

function DemoHabitsHarness() {
  const { habits, toggleCompletion, getTodayStr } = useHabits();
  const todayStr = getTodayStr();
  return (
    <div>
      {habits.map((h) => (
        <div key={h.id}>
          <span>{h.name}</span>
          <input
            type="checkbox"
            aria-label={`Complete ${h.name}`}
            checked={h.completedDates.includes(todayStr)}
            onChange={() => toggleCompletion(h.id)}
          />
        </div>
      ))}
    </div>
  );
}

describe("PPS UX Refinement Flows (3-Day Sprint + Day-4 Demo)", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    if (typeof document !== "undefined") {
      document.cookie = "pps_gt=; max-age=0; path=/";
    }
    vi.clearAllMocks();
  });

  it("Flow 1 (Demo): seeds 3 zero-friction sample habits and shows 7-day auto-expire banner copy", async () => {
    localStorage.setItem("pps_guest", "true");
    localStorage.setItem("pps_guest_created_at", new Date().toISOString());

    render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <UserSettingsProvider userId={undefined} isGuest={true}>
              <HabitsProvider userEmail={null} userId={undefined} isGuest={true}>
                <GuestTrialBanner />
                <DemoHabitsHarness />
              </HabitsProvider>
            </UserSettingsProvider>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Drink water")).toBeInTheDocument();
      expect(screen.getByText("Read 20 min")).toBeInTheDocument();
      expect(screen.getByText("Focus sprint 25m")).toBeInTheDocument();
    });

    expect(
      screen.getByText(/Demo ends in 7 days — create an account to keep progress\./i)
    ).toBeInTheDocument();

    // First habit completion works immediately without blocking modals
    const firstCheckbox = screen.getByLabelText("Complete Drink water") as HTMLInputElement;
    expect(firstCheckbox.checked).toBe(false);
    fireEvent.click(firstCheckbox);
    await waitFor(() => {
      expect(firstCheckbox.checked).toBe(true);
    });
  });

  it("Flow 2 (Tooltip Tour): guides user from Step 1 (habit) -> Step 2 (XP) -> Step 3 (streak)", async () => {
    const onFinish = vi.fn();
    const { rerender } = render(
      <GuidedTooltipTour
        visible={true}
        completedTodayCount={0}
        xp={0}
        maxStreak={0}
        onFinish={onFinish}
      />
    );

    expect(screen.getByText(/Step 1 of 3 • Complete a Habit/i)).toBeInTheDocument();
    expect(screen.getByText(/Tap your first habit checkbox/i)).toBeInTheDocument();

    // Simulate user completing a habit
    rerender(
      <GuidedTooltipTour
        visible={true}
        completedTodayCount={1}
        xp={10}
        maxStreak={1}
        onFinish={onFinish}
      />
    );

    await waitFor(
      () => {
        expect(screen.getByText(/Step 2 of 3 • See XP Earned/i)).toBeInTheDocument();
      },
      { timeout: 1500 }
    );

    fireEvent.click(screen.getByRole("button", { name: /Next: Streak Protection/i }));
    expect(screen.getByText(/Step 3 of 3 • Protect Your Streak/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Got it, let's focus!/i }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("Flow 3 (Free Signup Onboarding & Contextual Upgrade): guided single-field onboarding + soft modal with Maybe later", async () => {
    const mockActivate = vi.fn();
    const mockDismiss = vi.fn();

    render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <UserSettingsProvider userId="u-free" isGuest={false}>
              <HabitsProvider userEmail="free@test.com" userId="u-free" isGuest={false}>
                <OnboardingPage />
                <ContextualUpgradeModal
                  isOpen={true}
                  triggerReason="ai_tap"
                  onActivateSandbox={mockActivate}
                  onDismiss={mockDismiss}
                />
              </HabitsProvider>
            </UserSettingsProvider>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getByText("Create Your First Habit")).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Read 20 min, Drink water/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Maybe later/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Start 7-Day Free Pro Sandbox/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Maybe later/i }));
    expect(mockDismiss).toHaveBeenCalledTimes(1);
  });

  it("Flow 4 (Pro Experience): shows greeting audit summary and Ask CTA with no locked banners", () => {
    localStorage.setItem("pps_dev_preview_tier", "pro");

    render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <SubscriptionProvider>
              <ProAiPerformanceAgentBox
                habits={[
                  {
                    id: "p1",
                    name: "Deep Coding Block",
                    completedDates: [new Date().toISOString().split("T")[0]],
                  },
                ]}
                todayFocusMinutes={45}
                targetFocusMinutes={60}
                completionRate={100}
                maxStreak={7}
              />
            </SubscriptionProvider>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/here's your audit/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Ask$/i })).toBeInTheDocument();
    expect(screen.queryByText(/Locked/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^Ask$/i }));
    expect(screen.getByPlaceholderText(/Ask your Pro AI Coach/i)).toBeInTheDocument();
  });

  it("Flow 5 (Day 4 Landing Demo Walkthrough): renders embedded 60s walkthrough player with chapters", () => {
    render(
      <MemoryRouter>
        <HeroDemoWalkthrough />
      </MemoryRouter>
    );

    expect(screen.getByText(/PPS 60s Beta Walkthrough/i)).toBeInTheDocument();
    expect(screen.getByText(/1\. Zero-Clutter Landing/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Pro AI/i }));
    expect(screen.getByText(/6\. Pro AI Sandbox Audit/i)).toBeInTheDocument();
  });

  it("Flow 6 (V1 Surface Gating): hides Study Squad tab in Command Hub when video rooms flag is disabled", () => {
    expect(FEATURE_FLAGS.ENABLE_VIDEO_ROOMS).toBe(false);
    expect(FEATURE_FLAGS.ENABLE_WHITEBOARD).toBe(false);
    expect(FEATURE_FLAGS.ENABLE_TEACHER_MARKETPLACE).toBe(false);

    render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <UserSettingsProvider userId={undefined} isGuest={true}>
              <HabitsProvider userEmail={null} userId={undefined} isGuest={true}>
                <DashboardCommandHub
                  completionRate={60}
                  maxStreak={2}
                  freezeCredits={2}
                  weeklyPoints={90}
                  habits={[]}
                  todayStr="2026-11-26"
                  addHabit={vi.fn()}
                />
              </HabitsProvider>
            </UserSettingsProvider>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole("button", { name: /Consistency & Stats/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Scratchpad & Notes/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Study Squad & Social/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Launch Squad Studio/i })).toBeNull();
  });

  it("Flow 7 (Empty State): CalendarSection shows guided EmptyState when 0 habits", async () => {
    const onNavigate = vi.fn();
    localStorage.setItem("pps_guest", "true");
    localStorage.setItem("pps_guest_created_at", new Date().toISOString());
    localStorage.setItem("habits_guest", "[]");

    render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <UserSettingsProvider userId={undefined} isGuest={true}>
              <HabitsProvider userEmail={null} userId={undefined} isGuest={true}>
                <FocusTimerProvider userId={undefined} isGuest={true} userEmail={null}>
                  <CalendarSection onNavigate={onNavigate} />
                </FocusTimerProvider>
              </HabitsProvider>
            </UserSettingsProvider>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Your performance calendar is empty/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Create Your First Habit/i }));
    expect(onNavigate).toHaveBeenCalledWith("dashboard");
  });

  it("Flow 8 (Real Demo Quick-Start): loginAsGuest after clearing habits_guest mounts HabitsProvider and seeds 3 sample habits", async () => {
    localStorage.setItem("habits_guest", "[]");

    function GuestHabitsView() {
      const { user, isLoggedIn } = useAuth();
      const { habits } = useHabits();
      return (
        <div>
          <span data-testid="guest-mode">
            {isLoggedIn && user?.isGuest ? localStorage.getItem("pps_guest_name") || "Guest" : "none"}
          </span>
          {habits.map((h) => (
            <span key={h.id}>{h.name}</span>
          ))}
        </div>
      );
    }

    function LoginToDashboardSim() {
      const { loginAsGuest, user, isLoggedIn } = useAuth();
      if (!isLoggedIn || !user) {
        return (
          <div>
            <span data-testid="guest-mode">none</span>
            <button
              onClick={() => {
                localStorage.removeItem("habits_guest");
                loginAsGuest("Sarah");
              }}
            >
              Quick Demo Sarah
            </button>
          </div>
        );
      }

      return (
        <UserSettingsProvider userId={user.id} isGuest={Boolean(user.isGuest)}>
          <HabitsProvider
            userEmail={user.email ?? null}
            userId={user.id}
            isGuest={Boolean(user.isGuest)}
          >
            <GuestHabitsView />
          </HabitsProvider>
        </UserSettingsProvider>
      );
    }

    render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <LoginToDashboardSim />
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getByTestId("guest-mode")).toHaveTextContent("none");
    expect(screen.queryByText("Drink water")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Quick Demo Sarah/i }));

    await waitFor(() => {
      expect(screen.getByTestId("guest-mode")).toHaveTextContent("Sarah");
      expect(screen.getByText("Drink water")).toBeInTheDocument();
      expect(screen.getByText("Read 20 min")).toBeInTheDocument();
      expect(screen.getByText("Focus sprint 25m")).toBeInTheDocument();
    });
  });
});
