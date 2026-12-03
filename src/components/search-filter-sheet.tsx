import { useEffect } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpDown,
  BadgeCheck,
  CalendarDays,
  Check,
  Clock,
  IndianRupee,
  Sparkles,
  Users,
} from "lucide-react";

export type SortKey = "date" | "distance" | "popularity";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "date", label: "Date" },
  { key: "distance", label: "Distance" },
  { key: "popularity", label: "Popularity" },
];

interface SearchFilterSheetProps {
  open: boolean;
  onClose: () => void;
  sort: SortKey;
  onSortChange: (sort: SortKey) => void;
  freeOnly: boolean;
  onToggleFreeOnly: () => void;
  spotsOnly: boolean;
  onToggleSpotsOnly: () => void;
  todayOnly: boolean;
  onToggleTodayOnly: () => void;
  weekendOnly: boolean;
  onToggleWeekendOnly: () => void;
  verifiedHostsOnly: boolean;
  onToggleVerifiedHostsOnly: () => void;
  activeFilterCount: number;
  onReset: () => void;
}

/** Sort & Filter modal bottom-sheet (centered on desktop) matching Flutter SearchFilterSheet. */
export function SearchFilterSheet({
  open,
  onClose,
  sort,
  onSortChange,
  freeOnly,
  onToggleFreeOnly,
  spotsOnly,
  onToggleSpotsOnly,
  todayOnly,
  onToggleTodayOnly,
  weekendOnly,
  onToggleWeekendOnly,
  verifiedHostsOnly,
  onToggleVerifiedHostsOnly,
  activeFilterCount,
  onReset,
}: SearchFilterSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const quickFilters = [
    { k: "free", label: "Free entry", icon: IndianRupee, on: freeOnly, toggle: onToggleFreeOnly },
    { k: "spots", label: "Has open spots", icon: Users, on: spotsOnly, toggle: onToggleSpotsOnly },
    { k: "today", label: "Today only", icon: Clock, on: todayOnly, toggle: onToggleTodayOnly },
    {
      k: "weekend",
      label: "This weekend",
      icon: CalendarDays,
      on: weekendOnly,
      toggle: onToggleWeekendOnly,
    },
    {
      k: "verified",
      label: "Verified hosts only",
      icon: BadgeCheck,
      on: verifiedHostsOnly,
      toggle: onToggleVerifiedHostsOnly,
    },
  ];

  return createPortal(
    <>
      <div className="fixed inset-0 z-[99998] bg-black/70 backdrop-blur-xs" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sort and Filter"
        onClick={(e) => e.stopPropagation()}
        className="fixed bottom-0 left-1/2 z-[99999] w-full max-w-md -translate-x-1/2 rounded-t-3xl border border-border bg-card p-5 pb-7 shadow-2xl sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:rounded-3xl"
      >
        <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-border sm:hidden" />

        <div className="flex items-center justify-between pb-4">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.15em] text-muted-foreground">
            Sort &amp; Filter
          </p>
          {(activeFilterCount > 0 || sort !== "date") && (
            <button
              type="button"
              onClick={onReset}
              className="text-[11px] font-bold uppercase tracking-wider text-primary hover:underline"
            >
              Reset
            </button>
          )}
        </div>

        <div>
          <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <ArrowUpDown className="h-3 w-3" /> Sort by
          </p>
          <div className="grid grid-cols-3 gap-2">
            {SORTS.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => onSortChange(s.key)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  sort === s.key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:border-primary/50"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Quick filters
          </p>
          <div className="flex flex-col gap-1.5">
            {quickFilters.map(({ k, label, icon: Icon, on, toggle }) => (
              <button
                key={k}
                type="button"
                onClick={toggle}
                className={`flex min-h-[42px] items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                  on
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border/80 bg-background text-foreground hover:border-primary/50"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </span>
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                    on ? "border-primary bg-primary text-primary-foreground" : "border-border"
                  }`}
                >
                  {on && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                </span>
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-95 active:scale-[0.99]"
        >
          <Sparkles className="h-4 w-4" /> Apply
        </button>
      </div>
    </>,
    document.body,
  );
}
