import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import { notifyMatchingUsersPush } from "@/lib/push.functions";
import {
  createActivity,
  getCurrentCoords,
  getProfile,
  uploadActivityImage,
  type ActivityWithHost,
  type MaskedActivity,
} from "@/lib/services";
import { getCuratedCovers } from "@/lib/curated-covers";
import { useAuth } from "@/hooks/use-auth";
import { PlaceSearch, type Place } from "@/components/place-search";
import { searchPlaces } from "@/lib/place-providers";
import { DEFAULT_LAT, DEFAULT_LON } from "@/lib/geo";
import {
  CATEGORIES,
  CATEGORY_GROUPS,
  CATEGORY_MAP,
  AMENITIES,
  type AmenityKey,
} from "@/lib/categories";
import { ActivityCard } from "@/components/activity-card";
import { ListSkeleton } from "@/components/ui/loader";

const CoverPickerModal = lazy(() =>
  import("@/components/cover-picker-modal").then((m) => ({ default: m.CoverPickerModal })),
);
import {
  AlignLeft,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Calendar as CalendarIcon,
  Check,
  Clock,
  Crosshair,
  DollarSign,
  Eye,
  Hash,
  ImageIcon,
  Link as LinkIcon,
  Lock,
  MapPin,
  MonitorSmartphone,
  Pencil,
  Shield,
  Type,
  Users,
  X,
} from "lucide-react";

export const Route = createFileRoute("/create")({
  head: () => ({
    meta: [
      { title: "Host a plan · tribeX" },
      { name: "description", content: "Post a plan and let your squad find you." },
    ],
  }),
  component: Create,
});

const planSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(4, { message: "Title must be at least 4 characters" })
      .max(80, { message: "Keep it under 80 characters" }),
    description: z
      .string()
      .trim()
      .min(10, { message: "Add a bit more detail (10+ chars)" })
      .max(500, { message: "Keep it under 500 characters" }),
    category: z.string().min(1, { message: "Pick a category" }),
    date: z.string().min(1, { message: "Pick a date" }),
    time: z.string().min(1, { message: "Pick a time" }),
    location: z.string().trim().max(120).optional().default(""),
    is_online: z.boolean(),
    meeting_link: z.string().trim().max(500).optional().default(""),
    slots: z
      .number({ message: "Slots is required" })
      .int({ message: "Whole numbers only" })
      .gt(0, { message: "Slots must be greater than 0" })
      .max(50, { message: "Max 50 slots" }),
    cost: z
      .number({ message: "Cost is required" })
      .min(0, { message: "Cost cannot be negative" })
      .max(100000, { message: "That looks too high" }),
    topic_tags: z.string().trim().max(120).optional().default(""),
  })
  .superRefine((val, ctx) => {
    if (val.is_online) {
      const url = val.meeting_link ?? "";
      if (!/^https?:\/\/\S+$/i.test(url)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["meeting_link"],
          message: "Add a valid meeting URL (Meet, Discord, Zoom…)",
        });
      }
    } else if ((val.location ?? "").trim().length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["location"],
        message: "Add a venue or area (at least 3 characters)",
      });
    }
  });

type PlanForm = {
  title: string;
  description: string;
  category: string;
  date: string;
  time: string;
  location: string;
  slots: string;
  cost: string;
  is_online: boolean;
  meeting_link: string;
  topic_tags: string;
};

type FieldErrors = Partial<Record<keyof PlanForm, string>>;

function getTodayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const empty: PlanForm = {
  title: "",
  description: "",
  category: "",
  date: "",
  time: "",
  location: "",
  slots: "8",
  cost: "0",
  is_online: false,
  meeting_link: "",
  topic_tags: "",
};

const STEP_TITLES = ["What & when", "Where & who", "Details & preview"];

