import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { CATEGORIES } from "@/lib/categories";
import { getProfile, updateProfile } from "@/lib/services";
import { requestPushPermission } from "@/lib/onesignal";
import { PageLoader } from "@/components/ui/loader";

export const Route = createFileRoute("/onboarding")({
  head: () => ({
    meta: [
      { title: "What are you into? · tribeX" },
      {
        name: "description",
        content: "Pick 3 or more interests to tailor your local squad recommendations.",
      },
    ],
  }),
  component: Onboarding,
});

function normalizeStoredInterests(raw: string[] | null | undefined): Set<string> {
  if (!raw || raw.length === 0) return new Set(["Cricket", "Badminton", "Board Games"]);
  const next = new Set<string>();
  for (const item of raw) {
    const lower = item.trim().toLowerCase().replace(/_/g, " ");
    const matched = CATEGORIES.find(
      (c) => c.key.toLowerCase() === lower || c.label.toLowerCase() === lower,
    );
    if (matched) next.add(matched.key);
  }
  return next.size > 0 ? next : new Set(["Cricket", "Badminton", "Board Games"]);
}

function Onboarding() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(["Cricket", "Badminton", "Board Games"]),
  );
  const [saving, setSaving] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth", replace: true });
  }, [loading, user, navigate]);

  useEffect(() => {
    if (!user) {
      setProfileLoading(false);
      return;
    }
    getProfile(user.id)
      .then((p) => {
        if (p?.has_completed_onboarding) {
          navigate({ to: "/", replace: true });
          return;
        }
        if (p?.interests?.length) {
          setSelected(normalizeStoredInterests(p.interests));
        }
        setProfileLoading(false);
      })
      .catch(() => {
        setProfileLoading(false);
      });
  }, [user, navigate]);

  if (loading || (user && profileLoading)) {
    return <PageLoader label="Loading onboarding" />;
  }

  function toggle(k: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  }

  const isValid = selected.size >= 3;

  async function handleSave() {
    if (!user) return;
    if (!isValid) {
      toast.error("Pick 3 or more interests to continue");
      return;
    }
    setSaving(true);
    try {
      const updated = await updateProfile(user.id, {
        interests: Array.from(selected),
        has_completed_onboarding: true,
      });
      qc.setQueryData(["profile", user.id], updated);
      qc.setQueryData(["onboarding-status", user.id], updated);
      qc.invalidateQueries({ queryKey: ["profile", user.id] });
      qc.invalidateQueries({ queryKey: ["onboarding-status", user.id] });
      toast.success("You're all set!");
      requestPushPermission()
        .then((res) => {
          if (res.status === "granted") {
            toast.success("Notifications enabled — you'll hear about new plans nearby.");
          } else if (res.status === "denied") {
            toast("Notifications blocked", { description: res.message, duration: 8000 });
          }
        })
        .catch(() => {});
      navigate({ to: "/", replace: true });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save preferences");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-in mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-5 px-5 pb-8 pt-8">
      <header className="flex flex-col gap-1.5">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-muted-foreground">
          Step 1 of 1
        </p>
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">What are you into?</h1>
        <p className="text-sm text-muted-foreground">
          Pick 3 or more interests to tailor your local squad recommendations.
        </p>

        <div className="pt-1.5">
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold transition ${
              isValid
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : "bg-primary/15 text-primary"
            }`}
          >
            {selected.size} selected (min 3)
          </span>
        </div>
      </header>

      <div className="flex flex-wrap gap-2.5">
        {CATEGORIES.map((c) => {
          const on = selected.has(c.key);
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => toggle(c.key)}
              aria-pressed={on}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition active:scale-[0.98] sm:text-sm ${
                on
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border/60 bg-card text-foreground hover:border-primary/50"
              }`}
            >
              <span className="text-base leading-none">{c.emoji}</span>
              <span>{c.label}</span>
              {on && <Check className="h-3.5 w-3.5 shrink-0" />}
            </button>
          );
        })}
      </div>

      <div className="sticky bottom-4 mt-auto pt-3">
        <button
          onClick={handleSave}
          disabled={saving || !isValid}
          className="flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-lg transition hover:scale-[1.01] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Saving…" : "Continue to tribeX"}
        </button>
      </div>
    </div>
  );
}
