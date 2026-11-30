import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { OnboardingWizardState } from '@/types/onboarding';
import { useUserSettings } from '@/hooks/use-user-settings';
import { useHabits } from '@/hooks/use-habits';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/BrandLogo';
import { ThreeDBackground } from '@/components/ui/ThreeDBackground';
import { Sparkles, ArrowRight, Sliders } from 'lucide-react';

const SUGGESTED_FIRST_HABITS = [
  { name: 'Drink water', category: 'Health', tag: 'Hydration' },
  { name: 'Read 20 min', category: 'Learning', tag: 'Deep Reading' },
  { name: 'Focus sprint 25m', category: 'Productivity', tag: 'Deep Work' },
  { name: '10m Morning Walk', category: 'Fitness', tag: 'Energy' },
];

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { completeOnboarding } = useUserSettings();
  const { addHabit } = useHabits();

  const [firstHabitName, setFirstHabitName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Productivity');
  const [showFullWizard, setShowFullWizard] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const finishOnboardingToDashboard = async (createdFirstHabit = false) => {
    try {
      await completeOnboarding();
    } catch {}
    try {
      localStorage.setItem('pps_onboarding_completed', 'true');
      localStorage.setItem('pps_onboarded_guest', 'true');
      localStorage.setItem('pps_guest_onboarded', 'true');
      if (!localStorage.getItem('pps_user_entry_mode')) {
        localStorage.setItem('pps_user_entry_mode', 'free');
      }
      localStorage.removeItem('pps_tooltip_tour_done');
    } catch {}
    toast.success(
      createdFirstHabit
        ? 'First habit created! Check it off to earn +10 XP.'
        : 'Welcome to your dashboard!'
    );
    navigate('/dashboard', { replace: true });
  };

  const handleGuidedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstHabitName.trim() || submitting) return;
    setSubmitting(true);
    try {
      await addHabit(firstHabitName.trim(), selectedCategory, 'Daily', 'High');
      await finishOnboardingToDashboard(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickPickTemplate = async (name: string, category: string) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await addHabit(name, category, 'Daily', 'High');
      await finishOnboardingToDashboard(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleComplete = async (payload: OnboardingWizardState) => {
    try {
      localStorage.setItem('pps_active_track', payload.selectedPrimaryTrack);
      localStorage.setItem('pps_track5_enabled', String(payload.enableTrack5Challenge));
      localStorage.setItem('pps_daily_focus_hours', String(payload.dailyFocusHours));
      localStorage.setItem('pps_bottleneck_id', payload.selectedBottleneckId);
      localStorage.setItem('pps_social_choice', payload.socialChoice);
      if (payload.joinSquadCode) {
        localStorage.setItem('pps_squad_code', payload.joinSquadCode);
      }

      if (payload.customHabits && payload.customHabits.length > 0) {
        for (const habit of payload.customHabits) {
          try {
            await addHabit(
              habit.title,
              habit.category,
              'Daily',
              habit.isChallengeHabit ? 'High' : 'Medium',
              null,
              null,
              null,
              habit.isChallengeHabit ? 'amber' : 'indigo'
            );
          } catch {}
        }
      }

      await finishOnboardingToDashboard(true);
    } catch {
      navigate('/dashboard', { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground py-6 sm:py-8 px-4 sm:px-6 lg:px-8 flex flex-col justify-center relative overflow-x-hidden">
      <ThreeDBackground />

      <div className="max-w-3xl mx-auto w-full space-y-5 sm:space-y-6 relative z-10">
        <div className="text-center space-y-2 flex flex-col items-center">
          <BrandLogo size="lg" variant="square" />
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            {showFullWizard ? "Let's Build Your Routine" : 'Create Your First Habit'}
          </h1>
          {!showFullWizard && (
            <p className="text-xs sm:text-sm text-muted-foreground max-w-md">
              Start with one small daily habit. You can complete it immediately on the next screen.
            </p>
          )}
        </div>

        {showFullWizard ? (
          <div className="space-y-3">
            <OnboardingWizard onComplete={handleComplete} />
            <div className="text-center">
              <button
                type="button"
                onClick={() => setShowFullWizard(false)}
                className="text-xs text-muted-foreground hover:text-foreground underline cursor-pointer"
              >
                ← Back to Quick First-Habit Setup
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-card/90 backdrop-blur-xl border border-border rounded-3xl p-6 sm:p-8 shadow-2xl max-w-xl mx-auto space-y-6">
            <form onSubmit={handleGuidedSubmit} className="space-y-3">
              <label htmlFor="first-habit-input" className="block text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
                Name one daily habit
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="first-habit-input"
                  type="text"
                  value={firstHabitName}
                  onChange={(e) => setFirstHabitName(e.target.value)}
                  placeholder="e.g., Read 20 min, Drink water, Focus sprint 25m"
                  autoFocus
                  className="flex-1 bg-surface border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  disabled={!firstHabitName.trim() || submitting}
                  className="px-5 py-3 rounded-xl bg-primary text-primary-foreground text-xs font-black hover:bg-primary/90 disabled:opacity-50 transition-all cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
                >
                  <span>{submitting ? 'Creating...' : 'Create & Start'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>

            <div className="space-y-2.5 pt-2 border-t border-border/50">
              <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                <span>Suggested Templates (1-Tap Start)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SUGGESTED_FIRST_HABITS.map((tpl) => (
                  <button
                    key={tpl.name}
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setSelectedCategory(tpl.category);
                      handleQuickPickTemplate(tpl.name, tpl.category);
                    }}
                    className="p-3 rounded-2xl bg-surface/80 border border-border/80 hover:border-primary/50 hover:bg-primary/5 text-left transition-all cursor-pointer flex items-center justify-between group"
                  >
                    <div>
                      <div className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                        {tpl.name}
                      </div>
                      <div className="text-[10px] font-mono text-muted-foreground mt-0.5">
                        {tpl.category} · {tpl.tag}
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-primary">+ Use</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-border/50 flex flex-wrap items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => setShowFullWizard(true)}
                className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground font-medium cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Advanced routine builder</span>
              </button>
              <button
                type="button"
                onClick={() => finishOnboardingToDashboard(false)}
                className="text-muted-foreground hover:text-foreground font-mono underline cursor-pointer"
              >
                Skip to empty dashboard →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