function Create() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [currentStep, setCurrentStep] = useState<number>(0);
  const [form, setForm] = useState<PlanForm>(empty);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [coverModalOpen, setCoverModalOpen] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [customImageUrl, setCustomImageUrl] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pinnedPlace, setPinnedPlace] = useState<Place | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [womenOnly, setWomenOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [amenities, setAmenities] = useState<AmenityKey[]>([]);
  const [groupFilter, setGroupFilter] = useState<string>("Sports & Outdoor");

  const { data: viewerProfile } = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: () => getProfile(user!.id),
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });

  const mutation = useMutation({
    mutationFn: createActivity,
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ["activities"] });
      qc.invalidateQueries({ queryKey: ["user-activities", user?.id] });
      qc.invalidateQueries({ queryKey: ["user-stats", user?.id] });
      qc.invalidateQueries({ queryKey: ["chats", user?.id] });
      qc.invalidateQueries({ queryKey: ["profile", user?.id] });
      setForm(empty);
      setErrors({});
      setImageFile(null);
      setCustomImageUrl(null);
      setImagePreview(null);
      setPinnedPlace(null);
      setWomenOnly(false);
      setVerifiedOnly(false);
      setAmenities([]);
      setCurrentStep(0);
      toast.success("Plan published — your squad will find you.");
      if (created?.id) {
        notifyMatchingUsersPush({ data: { activityId: created.id } }).catch((e) =>
          console.warn("[push] dispatch failed", e),
        );
      }
      navigate({ to: "/" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const set = <K extends keyof PlanForm>(key: K, value: PlanForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  function toggleAmenity(key: AmenityKey) {
    setAmenities((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  const selectedCategoryDef = form.category ? CATEGORY_MAP[form.category] : null;
  const isIndoorCategory =
    selectedCategoryDef?.group === "Education & Skills" ||
    selectedCategoryDef?.group === "Tech & Creative";

  function clearImage() {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setCustomImageUrl(null);
    setImagePreview(null);
  }

  async function handlePinGpsLocation() {
    if (locatingGps) return;
    setLocatingGps(true);
    try {
      const coords = await getCurrentCoords();
      let title = "Current Location";
      let full = `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 3500);
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${coords.latitude}&lon=${coords.longitude}&accept-language=en`,
          { signal: ctrl.signal, headers: { Accept: "application/json" } },
        ).finally(() => clearTimeout(timer));
        if (res.ok) {
          const data = (await res.json()) as {
            display_name?: string;
            address?: Record<string, string>;
          };
          const a = data.address ?? {};
          const short = a.suburb || a.neighbourhood || a.village || a.hamlet || a.town || a.city;
          const city = a.city || a.town || a.village || a.county || a.state || "";
          if (short) title = city && short !== city ? `${short}, ${city}` : short;
          if (data.display_name) full = data.display_name;
        }
      } catch {
        // Keep coordinate label fallback
      }
      setPinnedPlace({
        display_name: full,
        short: title,
        lat: coords.latitude,
        lon: coords.longitude,
        city: title,
      });
      if (!form.location.trim()) set("location", title);
      toast.success("📍 Location pinned to your GPS position");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not determine GPS location");
    } finally {
      setLocatingGps(false);
    }
  }

  function validateStep1(): boolean {
    const errs: FieldErrors = {};
    if (form.title.trim().length < 4) errs.title = "Title must be at least 4 characters";
    if (form.description.trim().length < 10) errs.description = "Add a bit more detail (10+ chars)";
    if (!form.category) errs.category = "Please select a category";
    if (!form.date) errs.date = "Pick a date";
    if (!form.time) errs.time = "Pick a time";

    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      toast.error("Please fill in the required fields to continue");
      return false;
    }
    return true;
  }

  function validateStep2(): boolean {
    const errs: FieldErrors = {};
    const slotsNum = Number(form.slots);
    if (isNaN(slotsNum) || slotsNum < 1 || slotsNum > 50) {
      errs.slots = "Slots must be between 1 and 50";
    }
    const costNum = Number(form.cost);
    if (isNaN(costNum) || costNum < 0) {
      errs.cost = "Cost cannot be negative";
    }

    if (form.is_online) {
      const link = form.meeting_link.trim();
      if (!link) {
        errs.meeting_link = "Meeting link is required for virtual plans";
      } else if (!/^https?:\/\/\S+$/i.test(link)) {
        errs.meeting_link = "Enter a valid URL (https://...)";
      }
    } else if (form.location.trim().length < 3) {
      errs.location = "Add a venue or area (at least 3 characters)";
    }

    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      toast.error("Please fix the highlighted fields to continue");
      return false;
    }
    return true;
  }

  const onSubmit = async () => {
    if (!user) {
      navigate({ to: "/auth" });
      return;
    }
    if (!validateStep1()) {
      setCurrentStep(0);
      return;
    }
    if (!validateStep2()) {
      setCurrentStep(1);
      return;
    }

    const parsed = planSchema.safeParse({
      ...form,
      slots: Number(form.slots),
      cost: Number(form.cost),
    });
    if (!parsed.success) {
      const fieldErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof PlanForm;
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      toast.error("Please fix the highlighted fields");
      return;
    }

    const p = parsed.data;
    const cleanTags = p.topic_tags
      ? p.topic_tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 8)
      : [];

    let image_url: string | null = customImageUrl;
    if (imageFile) {
      setUploading(true);
      try {
        image_url = await uploadActivityImage(user.id, imageFile);
      } catch (err) {
        setUploading(false);
        toast.error(err instanceof Error ? err.message : "Couldn't upload photo");
        return;
      }
      setUploading(false);
    }
    const safeTime = p.time.length === 5 ? `${p.time}:00` : p.time;

    let finalLat: number | null = null;
    let finalLon: number | null = null;

    if (!p.is_online) {
      if (pinnedPlace?.lat != null && pinnedPlace?.lon != null) {
        finalLat = pinnedPlace.lat;
        finalLon = pinnedPlace.lon;
      } else if (p.location.trim()) {
        try {
          const geocoded = await searchPlaces(p.location.trim());
          if (geocoded.length > 0) {
            finalLat = geocoded[0].lat;
            finalLon = geocoded[0].lon;
          }
        } catch {
          // fall through
        }
      }
      if (finalLat == null || finalLon == null) {
        finalLat = viewerProfile?.latitude ?? DEFAULT_LAT;
        finalLon = viewerProfile?.longitude ?? DEFAULT_LON;
      }
    }

    const fallbackCover = getCuratedCovers(p.category)[0] ?? null;

    mutation.mutate({
      title: p.title,
      description: p.description,
      category: p.category,
      date_time: new Date(`${p.date}T${safeTime}`).toISOString(),
      location: p.is_online ? p.location.trim() || "Online" : p.location,
      total_slots: p.slots,
      cost_per_head: p.cost,
      image_url: image_url ?? fallbackCover,
      latitude: p.is_online ? null : finalLat,
      longitude: p.is_online ? null : finalLon,
      women_only: womenOnly,
      verified_only: verifiedOnly,
      is_online: p.is_online,
      meeting_link: p.is_online ? p.meeting_link.trim() : null,
      amenities: p.is_online ? [] : amenities,
      topic_tags: cleanTags,
    });
  };

  const previewActivity = useMemo<MaskedActivity<ActivityWithHost> | null>(() => {
    if (currentStep !== 2) return null;
    const safeTime = form.time
      ? form.time.length === 5
        ? `${form.time}:00`
        : form.time
      : "18:00:00";
    const safeDate = form.date || getTodayIso();
    const cleanTags = form.topic_tags
      ? form.topic_tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 8)
      : [];
    const totalSlots = Math.max(1, Number(form.slots) || 8);
    return {
      id: "preview_draft",
      host_id: user?.id ?? "preview_host",
      title: form.title.trim() || "Your Plan Title",
      description: form.description.trim() || "Plan description preview…",
      category: form.category || "Cricket",
      date_time: new Date(`${safeDate}T${safeTime}`).toISOString(),
      location: form.is_online
        ? form.location.trim() || "Online"
        : pinnedPlace?.short || form.location.trim() || "Venue",
      latitude: pinnedPlace?.lat ?? null,
      longitude: pinnedPlace?.lon ?? null,
      total_slots: totalSlots,
      slots_left: totalSlots,
      cost_per_head: Math.max(0, Number(form.cost) || 0),
      image_url: imagePreview ?? customImageUrl,
      women_only: womenOnly,
      verified_only: verifiedOnly,
      is_urgent: false,
      urgent_until: null,
      is_online: form.is_online,
      meeting_link: form.is_online ? form.meeting_link : null,
      amenities: form.is_online ? [] : amenities,
      topic_tags: cleanTags,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      deleted_at: null,
      host: {
        id: user?.id ?? "preview_host",
        full_name: viewerProfile?.full_name ?? "You",
        username: viewerProfile?.username ?? null,
        avatar_url: viewerProfile?.avatar_url ?? null,
        rating: viewerProfile?.rating ?? 5,
        is_verified: Boolean(viewerProfile?.is_verified),
        reliability_score: viewerProfile?.reliability_score ?? 100,
      },
      is_masked: false,
      distanceKm: null,
    };
  }, [
    currentStep,
    form,
    pinnedPlace,
    imagePreview,
    customImageUrl,
    womenOnly,
    verifiedOnly,
    amenities,
    user?.id,
    viewerProfile,
  ]);

  if (loading) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pt-6 sm:px-6">
        <ListSkeleton count={3} variant="card" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-in mx-auto flex w-full max-w-md flex-col items-start gap-4 px-5 pt-10">
        <h1 className="text-2xl font-bold tracking-tight">Sign in to host a plan</h1>
        <p className="text-sm text-muted-foreground">
          Create a free account so your squad can find and join your plans.
        </p>
        <button
          type="button"
          onClick={() => navigate({ to: "/auth" })}
          className="rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
        >
          Continue
        </button>
      </div>
    );
  }

  const activeCoverPreview = imagePreview ?? customImageUrl;

  return (
    <div className="page-in mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pb-40 pt-6 sm:px-6">
      {/* Step Header matching Flutter CreatePlanScreen */}
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Host a plan</h1>
        <p className="mt-1 text-xs font-medium text-muted-foreground">
          Step {currentStep + 1} of 3 · {STEP_TITLES[currentStep]}
        </p>
        <div className="mt-3 flex items-center gap-1.5">
          {STEP_TITLES.map((stepTitle, idx) => {
            const isCompleted = idx < currentStep;
            const isCurrent = idx === currentStep;
            return (
              <button
                key={stepTitle}
                type="button"
                disabled={!isCompleted}
                onClick={() => isCompleted && setCurrentStep(idx)}
                aria-label={`Step ${idx + 1}: ${stepTitle}`}
                className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                  isCurrent
                    ? "bg-primary"
                    : isCompleted
                      ? "cursor-pointer bg-primary/50"
                      : "bg-muted"
                }`}
              />
            );
          })}
        </div>
      </header>

      {/* STEP 0: What & when (Format, Title, Description, Category, Date/Time) */}
      {currentStep === 0 && (
        <div className="flex flex-col gap-4 animate-in fade-in duration-200">
          <div>
            <Label icon={<MonitorSmartphone className="h-3.5 w-3.5" />}>Format</Label>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {[
                { on: false, emoji: "📍", label: "In-Person Venue" },
                { on: true, emoji: "💻", label: "Online / Virtual" },
              ].map((opt) => {
                const active = form.is_online === opt.on;
                return (
                  <button
                    type="button"
                    key={opt.label}
                    onClick={() => set("is_online", opt.on)}
                    className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-semibold transition ${
                      active
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border/60 bg-card text-muted-foreground hover:border-primary/40"
                    }`}
                  >
                    <span className="text-base leading-none">{opt.emoji}</span>
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <Field
            label="Title"
            icon={<Type className="h-3.5 w-3.5" />}
            error={errors.title}
            hint={`${form.title.length}/80`}
          >
            <input
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              maxLength={80}
              placeholder="Box cricket at Turf Arena"
              className="w-full bg-transparent text-sm font-medium outline-none placeholder:text-muted-foreground"
            />
          </Field>

          <Field
            label="Description"
            icon={<AlignLeft className="h-3.5 w-3.5" />}
            error={errors.description}
            hint={`${form.description.length}/500`}
          >
            <textarea
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Chill 6-a-side, all levels welcome. Bring water."
              className="w-full resize-none bg-transparent text-xs outline-none placeholder:text-muted-foreground"
            />
          </Field>

          <div>
            <Label>Category</Label>
            <div className="-mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 sm:-mx-6 sm:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {CATEGORY_GROUPS.map((g) => (
                <button
                  type="button"
                  key={g}
                  onClick={() => setGroupFilter(g)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                    groupFilter === g
                      ? "border-primary/60 bg-primary/10 text-primary"
                      : "border-border/60 bg-card text-muted-foreground"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {CATEGORIES.filter((c) => c.group === groupFilter).map((c) => {
                const active = form.category === c.key;
                return (
                  <button
                    type="button"
                    key={c.key}
                    onClick={() => {
                      set("category", c.key);
                      if (c.defaultMode === "online" && !form.is_online) set("is_online", true);
                      if (c.defaultMode === "in_person" && form.is_online) set("is_online", false);
                    }}
                    className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition ${
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border/60 bg-card text-foreground hover:border-primary/50"
                    }`}
                  >
                    <span className="text-sm leading-none">{c.emoji}</span>
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
            {errors.category && (
              <p className="mt-1.5 text-[11px] font-medium text-destructive">{errors.category}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Date" icon={<CalendarIcon className="h-3.5 w-3.5" />} error={errors.date}>
              <input
                type="date"
                min={getTodayIso()}
                value={form.date}
                onChange={(e) => set("date", e.target.value)}
                className="w-full bg-transparent text-xs outline-none [color-scheme:light] dark:[color-scheme:dark]"
              />
            </Field>
            <Field label="Time" icon={<Clock className="h-3.5 w-3.5" />} error={errors.time}>
              <input
                type="time"
                value={form.time}
                onChange={(e) => set("time", e.target.value)}
                className="w-full bg-transparent text-xs outline-none [color-scheme:light] dark:[color-scheme:dark]"
              />
            </Field>
          </div>
        </div>
      )}

      {/* STEP 1: Where & who (Venue/Meeting, Slots/Cost, Safety Controls) */}
      {currentStep === 1 && (
        <div className="flex flex-col gap-4 animate-in fade-in duration-200">
          {form.is_online ? (
            <>
              <Field
                label="Meeting Link"
                icon={<LinkIcon className="h-3.5 w-3.5" />}
                error={errors.meeting_link}
                hint="Meet, Discord, Zoom…"
              >
                <input
                  type="url"
                  value={form.meeting_link}
                  onChange={(e) => set("meeting_link", e.target.value)}
                  maxLength={500}
                  placeholder="https://meet.google.com/xyz-abcd-efg"
                  className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
                />
              </Field>
              <Field
                label="Platform (Optional)"
                icon={<MonitorSmartphone className="h-3.5 w-3.5" />}
                hint="e.g. Google Meet"
              >
                <input
                  value={form.location}
                  onChange={(e) => set("location", e.target.value)}
                  maxLength={120}
                  placeholder="e.g. Google Meet or Discord Server"
                  className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
                />
              </Field>
              <p className="-mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Lock className="h-3 w-3 shrink-0 text-primary" />
                <span>Link stays private — only accepted squad members can see it.</span>
              </p>
            </>
          ) : (
            <>
              <Field
                label="Venue / Location"
                icon={<MapPin className="h-3.5 w-3.5" />}
                error={errors.location}
              >
                <div className="flex items-center gap-2">
                  <input
                    value={form.location}
                    onChange={(e) => set("location", e.target.value)}
                    maxLength={120}
                    placeholder={
                      isIndoorCategory
                        ? "Third Wave Coffee, Indiranagar"
                        : "Turf Arena, Indiranagar"
                    }
                    className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
                  />
                  <button
                    type="button"
                    onClick={handlePinGpsLocation}
                    disabled={locatingGps}
                    title="Use current GPS location"
                    aria-label="Use current GPS location"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-accent hover:text-primary disabled:opacity-50"
                  >
                    <Crosshair
                      className={`h-4 w-4 ${locatingGps ? "animate-pulse text-primary" : ""}`}
                    />
                  </button>
                </div>
              </Field>

              <div className="-mt-1 rounded-2xl border border-border/60 bg-card p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Pin the venue (for GPS check-in)
                  </p>
                  {pinnedPlace && (
                    <button
                      type="button"
                      onClick={() => setPinnedPlace(null)}
                      aria-label="Clear pinned place"
                      className="rounded-full p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
                    {pinnedPlace
                      ? `📍 ${pinnedPlace.short} · ${pinnedPlace.lat.toFixed(4)}, ${pinnedPlace.lon.toFixed(4)}`
                      : "Needed so attendees can check in on arrival."}
                  </p>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handlePinGpsLocation}
                      disabled={locatingGps}
                      className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold text-foreground transition hover:border-primary/60 disabled:opacity-50"
                    >
                      <Crosshair className="h-3 w-3" /> {locatingGps ? "…" : "GPS"}
                    </button>
                    <PlaceSearch
                      value={pinnedPlace?.short || "Search Place"}
                      onSelect={(p) => {
                        setPinnedPlace(p);
                        if (!form.location.trim()) set("location", p.short);
                      }}
                      variant="chip"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Slots & Cost side-by-side matching Flutter */}
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Total Slots"
              icon={<Users className="h-3.5 w-3.5" />}
              error={errors.slots}
              hint="Max 50"
            >
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={50}
                value={form.slots}
                onChange={(e) => set("slots", e.target.value)}
                className="w-full bg-transparent text-sm font-bold outline-none"
              />
            </Field>
            <Field
              label="Cost / Head"
              icon={<DollarSign className="h-3.5 w-3.5" />}
              error={errors.cost}
              hint="0 = free"
            >
              <div className="flex items-center gap-1">
                <span className="text-sm font-bold text-muted-foreground">₹</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={form.cost}
                  onChange={(e) => set("cost", e.target.value)}
                  className="w-full bg-transparent text-sm font-bold outline-none"
                />
              </div>
            </Field>
          </div>

          {/* Safety Controls */}
          <div className="rounded-2xl border border-border/60 bg-card p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary">
              <Shield className="h-3.5 w-3.5" /> Safety Controls
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Restricted plans are hidden from non-matching users, and venue is masked until you
              approve joiners.
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <SafetyToggle
                icon={<span className="text-base leading-none">♀︎</span>}
                label="Women-only plan"
                hint="Visible and joinable only by female users."
                checked={womenOnly}
                onChange={setWomenOnly}
              />
              <SafetyToggle
                icon={<BadgeCheck className="h-3.5 w-3.5" />}
                label="Verified users only"
                hint="Requires a verified profile."
                checked={verifiedOnly}
                onChange={setVerifiedOnly}
              />
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Details & preview (Cover Photo w/ CoverPickerModal, Amenities, Tags, Full ActivityCard Preview) */}
      {currentStep === 2 && (
        <div className="flex flex-col gap-4 animate-in fade-in duration-200">
          <div>
            <Label icon={<ImageIcon className="h-3.5 w-3.5" />}>Cover Photo (Optional)</Label>
            {activeCoverPreview ? (
              <div className="relative mt-2 overflow-hidden rounded-2xl border border-border/60 bg-muted">
                <img
                  src={activeCoverPreview}
                  alt="Cover preview"
                  className="h-44 w-full object-cover"
                />
                <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCoverModalOpen(true)}
                    className="flex items-center gap-1 rounded-full bg-black/75 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-black"
                  >
                    <Pencil className="h-3 w-3" /> Change
                  </button>
                  <button
                    type="button"
                    onClick={clearImage}
                    aria-label="Remove cover photo"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white transition hover:bg-black"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setCoverModalOpen(true)}
                className="mt-2 flex h-32 w-full items-center justify-center rounded-2xl border border-dashed border-border bg-card text-muted-foreground transition hover:border-primary/60 hover:text-primary active:scale-[0.99]"
              >
                <div className="flex flex-col items-center gap-1.5 text-xs">
                  <ImageIcon className="h-5 w-5" />
                  <span className="font-semibold">
                    Choose cover from camera, gallery, templates or URL
                  </span>
                </div>
              </button>
            )}
          </div>

          {!form.is_online && (
            <div>
              <Label icon={<Check className="h-3.5 w-3.5" />}>Venue Amenities</Label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {AMENITIES.map((a) => {
                  const active = amenities.includes(a.key);
                  const Icon = a.icon;
                  return (
                    <button
                      key={a.key}
                      type="button"
                      onClick={() => toggleAmenity(a.key)}
                      className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border/60 bg-card text-muted-foreground"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {a.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <Field
            label="Topic / Skill Tags"
            icon={<Hash className="h-3.5 w-3.5" />}
            hint="Comma separated"
          >
            <input
              value={form.topic_tags}
              onChange={(e) => set("topic_tags", e.target.value)}
              maxLength={120}
              placeholder="e.g. Beginners welcome, casual, turf"
              className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
            />
          </Field>

          <div className="pt-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-foreground">
              <Eye className="h-4 w-4 text-primary" /> Live Preview
            </div>
            <p className="mt-0.5 mb-3 text-[11px] text-muted-foreground">
              This is how members nearby will see your plan in the discovery feed.
            </p>
            {previewActivity && (
              <ul className="m-0 list-none p-0">
                <ActivityCard
                  activity={previewActivity}
                  isPreview
                  onJoin={() => {}}
                  onMessage={() => {}}
                  joining={false}
                  onImage={() => {}}
                  isHost
                  hasRequested={false}
                  viewerIsFemale
                  viewerIsVerified
                  hasProfileGpsLocation
                  myStatus="hosting"
                  pendingCount={0}
                  onManage={() => {}}
                  onToggleUrgent={() => {}}
                  urgentBusy={false}
                  onEdit={() => {}}
                  onDelete={() => {}}
                />
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Wizard Navigation Bar positioned cleanly above BottomNav */}
      <footer className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-border/60 bg-card/95 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          {currentStep > 0 ? (
            <button
              type="button"
              disabled={mutation.isPending || uploading}
              onClick={() => setCurrentStep((s) => s - 1)}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border/60 px-4 py-2 text-xs font-semibold transition hover:bg-accent active:scale-95 disabled:opacity-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
          ) : (
            <div />
          )}

          {currentStep < 2 ? (
            <button
              type="button"
              onClick={() => {
                if (currentStep === 0 && validateStep1()) {
                  setCurrentStep(1);
                } else if (currentStep === 1 && validateStep2()) {
                  setCurrentStep(2);
                }
              }}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-6 py-2 text-xs font-semibold text-primary-foreground transition hover:opacity-95 active:scale-95"
            >
              Continue <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={mutation.isPending || uploading}
              onClick={onSubmit}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-6 py-2 text-xs font-semibold text-primary-foreground transition hover:opacity-95 active:scale-95 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              {uploading ? "Uploading photo…" : mutation.isPending ? "Publishing…" : "Publish plan"}
            </button>
          )}
        </div>
      </footer>

      <Suspense fallback={null}>
        {coverModalOpen && (
          <CoverPickerModal
            open
            onClose={() => setCoverModalOpen(false)}
            category={form.category}
            onSelectFile={(file) => {
              if (imagePreview) URL.revokeObjectURL(imagePreview);
              setCustomImageUrl(null);
              setImageFile(file);
              setImagePreview(URL.createObjectURL(file));
            }}
            onSelectUrl={(url) => {
              if (imagePreview) URL.revokeObjectURL(imagePreview);
              setImageFile(null);
              setImagePreview(null);
              setCustomImageUrl(url);
            }}
          />
        )}
      </Suspense>
    </div>
  );
}

function SafetyToggle({
  icon,
  label,
  hint,
  checked,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex select-none items-center gap-3 rounded-xl bg-background/60 px-3 py-2">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold">{label}</span>
        <span className="block text-[10px] text-muted-foreground">{hint}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full transition ${
          checked ? "bg-primary" : "bg-muted"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-background shadow transition ${
            checked ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}

function Label({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
      {icon}
      {children}
    </div>
  );
}

function Field({
  label,
  icon,
  error,
  hint,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div
        className={`rounded-2xl border bg-card px-4 py-3 transition ${
          error ? "border-destructive/60" : "border-border/60"
        }`}
      >
        <div className="flex items-center justify-between">
          <Label icon={icon}>{label}</Label>
          {hint && <span className="text-[10px] text-muted-foreground">{hint}</span>}
        </div>
        <div className="mt-1.5">{children}</div>
      </div>
      {error && <p className="mt-1.5 pl-1 text-[11px] font-medium text-destructive">{error}</p>}
    </div>
  );
}
