import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ListSkeleton } from "../components/ui/loader";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowUp,
  Compass,
  LogIn,
  MapPin,
  MapPinOff,
  Monitor,
  Navigation,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import {
  listActivities,
  fetchNearbyActivities,
  requestToJoin,
  getUserActivities,
  listMyJoinRequests,
  listPendingRequestsForHost,
  setActivityUrgent,
  isUrgentActive,
  maskActivityForViewer,
  deleteActivity,
  getProfile,
  getBlockedIds,
  saveVerifiedProfileLocation,
  type ActivityWithHost,
  type Activity,
} from "@/lib/services";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORIES, CATEGORY_GROUPS } from "@/lib/categories";
import { notifyUrgentSpot } from "@/lib/urgent-push.functions";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "@/hooks/use-location";
import { haversineKm, DEFAULT_LAT, DEFAULT_LON } from "@/lib/geo";
import { friendlyError } from "@/lib/friendly-error";
import { PlaceSearch } from "@/components/place-search";
import { SafetyDisclaimerModal } from "@/components/safety-disclaimer-modal";
import { NotificationsBell } from "@/components/notifications-bell";
import { ActivityCard } from "@/components/activity-card";
import type { SortKey } from "@/components/search-filter-sheet";

const SearchFilterSheet = lazy(() =>
  import("@/components/search-filter-sheet").then((m) => ({ default: m.SearchFilterSheet })),
);
const ManageRequestsModal = lazy(() =>
  import("@/components/manage-requests-modal").then((m) => ({ default: m.ManageRequestsModal })),
);
const EditPlanModal = lazy(() =>
  import("@/components/edit-plan-modal").then((m) => ({ default: m.EditPlanModal })),
);
const ReportModal = lazy(() =>
  import("@/components/report-modal").then((m) => ({ default: m.ReportModal })),
);

export const Route = createFileRoute("/")({
  component: Explore,
});

type ModeFilter = "all" | "in_person" | "online";
type Scope = "discover" | "joined" | "hosting";

function Explore() {
  const [active, setActive] = useState("All");
  const [activeGroup, setActiveGroup] = useState<string>("All");
  const [modeFilter, setModeFilter] = useState<ModeFilter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("date");
  const [filterOpen, setFilterOpen] = useState(false);
  const [freeOnly, setFreeOnly] = useState(false);
  const [spotsOnly, setSpotsOnly] = useState(false);
  const [todayOnly, setTodayOnly] = useState(false);
  const [weekendOnly, setWeekendOnly] = useState(false);
  const [verifiedHostsOnly, setVerifiedHostsOnly] = useState(false);
  const [scope, setScope] = useState<Scope>("discover");
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [feedLimit, setFeedLimit] = useState(30);
  const [dismissedLocBanner, setDismissedLocBanner] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { location, place, setPlace, requestBrowserLocation, requesting } = useLocation();
  const [applyRadiusFilter, setApplyRadiusFilter] = useState(true);
  const [pendingJoinId, setPendingJoinId] = useState<string | null>(null);
  const [manageActivityId, setManageActivityId] = useState<string | null>(null);
  const [urgentBusyId, setUrgentBusyId] = useState<string | null>(null);
  const [editingPlan, setEditingPlan] = useState<Activity | null>(null);
  const [deletingPlan, setDeletingPlan] = useState<Activity | null>(null);
  const [reportingPlan, setReportingPlan] = useState<Activity | null>(null);
  const [avatarBroken, setAvatarBroken] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 420);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const { data: viewerProfile } = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: () => getProfile(user!.id),
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });

  const viewerCoords = useMemo(() => {
    const lat = place?.lat ?? viewerProfile?.latitude;
    const lon = place?.lon ?? viewerProfile?.longitude;
    return lat != null && lon != null ? { lat, lon } : null;
  }, [place, viewerProfile]);

  const {
    data: activities = [],
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ["activities", viewerCoords?.lat, viewerCoords?.lon, feedLimit],
    queryFn: () =>
      viewerCoords
        ? fetchNearbyActivities(viewerCoords.lat, viewerCoords.lon, 15.0, feedLimit, 0)
        : listActivities(),
    staleTime: 2 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  const { data: mineJoined, error: mineError } = useQuery({
    queryKey: ["user-activities", user?.id],
    queryFn: () => getUserActivities(user!.id),
    enabled: !!user,
    staleTime: 2 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
  useEffect(() => {
    if (mineError) console.error("[explore] user-activities failed", mineError);
  }, [mineError]);
  const mineIds = useMemo(() => new Set((mineJoined?.hosted ?? []).map((a) => a.id)), [mineJoined]);
  const joinedIds = useMemo(
    () => new Set((mineJoined?.joined ?? []).map((a) => a.id)),
    [mineJoined],
  );

  const { data: myRequests = [] } = useQuery({
    queryKey: ["my-join-requests", user?.id],
    queryFn: () => listMyJoinRequests(user!.id),
    enabled: !!user,
    staleTime: 2 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
  const viewerIsFemale = (() => {
    const g = (viewerProfile?.gender ?? "").toLowerCase().trim();
    return ["female", "woman", "f", "w"].includes(g);
  })();
  const viewerIsVerified = !!viewerProfile?.is_verified;
  const hasProfileGpsLocation =
    !user ||
    (!!viewerProfile?.city && viewerProfile.latitude != null && viewerProfile.longitude != null);
  const requestedIds = useMemo(
    () => new Set(myRequests.filter((r) => r.status === "pending").map((r) => r.activity_id)),
    [myRequests],
  );
  const acceptedRequestIds = useMemo(
    () => new Set(myRequests.filter((r) => r.status === "accepted").map((r) => r.activity_id)),
    [myRequests],
  );

  const exploreHostedIds = (mineJoined?.hosted ?? []).map((a) => a.id);
  const { data: hostPending = [] } = useQuery({
    queryKey: ["pending-requests-host", user?.id, exploreHostedIds.join(",")],
    queryFn: () => listPendingRequestsForHost(user!.id, exploreHostedIds),
    enabled: !!user && !!mineJoined && exploreHostedIds.length > 0,
    staleTime: 2 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
  const pendingByActivity = useMemo(() => {
    const m = new Map<string, number>();
    hostPending.forEach((r) => m.set(r.activity_id, (m.get(r.activity_id) ?? 0) + 1));
    return m;
  }, [hostPending]);

  const { data: blockedIds = new Set<string>() } = useQuery({
    queryKey: ["blocked-ids", user?.id],
    queryFn: () => getBlockedIds(user!.id),
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    const actChannel = supabase
      .channel("public:activities")
      .on("postgres_changes", { event: "*", schema: "public", table: "activities" }, () => {
        qc.invalidateQueries({ queryKey: ["activities"] });
        if (user?.id) {
          qc.invalidateQueries({ queryKey: ["user-activities", user.id] });
        }
      })
      .subscribe();

    let blockChannel: ReturnType<typeof supabase.channel> | null = null;
    if (user?.id) {
      blockChannel = supabase
        .channel(`blocks:${user.id}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "blocks" }, () => {
          qc.invalidateQueries({ queryKey: ["blocked-ids", user.id] });
          qc.invalidateQueries({ queryKey: ["activities"] });
          qc.invalidateQueries({ queryKey: ["my-join-requests", user.id] });
        })
        .subscribe();
    }

    return () => {
      supabase.removeChannel(actChannel);
      if (blockChannel) supabase.removeChannel(blockChannel);
    };
  }, [qc, user?.id]);

  const join = useMutation({
    mutationFn: (id: string) => requestToJoin(id),
    onSuccess: () => {
      toast.success("Request sent to host");
      qc.invalidateQueries({ queryKey: ["activities"] });
      qc.invalidateQueries({ queryKey: ["my-join-requests", user?.id] });
      qc.invalidateQueries({ queryKey: ["user-activities", user?.id] });
    },
    onError: (e: Error) => toast.error(friendlyError(e)),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteActivity(id),
    onSuccess: async () => {
      toast.success("Plan deleted");
      setDeletingPlan(null);
      await Promise.all([
        qc.refetchQueries({ queryKey: ["activities"] }),
        qc.refetchQueries({ queryKey: ["user-activities", user?.id] }),
        qc.invalidateQueries({ queryKey: ["user-stats", user?.id] }),
        qc.invalidateQueries({ queryKey: ["profile", user?.id] }),
      ]);
    },
    onError: (e: unknown) => {
      console.error("[delete-plan] failed", e);
      toast.error(friendlyError(e, "Couldn't delete plan. Please try again."));
    },
  });

  useEffect(() => {
    setAvatarBroken(false);
  }, [viewerProfile?.avatar_url]);

  useEffect(() => {
    if (!lightbox && !deletingPlan) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (lightbox) setLightbox(null);
      else if (deletingPlan && !deleteMut.isPending) setDeletingPlan(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, deletingPlan, deleteMut.isPending]);

  async function handleToggleUrgent(a: ActivityWithHost) {
    const activeUrgent = isUrgentActive(a);
    setUrgentBusyId(a.id);
    try {
      await setActivityUrgent(a.id, !activeUrgent, 30);
      if (!activeUrgent) {
        toast.success("⚡ Urgent alert sent to nearby players");
        try {
          const res = await notifyUrgentSpot({ data: { activityId: a.id } });
          if (res?.success && (res.sent ?? 0) > 0) {
            toast.success(`Notified ${res.sent} nearby ${res.sent === 1 ? "player" : "players"}`);
          }
        } catch (err) {
          console.error("[urgent] push dispatch failed", err);
        }
      } else {
        toast.success("Urgent mode cleared");
      }
      qc.invalidateQueries({ queryKey: ["activities"] });
    } catch (e) {
      toast.error(friendlyError(e as Error));
    } finally {
      setUrgentBusyId(null);
    }
  }

  // Deep-link handler: /?activity=<id>&join=1
  useEffect(() => {
    if (typeof window === "undefined" || !user) return;
    const params = new URLSearchParams(window.location.search);
    const aid = params.get("activity");
    const joinFlag = params.get("join");
    if (aid && joinFlag === "1") {
      setPendingJoinId(aid);
      const url = new URL(window.location.href);
      url.searchParams.delete("activity");
      url.searchParams.delete("join");
      window.history.replaceState({}, "", url.pathname + (url.search || ""));
    }
  }, [user]);

  const activeFilterCount =
    (freeOnly ? 1 : 0) +
    (spotsOnly ? 1 : 0) +
    (todayOnly ? 1 : 0) +
    (weekendOnly ? 1 : 0) +
    (verifiedHostsOnly ? 1 : 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const nowMs = Date.now();

    const viewerLat = place?.lat ?? viewerProfile?.latitude ?? DEFAULT_LAT;
    const viewerLon = place?.lon ?? viewerProfile?.longitude ?? DEFAULT_LON;

    const source: ActivityWithHost[] =
      scope === "hosting" && user
        ? ((mineJoined?.hosted ?? []) as ActivityWithHost[])
        : scope === "joined" && user
          ? ((mineJoined?.joined ?? []) as ActivityWithHost[])
          : activities;

    const sourceWithDistance = source.map((a) => {
      let distanceKm: number | null = null;
      const targetLat = !a.is_online
        ? a.latitude
        : (a.latitude ?? (a.host as unknown as { latitude?: number | null })?.latitude ?? null);
      const targetLon = !a.is_online
        ? a.longitude
        : (a.longitude ?? (a.host as unknown as { longitude?: number | null })?.longitude ?? null);
      if (targetLat != null && targetLon != null && viewerLat != null && viewerLon != null) {
        distanceKm = haversineKm(viewerLat, viewerLon, targetLat, targetLon);
      }
      return { ...a, distanceKm };
    });

    const base = sourceWithDistance.filter((a) => {
      if (user) {
        if (blockedIds.has(a.host_id)) return false;
        const hostedByMe = a.host_id === user.id || mineIds.has(a.id);
        if (scope === "hosting" && !hostedByMe) return false;
        if (scope === "joined" && !joinedIds.has(a.id)) return false;
      }
      if (active !== "All" && a.category !== active) return false;
      if (activeGroup !== "All") {
        const g = CATEGORIES.find((c) => c.key === a.category)?.group;
        if (g !== activeGroup) return false;
      }
      if (modeFilter === "in_person" && a.is_online) return false;
      if (modeFilter === "online" && !a.is_online) return false;
      if (freeOnly && (a.cost_per_head ?? 0) > 0) return false;
      if (spotsOnly && (a.slots_left ?? 0) <= 0) return false;
      if (todayOnly) {
        const d = new Date(a.date_time);
        const now = new Date();
        if (d.toDateString() !== now.toDateString()) return false;
      }
      if (weekendOnly) {
        const day = new Date(a.date_time).getDay();
        if (day !== 0 && day !== 6) return false;
      }
      if (verifiedHostsOnly && !a.host?.is_verified) return false;

      if (scope === "discover" && applyRadiusFilter) {
        if (!a.is_online) {
          if (a.distanceKm == null || a.distanceKm > 15.001) {
            return false;
          }
        } else if (a.distanceKm != null && a.distanceKm > 15.001) {
          return false;
        }
      }

      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        (a.topic_tags ?? []).some((t) => t.toLowerCase().includes(q))
      );
    });

    const sorted = [...base];
    if (sort === "date") {
      sorted.sort((a, b) => {
        const aUpcoming = new Date(a.date_time).getTime() >= nowMs;
        const bUpcoming = new Date(b.date_time).getTime() >= nowMs;
        if (aUpcoming && !bUpcoming) return -1;
        if (!aUpcoming && bUpcoming) return 1;
        return a.date_time < b.date_time ? -1 : 1;
      });
    } else if (sort === "popularity") {
      sorted.sort((a, b) => {
        const ra = a.total_slots > 0 ? a.slots_left / a.total_slots : 1;
        const rb = b.total_slots > 0 ? b.slots_left / b.total_slots : 1;
        return ra - rb;
      });
    } else if (sort === "distance") {
      sorted.sort((a, b) => {
        const da = a.distanceKm ?? 999999;
        const db = b.distanceKm ?? 999999;
        if (da !== db) return da - db;
        return a.date_time < b.date_time ? -1 : 1;
      });
    }

    return sorted.map((a) => maskActivityForViewer(a, user?.id ?? null, acceptedRequestIds));
  }, [
    activities,
    mineJoined,
    active,
    activeGroup,
    modeFilter,
    query,
    sort,
    place,
    viewerProfile,
    applyRadiusFilter,
    scope,
    mineIds,
    joinedIds,
    user,
    acceptedRequestIds,
    freeOnly,
    spotsOnly,
    todayOnly,
    weekendOnly,
    verifiedHostsOnly,
    blockedIds,
  ]);

  async function handleUseGPS() {
    try {
      await requestBrowserLocation();
      if (user) {
        await saveVerifiedProfileLocation(user.id).catch(() => {});
        await qc.invalidateQueries({ queryKey: ["profile", user.id] });
      }
      setDismissedLocBanner(false);
      toast.success("Location updated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't get your location");
    }
  }

  async function handleAddGpsLocation() {
    if (!user) {
      navigate({ to: "/auth" });
      return;
    }
    try {
      await saveVerifiedProfileLocation(user.id);
      await qc.invalidateQueries({ queryKey: ["profile", user.id] });
      toast.success("GPS location saved to your profile");
    } catch {
      toast.error("Add your GPS profile location in Settings → Edit Profile", {
        action: {
          label: "Settings",
          onClick: () => navigate({ to: "/profile/settings" }),
        },
      });
    }
  }

  function resetAllFilters() {
    setSort("date");
    setFreeOnly(false);
    setSpotsOnly(false);
    setTodayOnly(false);
    setWeekendOnly(false);
    setVerifiedHostsOnly(false);
  }

  const placeLabel = place?.short || viewerProfile?.city || location || "Bengaluru";

  return (
    <div className="page-in mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 pt-6 sm:px-6">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {user ? (
            <div className="flex items-center gap-2">
              <PlaceSearch
                value={placeLabel}
                onSelect={(p) => {
                  setPlace(p);
                  toast.success(`Showing plans near ${p.short}`);
                }}
              />
              <button
                type="button"
                onClick={handleUseGPS}
                disabled={requesting}
                className="text-muted-foreground/80 transition hover:text-primary disabled:opacity-50"
                aria-label="Use current location"
                title="Use current location"
              >
                <Navigation
                  className={`h-3.5 w-3.5 ${requesting ? "animate-pulse text-primary" : ""}`}
                />
              </button>
            </div>
          ) : (
            <p className="text-xs font-semibold text-muted-foreground">
              Discover local plans &amp; fun
            </p>
          )}
          <h1 className="mt-1 font-brand text-3xl font-black tracking-tight text-primary">
            tribe<span className="text-foreground">X</span>
          </h1>
        </div>

        {authLoading ? (
          <div className="h-11 w-11 shrink-0 animate-pulse rounded-full bg-card" />
        ) : user ? (
          <div className="flex shrink-0 items-center gap-2">
            <NotificationsBell
              userId={user.id}
              onOpenActivity={(id) => setManageActivityId(id)}
              onOpenChat={(id) => navigate({ to: "/chat/$activityId", params: { activityId: id } })}
            />
            <button
              type="button"
              onClick={() => navigate({ to: "/profile" })}
              className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-primary font-semibold text-primary-foreground transition hover:scale-105 active:scale-95"
              aria-label="View profile"
            >
              {viewerProfile?.avatar_url && !avatarBroken ? (
                <img
                  src={viewerProfile.avatar_url}
                  alt=""
                  decoding="async"
                  onError={() => setAvatarBroken(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center">
                  {(viewerProfile?.full_name ||
                    (user.user_metadata?.full_name as string | undefined) ||
                    user.email ||
                    "U")[0]?.toUpperCase()}
                </span>
              )}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => navigate({ to: "/auth" })}
            className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:scale-105 active:scale-95"
          >
            <LogIn className="h-3.5 w-3.5" /> Sign in
          </button>
        )}
      </header>

      {/* Search bar + Filter Sheet button */}
      <div className="flex items-center gap-2">
        <label className="flex h-12 flex-1 items-center gap-2 rounded-2xl border border-border/60 bg-card px-4 transition focus-within:border-primary">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search plans, sports, spots…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </label>

        <button
          type="button"
          onClick={() => setFilterOpen(true)}
          aria-label="Sort & filter"
          className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-border/60 bg-card transition hover:border-primary active:scale-95"
        >
          <SlidersHorizontal className="h-4 w-4" />
          {activeFilterCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-extrabold text-primary-foreground ring-2 ring-background">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Category Group Chips (title case matching Flutter) */}
      <div className="flex items-center justify-between">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => {
              setActiveGroup("All");
              setActive("All");
            }}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
              activeGroup === "All" && active === "All"
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border/60 bg-card text-muted-foreground hover:border-primary/60"
            }`}
          >
            All
          </button>
          {CATEGORY_GROUPS.map((g) => (
            <button
              type="button"
              key={g}
              onClick={() => {
                setActiveGroup(g);
                setActive("All");
              }}
              className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                activeGroup === g
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border/60 bg-card text-muted-foreground hover:border-primary/60"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Subcategory Chips with Emojis */}
      {activeGroup !== "All" && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setActive("All")}
            className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium transition ${
              active === "All"
                ? "border-primary bg-primary/10 text-primary"
                : "border-border/60 bg-card text-muted-foreground"
            }`}
          >
            All in group
          </button>
          {CATEGORIES.filter((c) => c.group === activeGroup).map((c) => {
            const on = active === c.key;
            return (
              <button
                type="button"
                key={c.key}
                onClick={() => setActive(c.key)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                  on
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border/60 bg-card text-muted-foreground hover:border-primary/50"
                }`}
              >
                <span className="leading-none">{c.emoji}</span>
                <span>{c.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Mode Filter & Scope Switchers */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
        <div className="flex rounded-full border border-border/60 bg-card p-1 text-xs">
          {(
            [
              { k: "all", label: "All", icon: null },
              { k: "in_person", label: "In-Person", icon: <MapPin className="h-3 w-3" /> },
              { k: "online", label: "Virtual", icon: <Monitor className="h-3 w-3" /> },
            ] as { k: ModeFilter; label: string; icon: React.ReactNode }[]
          ).map((m) => (
            <button
              type="button"
              key={m.k}
              onClick={() => setModeFilter(m.k)}
              className={`flex flex-1 items-center justify-center gap-1 rounded-full px-3 py-1.5 font-semibold transition ${
                modeFilter === m.k ? "bg-foreground text-background" : "text-muted-foreground"
              }`}
            >
              {m.icon}
              {m.label}
            </button>
          ))}
        </div>

        {user && (
          <div className="flex rounded-full border border-border/60 bg-card p-1 text-xs">
            {(
              [
                { k: "discover", label: "Discover" },
                { k: "joined", label: "Joined" },
                { k: "hosting", label: "Hosting" },
              ] as { k: Scope; label: string }[]
            ).map((s) => (
              <button
                type="button"
                key={s.k}
                onClick={() => setScope(s.k)}
                className={`flex-1 rounded-full px-3 py-1.5 font-medium transition ${
                  scope === s.k ? "bg-foreground text-background" : "text-muted-foreground"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Location Unavailable Banner (when discovering without verified coordinates) */}
      {applyRadiusFilter && scope === "discover" && !viewerCoords && !dismissedLocBanner && (
        <div className="flex items-center gap-3 rounded-2xl border border-border/80 bg-card p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
            <MapPinOff className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-foreground">Location unavailable</p>
            <p className="text-[11px] text-muted-foreground">
              Enable GPS or select your city to filter plans within 15 km of you.
            </p>
          </div>
          <button
            type="button"
            onClick={handleUseGPS}
            disabled={requesting}
            className="shrink-0 rounded-xl bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {requesting ? "Locating…" : "Use GPS"}
          </button>
          <button
            type="button"
            onClick={() => setDismissedLocBanner(true)}
            aria-label="Dismiss location notice"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Section Title & Dismissible 15 km Radius Pill matching Flutter */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight">
            {!user || scope === "discover"
              ? applyRadiusFilter && viewerCoords
                ? "Plans within 15 km"
                : "Nearby plans"
              : scope === "joined"
                ? "Plans you've joined"
                : "Plans you're hosting"}
          </h2>
          {scope === "discover" && applyRadiusFilter && viewerCoords && (
            <p className="truncate text-xs text-muted-foreground">
              Showing activities around {placeLabel}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {scope === "discover" && viewerCoords && (
            <button
              type="button"
              onClick={() => setApplyRadiusFilter((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition ${
                applyRadiusFilter
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-primary"
              }`}
              aria-label={
                applyRadiusFilter ? "Dismiss 15 km radius filter" : "Enable 15 km radius filter"
              }
            >
              <Compass className="h-3 w-3" />
              <span>{applyRadiusFilter ? "15 km radius" : "15 km filter off"}</span>
              {applyRadiusFilter && <X className="h-3 w-3" />}
            </button>
          )}
          {filtered.length > 0 && (
            <span className="text-xs text-muted-foreground">
              {filtered.length} {filtered.length === 1 ? "plan" : "plans"}
            </span>
          )}
        </div>
      </div>

      {/* Feed List / Loading / Error / Empty States */}
      {isLoading ? (
        <ListSkeleton
          count={6}
          variant="card"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4"
        />
      ) : error ? (
        !user ? (
          <div className="flex flex-col items-start gap-3 rounded-2xl border border-border/60 bg-card p-5 text-sm">
            <p className="font-semibold">Sign in to see plans near you</p>
            <p className="text-xs text-muted-foreground">
              Join the tribe to discover activities, chat with hosts, and RSVP in seconds.
            </p>
            <button
              type="button"
              onClick={() => navigate({ to: "/auth" })}
              className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground transition hover:scale-105 active:scale-95"
            >
              Sign in to continue
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-2xl border border-border/60 bg-card p-5 text-sm">
            <p className="font-semibold">We couldn't load plans right now</p>
            <p className="text-xs text-muted-foreground">Check your connection and try again.</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground transition hover:scale-105 active:scale-95"
            >
              Retry
            </button>
          </div>
        )
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border bg-card/40 px-5 py-10 text-center">
          <p className="text-sm font-medium text-muted-foreground">
            {scope === "hosting"
              ? "You haven't hosted any plans yet."
              : scope === "joined"
                ? "You haven't joined any plans yet."
                : "No plans match your filters right now."}
          </p>
          <p className="text-[11px] text-muted-foreground/80">
            {scope === "discover" && applyRadiusFilter
              ? "Try expanding outside the 15 km radius or clearing filters."
              : "Tap Create below to post a plan."}
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {scope === "discover" && applyRadiusFilter && (
              <button
                type="button"
                onClick={() => setApplyRadiusFilter(false)}
                className="rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary/50"
              >
                Show all distances
              </button>
            )}
            {(activeFilterCount > 0 || active !== "All" || activeGroup !== "All" || query) && (
              <button
                type="button"
                onClick={() => {
                  resetAllFilters();
                  setActive("All");
                  setActiveGroup("All");
                  setModeFilter("all");
                  setQuery("");
                }}
                className="rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary/50"
              >
                Reset filters
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate({ to: "/create" })}
              className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground transition hover:opacity-95"
            >
              Create a Plan
            </button>
          </div>
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
            {filtered.map((a) => (
              <ActivityCard
                key={a.id}
                activity={a}
                onImage={(url) => setLightbox(url)}
                isHost={a.host_id === user?.id || mineIds.has(a.id)}
                hasRequested={requestedIds.has(a.id)}
                viewerIsFemale={viewerIsFemale}
                viewerIsVerified={viewerIsVerified}
                hasProfileGpsLocation={hasProfileGpsLocation}
                distanceKm={a.distanceKm}
                myStatus={
                  a.host_id === user?.id || mineIds.has(a.id)
                    ? "hosting"
                    : acceptedRequestIds.has(a.id) || joinedIds.has(a.id)
                      ? "confirmed"
                      : requestedIds.has(a.id)
                        ? "pending"
                        : null
                }
                pendingCount={pendingByActivity.get(a.id) ?? 0}
                onManage={() => setManageActivityId(a.id)}
                onEdit={() => {
                  const full = activities.find((x) => x.id === a.id);
                  if (full) setEditingPlan(full);
                }}
                onDelete={() => {
                  const full = activities.find((x) => x.id === a.id);
                  if (full) setDeletingPlan(full);
                }}
                onReport={() => {
                  const full = activities.find((x) => x.id === a.id);
                  if (full) setReportingPlan(full);
                }}
                onToggleUrgent={() => handleToggleUrgent(a)}
                urgentBusy={urgentBusyId === a.id}
                onAddGpsLocation={handleAddGpsLocation}
                onJoin={() => {
                  if (!user) {
                    navigate({ to: "/auth" });
                    return;
                  }
                  if (!a.is_online && !hasProfileGpsLocation) {
                    handleAddGpsLocation();
                    return;
                  }
                  setPendingJoinId(a.id);
                }}
                onMessage={() => {
                  if (!user) {
                    navigate({ to: "/auth" });
                    return;
                  }
                  navigate({ to: "/chat/$activityId", params: { activityId: a.id } });
                }}
                joining={join.isPending && join.variables === a.id}
              />
            ))}
          </ul>

          {scope === "discover" && viewerCoords && activities.length >= feedLimit && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={isFetching}
                onClick={() => setFeedLimit((n) => n + 30)}
                className="rounded-full border border-border bg-card px-5 py-2 text-xs font-semibold text-foreground transition hover:border-primary/60 disabled:opacity-50"
              >
                {isFetching ? "Loading more…" : "Load more plans"}
              </button>
            </div>
          )}
        </>
      )}

      {/* Scroll-to-Top Floating Button */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Scroll to top"
          className="fixed bottom-24 right-5 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-lg transition hover:border-primary/60 hover:text-primary active:scale-95"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}

      <Suspense fallback={null}>
        {filterOpen && (
          <SearchFilterSheet
            open
            onClose={() => setFilterOpen(false)}
            sort={sort}
            onSortChange={setSort}
            freeOnly={freeOnly}
            onToggleFreeOnly={() => setFreeOnly((v) => !v)}
            spotsOnly={spotsOnly}
            onToggleSpotsOnly={() => setSpotsOnly((v) => !v)}
            todayOnly={todayOnly}
            onToggleTodayOnly={() => setTodayOnly((v) => !v)}
            weekendOnly={weekendOnly}
            onToggleWeekendOnly={() => setWeekendOnly((v) => !v)}
            verifiedHostsOnly={verifiedHostsOnly}
            onToggleVerifiedHostsOnly={() => setVerifiedHostsOnly((v) => !v)}
            activeFilterCount={activeFilterCount}
            onReset={resetAllFilters}
          />
        )}

        {manageActivityId !== null && (
          <ManageRequestsModal
            activityId={manageActivityId}
            activityTitle={activities.find((a) => a.id === manageActivityId)?.title}
            open
            onClose={() => setManageActivityId(null)}
          />
        )}

        {!!editingPlan && (
          <EditPlanModal open activity={editingPlan} onClose={() => setEditingPlan(null)} />
        )}

        {reportingPlan && (
          <ReportModal
            open
            onClose={() => setReportingPlan(null)}
            targetType="activity"
            targetId={reportingPlan.id}
            targetTitle={reportingPlan.title}
          />
        )}
      </Suspense>

      <SafetyDisclaimerModal
        open={pendingJoinId !== null}
        onCancel={() => setPendingJoinId(null)}
        onAgree={() => {
          const id = pendingJoinId;
          setPendingJoinId(null);
          if (id) join.mutate(id);
        }}
      />
      {deletingPlan &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[99998] bg-black/80 backdrop-blur-md"
              onClick={() => !deleteMut.isPending && setDeletingPlan(null)}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              className="fixed left-1/2 top-1/2 z-[99999] max-h-[85vh] w-[92vw] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border bg-card p-6 shadow-2xl"
            >
              <h3 className="text-lg font-bold">Delete this plan?</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                &quot;{deletingPlan.title}&quot; will be removed for everyone. This can&apos;t be
                undone.
              </p>
              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingPlan(null)}
                  disabled={deleteMut.isPending}
                  className="rounded-full border border-border/60 px-4 py-2 text-xs font-semibold transition hover:bg-accent disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => deleteMut.mutate(deletingPlan.id)}
                  disabled={deleteMut.isPending}
                  className="flex items-center gap-1.5 rounded-full bg-destructive px-4 py-2 text-xs font-semibold text-destructive-foreground transition hover:scale-[1.02] active:scale-95 disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deleteMut.isPending ? "Deleting…" : "Delete"}
                </button>
              </div>
            </div>
          </>,
          document.body,
        )}
      {lightbox && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            aria-label="Close preview"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            onClick={() => setLightbox(null)}
          >
            <X className="h-5 w-5" />
          </button>
          <img src={lightbox} alt="" className="max-h-full max-w-full rounded-2xl object-contain" />
        </div>
      )}
    </div>
  );
}
