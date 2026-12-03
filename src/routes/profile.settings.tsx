import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Camera,
  User,
  Bell,
  BellOff,
  UserX,
  LifeBuoy,
  ShieldAlert,
  FileText,
  Trash2,
  Check,
  Loader2,
  X,
  ChevronRight,
  ChevronDown,
  Info,
  Navigation,
  Sun,
  Moon,
  Laptop,
  AlertTriangle,
  MessageSquare,
} from "lucide-react";
import {
  getProfile,
  updateProfile,
  uploadAvatar,
  removeAvatar,
  listBlockedUsers,
  unblockUser,
  saveVerifiedProfileLocation,
  submitReport,
  type ReportReason,
} from "@/lib/services";
import { useTheme, type ThemeMode } from "@/lib/theme";
import { PlaceSearch } from "@/components/place-search";
import {
  disablePushForCurrentUser,
  getPushStatus,
  isOneSignalConfigured,
  requestPushPermission,
} from "@/lib/onesignal";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { friendlyError } from "@/lib/friendly-error";
import { PageLoader } from "@/components/ui/loader";

export const Route = createFileRoute("/profile/settings")({
  head: () => ({
    meta: [
      { title: "Settings · tribeX" },
      { name: "description", content: "Manage your account, notifications, and privacy." },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { data: session, isLoading: isSessionLoading } = useQuery({
    queryKey: ["session"],
    queryFn: async () => {
      const { data } = await supabase.auth.getSession();
      return data.session;
    },
  });
  const user = session?.user;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { themeMode, setThemeMode } = useTheme();

  const { data: profile, isLoading: isProfileLoading } = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: () => getProfile(user!.id),
    enabled: !!user,
  });

  const { data: blockedUsers = [] } = useQuery({
    queryKey: ["blocked-users", user?.id],
    queryFn: () => listBlockedUsers(user!.id),
    enabled: !!user,
  });

  // Basic info states
  const [showEditDetails, setShowEditDetails] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [fetchingGps, setFetchingGps] = useState(false);
  const [editDraft, setEditDraft] = useState({
    full_name: "",
    phone: "",
    gender: "Prefer not to say",
    city: "",
    bio: "",
    username: "",
    latitude: null as number | null,
    longitude: null as number | null,
  });

  // Avatar uploading state
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Edit Details modal avatar state
  const [modalAvatarFile, setModalAvatarFile] = useState<File | null>(null);
  const [modalAvatarPreview, setModalAvatarPreview] = useState<string | null>(null);
  const [modalAvatarRemoved, setModalAvatarRemoved] = useState(false);
  const modalFileRef = useRef<HTMLInputElement>(null);

  // Push notification states
  const [pushOn, setPushOn] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  // Blocked list modal state
  const [showBlockedModal, setShowBlockedModal] = useState(false);

  // Support modals & panels
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportCategory, setReportCategory] = useState<
    "Safety & Conduct" | "Bug or Technical Glitch" | "Inappropriate Plan" | "Other"
  >("Safety & Conduct");
  const [reportText, setReportText] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackText, setFeedbackText] = useState("");

  // Account deletion states
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDeleteFinal, setShowDeleteFinal] = useState(false);
  const [deleteInput, setDeleteInput] = useState("");

  const unblockMut = useMutation({
    mutationFn: (targetId: string) => unblockUser(targetId),
    onSuccess: () => {
      toast.success("User unblocked");
      qc.invalidateQueries({ queryKey: ["blocked-users", user?.id] });
      qc.invalidateQueries({ queryKey: ["blocked-ids", user?.id] });
      qc.invalidateQueries({ queryKey: ["activities"] });
    },
    onError: (e: Error) => toast.error(friendlyError(e)),
  });

  useEffect(() => {
    if (!user) return;
    getPushStatus()
      .then((s) => setPushOn(s.optedIn && s.permission === "granted"))
      .catch(() => {});
  }, [user]);

  async function togglePush() {
    if (!isOneSignalConfigured()) {
      setPushOn(false);
      toast("Push notifications are available on the mobile app!");
      return;
    }
    if (typeof window !== "undefined" && !("Notification" in window)) {
      setPushOn(false);
      toast("Push notifications are available on the mobile app!");
      return;
    }
    setPushBusy(true);
    try {
      if (pushOn) {
        await disablePushForCurrentUser();
        setPushOn(false);
        toast.success("Push notifications turned off");
      } else {
        const res = await requestPushPermission();
        if (res.status === "granted") {
          setPushOn(true);
          toast.success("Push notifications enabled");
        } else {
          setPushOn(false);
          if (res.status === "denied") {
            toast.error("Notifications blocked", {
              description: res.message,
              duration: 8000,
            });
          } else if (res.status === "dismissed") {
            toast("Notifications not enabled", { description: res.message });
          } else if (res.status === "unsupported") {
            toast("Push notifications are available on the mobile app!");
          } else {
            toast.error(res.message);
          }
        }
      }
    } catch (e) {
      setPushOn(false);
      toast("Push notifications are available on the mobile app!", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setPushBusy(false);
    }
  }

  async function onPickAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Pick an image file");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5MB");
      return;
    }
    setUploading(true);
    try {
      await uploadAvatar(user.id, file);
      await qc.invalidateQueries({ queryKey: ["profile", user.id] });
      toast.success("Avatar updated");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setUploading(false);
    }
  }

  function onPickModalAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Pick an image file (JPG, PNG, or WebP)");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5MB");
      return;
    }
    setModalAvatarFile(file);
    setModalAvatarPreview(URL.createObjectURL(file));
    setModalAvatarRemoved(false);
  }

  async function onRemoveAvatar() {
    if (!user) return;
    setUploading(true);
    try {
      await removeAvatar(user.id);
      qc.setQueryData(["profile", user.id], (old: unknown) =>
        old && typeof old === "object" ? { ...old, avatar_url: null } : old,
      );
      qc.setQueryData(["onboarding-status", user.id], (old: unknown) =>
        old && typeof old === "object" ? { ...old, avatar_url: null } : old,
      );
      await qc.invalidateQueries({ queryKey: ["profile", user.id] });
      await qc.invalidateQueries({ queryKey: ["onboarding-status", user.id] });
      toast.success("Photo removed");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setUploading(false);
    }
  }

  function normalizeGenderOption(raw: string | null | undefined): string {
    const val = (raw ?? "").trim().toLowerCase();
    if (val === "male") return "Male";
    if (val === "female") return "Female";
    if (val === "other" || val === "non-binary") return "Other";
    return "Prefer not to say";
  }

  function openEdit() {
    setEditDraft({
      full_name: profile?.full_name ?? "",
      phone: profile?.phone ?? "",
      gender: normalizeGenderOption(profile?.gender),
      city: profile?.city ?? "",
      bio: profile?.bio ?? "",
      username: profile?.username ?? "",
      latitude: profile?.latitude ?? null,
      longitude: profile?.longitude ?? null,
    });
    setModalAvatarFile(null);
    setModalAvatarPreview(profile?.avatar_url ?? null);
    setModalAvatarRemoved(false);
    setShowEditDetails(true);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const name = editDraft.full_name.trim();
    const uname = editDraft.username.trim().toLowerCase();
    if (!name) {
      toast.error("Name can't be empty");
      return;
    }
    if (!uname || uname.length < 3) {
      toast.error("Username must be at least 3 characters");
      return;
    }
    if (editDraft.phone && !/^\+?[\d\s-]{7,15}$/.test(editDraft.phone.trim())) {
      toast.error("Enter a valid phone number");
      return;
    }
    setSavingEdit(true);
    try {
      let nextAvatarUrl = profile?.avatar_url ?? null;
      if (modalAvatarRemoved) {
        await removeAvatar(user.id);
        nextAvatarUrl = null;
      } else if (modalAvatarFile) {
        nextAvatarUrl = await uploadAvatar(user.id, modalAvatarFile);
      }

      await updateProfile(user.id, {
        full_name: name,
        username: uname,
        phone: editDraft.phone.trim() || null,
        gender: editDraft.gender || "Prefer not to say",
        city: editDraft.city || null,
        bio: editDraft.bio.trim() || null,
        avatar_url: nextAvatarUrl,
        ...(editDraft.latitude != null && editDraft.longitude != null
          ? { latitude: editDraft.latitude, longitude: editDraft.longitude }
          : {}),
      } as Parameters<typeof updateProfile>[1]);

      qc.setQueryData(["profile", user.id], (old: unknown) =>
        old && typeof old === "object"
          ? {
              ...old,
              avatar_url: nextAvatarUrl,
              full_name: name,
              username: uname,
              phone: editDraft.phone.trim() || null,
              gender: editDraft.gender || "Prefer not to say",
              city: editDraft.city || null,
              bio: editDraft.bio.trim() || null,
              ...(editDraft.latitude != null && editDraft.longitude != null
                ? { latitude: editDraft.latitude, longitude: editDraft.longitude }
                : {}),
            }
          : old,
      );
      qc.setQueryData(["onboarding-status", user.id], (old: unknown) =>
        old && typeof old === "object" ? { ...old, avatar_url: nextAvatarUrl } : old,
      );
      await qc.invalidateQueries({ queryKey: ["profile", user.id] });
      await qc.invalidateQueries({ queryKey: ["onboarding-status", user.id] });
      setShowEditDetails(false);
      toast.success("Profile updated");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleFetchProfileGPS() {
    if (!user) return;
    setFetchingGps(true);
    try {
      const updated = await saveVerifiedProfileLocation(user.id);
      setEditDraft((d) => ({
        ...d,
        city: updated.city ?? "",
        latitude: updated.latitude ?? d.latitude,
        longitude: updated.longitude ?? d.longitude,
      }));
      await qc.invalidateQueries({ queryKey: ["profile", user.id] });
      toast.success("Profile location verified");
    } catch (err) {
      toast.error(friendlyError(err, "Couldn't fetch your location"));
    } finally {
      setFetchingGps(false);
    }
  }

  // Real Supabase Report submission matching Flutter ReportService.submitReport
  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const notes = reportText.trim();
    if (!notes) {
      toast.error("Please describe the issue in detail.");
      return;
    }
    if (!user) {
      toast.error("Please sign in to submit a report.");
      return;
    }
    setSubmittingReport(true);
    try {
      let reason: ReportReason = "other";
      if (reportCategory === "Safety & Conduct") reason = "unsafe_behavior";
      else if (reportCategory === "Inappropriate Plan") reason = "inappropriate_content";

      const ok = await submitReport({
        targetType: "user",
        targetId: user.id,
        reason,
        notes: `[${reportCategory}] ${notes}`,
      });
      if (ok) {
        setShowReportModal(false);
        setReportText("");
        toast.success("Report submitted. Safety team will review it.");
      } else {
        toast.error("Couldn't submit report right now. Please try again.");
      }
    } catch (err) {
      toast.error(friendlyError(err, "Couldn't submit report right now."));
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowFeedbackModal(false);
    setFeedbackText("");
    toast.success("Thank you for your feedback!");
  };

  const deleteAccountMut = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("delete_user_account");
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      toast.success("Account permanently deleted");
      await qc.cancelQueries();
      qc.clear();
      await supabase.auth.signOut();
      navigate({ to: "/", replace: true });
    },
    onError: (e: Error | unknown) => {
      toast.error(friendlyError(e, "Account deletion failed. Try again later."));
    },
  });

  const handleDeleteFinalConfirm = () => {
    if (deleteInput.trim().toUpperCase() !== "DELETE") {
      toast.error("Please type DELETE to confirm");
      return;
    }
    setShowDeleteFinal(false);
    deleteAccountMut.mutate();
  };

  if (isSessionLoading || (user && isProfileLoading)) {
    return <PageLoader label="Loading settings" />;
  }

  const displayName = profile?.full_name || profile?.username || "You";
  const initial = (displayName[0] ?? "U").toUpperCase();

  const faqs = [
    {
      q: "How do join requests work?",
      a: "When you tap Request to Join on a plan, the host receives a notification. Once approved by the host, the exact meeting coordinates unlock and you are added to the squad chat.",
    },
    {
      q: "Is tribeX free to use?",
      a: "Yes! Discovering plans, hosting activities, and squad chats are 100% free. Any event costs (e.g. turf rental or cafe bill) are settled directly between squad members.",
    },
    {
      q: "What is the Safety Shield?",
      a: "Safety Shield hides the exact venue coordinates on public feeds for restricted plans (such as Women-Only or Verified-Only activities) until the host approves your request.",
    },
    {
      q: "How is Reliability Score calculated?",
      a: "Your Reliability Score increases when you attend plans and complete venue GPS check-ins on time. Missing events without notice or being marked as a no-show lowers it.",
    },
  ];

  return (
    <div className="page-in mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pt-6 pb-20 sm:px-6">
      <header className="flex items-center gap-3">
        <Link
          to="/profile"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border/60 bg-card transition hover:bg-accent active:scale-95"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Settings
          </p>
          <h1 className="text-xl font-bold tracking-tight">Account & Security</h1>
        </div>
      </header>

      {/* Account Section */}
      <section className="rounded-3xl border border-border/60 bg-card p-5">
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Account Profile
        </h3>
        <div className="flex items-center gap-4 border-b border-border/60 pb-5">
          <div className="relative shrink-0">
            <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-primary text-2xl font-bold text-primary-foreground">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
              ) : (
                initial
              )}
            </div>
            {profile?.avatar_url && (
              <button
                type="button"
                onClick={onRemoveAvatar}
                disabled={uploading}
                className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-destructive text-destructive-foreground shadow transition hover:scale-105 active:scale-95 disabled:opacity-60"
                aria-label="Remove avatar"
                title="Remove photo"
              >
                <X className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-background text-foreground shadow transition hover:scale-105 active:scale-95 disabled:opacity-60"
              aria-label="Change avatar"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={onPickAvatar}
            />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold">{displayName}</h2>
            <p className="text-xs text-muted-foreground truncate">
              {user?.email || "No email linked"}
            </p>
            {profile?.username && (
              <p className="text-xs text-primary font-medium">@{profile.username}</p>
            )}
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-2">
          <button
            onClick={openEdit}
            className="flex items-center justify-between w-full rounded-2xl border border-border/60 bg-background/50 px-4 py-3.5 text-sm font-semibold transition hover:bg-accent active:scale-[0.99]"
          >
            <span className="flex items-center gap-3">
              <User className="h-4 w-4 text-primary" />
              Edit Basic Details
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>
      </section>

      {/* Preferences Section: Appearance (System/Light/Dark) + Notifications + Blocked */}
      <section className="rounded-3xl border border-border/60 bg-card p-5">
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Preferences
        </h3>
        <div className="flex flex-col gap-2.5">
          {/* Appearance Switcher matching Flutter SettingsScreen */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-background/50 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              {themeMode === "dark" ? (
                <Moon className="h-4 w-4 shrink-0 text-primary" />
              ) : themeMode === "light" ? (
                <Sun className="h-4 w-4 shrink-0 text-primary" />
              ) : (
                <Laptop className="h-4 w-4 shrink-0 text-primary" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold">Appearance</p>
                <p className="text-[11px] text-muted-foreground">
                  {themeMode === "system"
                    ? "System Theme"
                    : themeMode === "dark"
                      ? "Dark Theme"
                      : "Light Theme"}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center rounded-xl border border-border bg-muted p-1">
              {(
                [
                  { mode: "system" as ThemeMode, label: "System", Icon: Laptop },
                  { mode: "light" as ThemeMode, label: "Light", Icon: Sun },
                  { mode: "dark" as ThemeMode, label: "Dark", Icon: Moon },
                ] as const
              ).map(({ mode, label, Icon }) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setThemeMode(mode)}
                  aria-label={`${label} theme`}
                  title={`${label} theme`}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                    themeMode === mode
                      ? "bg-card text-primary shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={togglePush}
            disabled={pushBusy}
            className="flex items-center justify-between w-full rounded-2xl border border-border/60 bg-background/50 px-4 py-3.5 text-sm font-semibold transition hover:bg-accent active:scale-[0.99] disabled:opacity-60"
          >
            <span className="flex items-center gap-3">
              {pushOn ? (
                <Bell className="h-4 w-4 text-primary" />
              ) : (
                <BellOff className="h-4 w-4 text-muted-foreground" />
              )}
              Push Notifications
            </span>
            <span
              className={`text-xs font-bold ${pushOn ? "text-primary" : "text-muted-foreground"}`}
            >
              {pushOn ? "ENABLED" : "DISABLED"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowBlockedModal(true)}
            className="flex items-center justify-between w-full rounded-2xl border border-border/60 bg-background/50 px-4 py-3.5 text-sm font-semibold transition hover:bg-accent active:scale-[0.99]"
          >
            <span className="flex items-center gap-3">
              <UserX className="h-4 w-4 text-primary" />
              Blocked Users
            </span>
            <span className="text-xs font-bold text-muted-foreground">
              {blockedUsers.length} active
            </span>
          </button>
        </div>
      </section>

      {/* Help & Support Section with inline expandable FAQs matching Flutter */}
      <section className="rounded-3xl border border-border/60 bg-card p-5">
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Help &amp; Support
        </h3>
        <div className="flex flex-col gap-2">
          <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60 bg-background/50">
            {faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={faq.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs font-semibold transition hover:bg-accent sm:text-sm"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="px-4 pb-3.5 text-xs leading-relaxed text-muted-foreground">
                      {faq.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            className="flex items-center justify-between w-full rounded-2xl border border-border/60 bg-background/50 px-4 py-3.5 text-sm font-semibold transition hover:bg-accent active:scale-[0.99]"
          >
            <span className="flex items-center gap-3">
              <AlertTriangle className="h-4 w-4 text-primary" />
              Report an Issue
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </button>
          <button
            type="button"
            onClick={() => setShowFeedbackModal(true)}
            className="flex items-center justify-between w-full rounded-2xl border border-border/60 bg-background/50 px-4 py-3.5 text-sm font-semibold transition hover:bg-accent active:scale-[0.99]"
          >
            <span className="flex items-center gap-3">
              <MessageSquare className="h-4 w-4 text-primary" />
              Send Feedback
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>
      </section>

      {/* Legal Section */}
      <section className="rounded-3xl border border-border/60 bg-card p-5">
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Legal
        </h3>
        <Link
          to="/terms-and-policies"
          className="flex items-center justify-between w-full rounded-2xl border border-border/60 bg-background/50 px-4 py-3.5 text-sm font-semibold transition hover:bg-accent active:scale-[0.99]"
        >
          <span className="flex items-center gap-3">
            <FileText className="h-4 w-4 text-primary" />
            Terms &amp; Privacy Policy
          </span>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Link>
      </section>

      {/* Account Management (Delete) Section */}
      <section className="rounded-3xl border border-border/60 bg-card p-5">
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-destructive">
          Danger Zone
        </h3>
        <button
          onClick={() => setShowDeleteConfirm(true)}
          className="flex items-center justify-between w-full rounded-2xl border border-destructive/30 bg-destructive/5 hover:bg-destructive/10 px-4 py-3.5 text-sm font-bold text-destructive transition active:scale-[0.99]"
        >
          <span className="flex items-center gap-3">
            <Trash2 className="h-4 w-4" />
            Delete Account
          </span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </section>

      {/* Basic Details Edit Modal */}
      {showEditDetails &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99998] bg-black/80 p-4 backdrop-blur-sm"
            onClick={() => setShowEditDetails(false)}
          >
            <form
              onSubmit={saveEdit}
              onClick={(e) => e.stopPropagation()}
              className="fixed left-1/2 top-1/2 z-[99999] max-h-[85vh] w-[90vw] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border/60 bg-background p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-bold">Edit Details</h3>
                <button
                  type="button"
                  onClick={() => setShowEditDetails(false)}
                  className="rounded-full p-1 hover:bg-accent"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex flex-col gap-3 text-sm">
                {/* Profile Photo Section */}
                <div className="flex flex-col items-center gap-3 border-b border-border/60 pb-4">
                  <div className="relative">
                    <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-primary text-3xl font-bold text-primary-foreground border-2 border-border/60">
                      {modalAvatarPreview && !modalAvatarRemoved ? (
                        <img
                          src={modalAvatarPreview}
                          alt="Preview"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        initial
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => modalFileRef.current?.click()}
                      className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-background text-foreground shadow transition hover:scale-105 active:scale-95"
                      title="Change Photo"
                      aria-label="Change Photo"
                    >
                      <Camera className="h-3.5 w-3.5" />
                    </button>
                    <input
                      ref={modalFileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={onPickModalAvatar}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => modalFileRef.current?.click()}
                      className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground hover:bg-accent"
                    >
                      {modalAvatarPreview && !modalAvatarRemoved ? "Change Photo" : "Upload Photo"}
                    </button>
                    {modalAvatarPreview && !modalAvatarRemoved && (
                      <button
                        type="button"
                        onClick={() => {
                          setModalAvatarFile(null);
                          setModalAvatarPreview(null);
                          setModalAvatarRemoved(true);
                        }}
                        className="rounded-full border border-destructive/40 px-3 py-1 text-xs font-semibold text-destructive hover:bg-destructive/10"
                      >
                        Remove Photo
                      </button>
                    )}
                  </div>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Full Name
                  </span>
                  <input
                    value={editDraft.full_name}
                    onChange={(e) => setEditDraft((d) => ({ ...d, full_name: e.target.value }))}
                    maxLength={80}
                    className="rounded-2xl border border-border/60 bg-background px-3 py-2 outline-none focus:border-primary"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Username
                  </span>
                  <input
                    value={editDraft.username}
                    onChange={(e) => setEditDraft((d) => ({ ...d, username: e.target.value }))}
                    maxLength={24}
                    className="rounded-2xl border border-border/60 bg-background px-3 py-2 outline-none focus:border-primary"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Phone
                  </span>
                  <input
                    value={editDraft.phone}
                    onChange={(e) => setEditDraft((d) => ({ ...d, phone: e.target.value }))}
                    placeholder="+91 98765 43210"
                    maxLength={20}
                    className="rounded-2xl border border-border/60 bg-background px-3 py-2 outline-none focus:border-primary"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Gender
                  </span>
                  <select
                    value={editDraft.gender}
                    onChange={(e) => setEditDraft((d) => ({ ...d, gender: e.target.value }))}
                    className="rounded-2xl border border-border/60 bg-background px-3 py-2 outline-none focus:border-primary"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </label>
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Verified Profile Location
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <PlaceSearch
                        variant="input"
                        value={editDraft.city}
                        placeholder="Search your city or use GPS"
                        onSelect={(p) =>
                          setEditDraft((d) => ({
                            ...d,
                            city: p.short || p.city || d.city,
                            latitude: p.lat,
                            longitude: p.lon,
                          }))
                        }
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleFetchProfileGPS}
                      disabled={fetchingGps || savingEdit}
                      title="Use current GPS location"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition active:scale-95 disabled:opacity-60"
                    >
                      {fetchingGps ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Navigation className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Bio
                  </span>
                  <textarea
                    value={editDraft.bio}
                    onChange={(e) => setEditDraft((d) => ({ ...d, bio: e.target.value }))}
                    maxLength={200}
                    rows={3}
                    className="resize-none rounded-2xl border border-border/60 bg-background px-3 py-2 outline-none focus:border-primary"
                  />
                  <span className="text-right text-[10px] text-muted-foreground">
                    {editDraft.bio.length}/200
                  </span>
                </label>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowEditDetails(false)}
                  className="rounded-full border border-border/60 px-4 py-2 text-sm font-semibold transition hover:bg-accent"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition hover:scale-[1.02] active:scale-95 disabled:opacity-60"
                >
                  {savingEdit ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Blocked Users Modal */}
      {showBlockedModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99998] bg-black/80 p-4 backdrop-blur-sm"
            onClick={() => setShowBlockedModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="fixed left-1/2 top-1/2 z-[99999] max-h-[85vh] w-[90vw] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border/60 bg-background p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-bold">Blocked Users</h3>
                <button
                  type="button"
                  onClick={() => setShowBlockedModal(false)}
                  className="rounded-full p-1 hover:bg-accent"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {blockedUsers.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  You haven't blocked anyone yet.
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {blockedUsers.map((u) => (
                    <li
                      key={u.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card p-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-primary/15 text-primary flex items-center justify-center text-sm font-semibold">
                          {u.avatar_url ? (
                            <img src={u.avatar_url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            (u.full_name || u.username || "U")[0]?.toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {u.full_name || u.username || "User"}
                          </p>
                          {u.username && (
                            <p className="truncate text-xs text-muted-foreground">@{u.username}</p>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => unblockMut.mutate(u.id)}
                        disabled={unblockMut.isPending}
                        className="rounded-full border border-border/60 px-3 py-1 text-xs font-semibold transition hover:bg-accent disabled:opacity-50"
                      >
                        Unblock
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>,
          document.body,
        )}

      {/* Report an Issue Modal backed by real Supabase reports table */}
      {showReportModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99998] bg-black/80 p-4 backdrop-blur-sm"
            onClick={() => setShowReportModal(false)}
          >
            <form
              onSubmit={handleReportSubmit}
              onClick={(e) => e.stopPropagation()}
              className="fixed left-1/2 top-1/2 z-[99999] w-[90vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border/60 bg-background p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-bold">Report an Issue</h3>
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="rounded-full p-1 hover:bg-accent"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <label className="mb-3 flex flex-col gap-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Issue Category
                </span>
                <select
                  value={reportCategory}
                  onChange={(e) =>
                    setReportCategory(
                      e.target.value as
                        | "Safety & Conduct"
                        | "Bug or Technical Glitch"
                        | "Inappropriate Plan"
                        | "Other",
                    )
                  }
                  className="rounded-2xl border border-border/60 bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                >
                  <option value="Safety & Conduct">Safety &amp; Conduct</option>
                  <option value="Bug or Technical Glitch">Bug or Technical Glitch</option>
                  <option value="Inappropriate Plan">Inappropriate Plan</option>
                  <option value="Other">Other</option>
                </select>
              </label>

              <textarea
                value={reportText}
                onChange={(e) => setReportText(e.target.value)}
                required
                rows={4}
                maxLength={500}
                placeholder="Describe what happened in detail…"
                className="w-full resize-none rounded-2xl border border-border/60 bg-background p-3 text-sm outline-none focus:border-primary"
              />
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="rounded-full border border-border/60 px-4 py-2 text-sm font-semibold transition hover:bg-accent"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition hover:scale-[1.02] active:scale-95 disabled:opacity-60"
                >
                  {submittingReport ? "Submitting..." : "Submit Report"}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Send Feedback Modal */}
      {showFeedbackModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99998] bg-black/80 p-4 backdrop-blur-sm"
            onClick={() => setShowFeedbackModal(false)}
          >
            <form
              onSubmit={handleFeedbackSubmit}
              onClick={(e) => e.stopPropagation()}
              className="fixed left-1/2 top-1/2 z-[99999] w-[90vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border/60 bg-background p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-bold">Send App Feedback</h3>
                <button
                  type="button"
                  onClick={() => setShowFeedbackModal(false)}
                  className="rounded-full p-1 hover:bg-accent"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mb-4 flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFeedbackRating(star)}
                    className="p-1 transition active:scale-125"
                  >
                    <svg
                      className={`h-8 w-8 ${
                        star <= feedbackRating
                          ? "fill-current text-amber-400"
                          : "text-muted-foreground"
                      }`}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                  </button>
                ))}
              </div>
              <textarea
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                rows={4}
                maxLength={500}
                placeholder="What can we improve about tribeX?"
                className="w-full resize-none rounded-2xl border border-border/60 bg-background p-3 text-sm outline-none focus:border-primary"
              />
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFeedbackModal(false)}
                  className="rounded-full border border-border/60 px-4 py-2 text-sm font-semibold transition hover:bg-accent"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition hover:scale-[1.02] active:scale-95"
                >
                  Send Feedback
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Account Deletion First Confirmation */}
      {showDeleteConfirm &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99998] bg-black/80 p-4 backdrop-blur-sm"
            onClick={() => setShowDeleteConfirm(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="fixed left-1/2 top-1/2 z-[99999] w-[90vw] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border/60 bg-background p-6 shadow-2xl"
            >
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/15 text-destructive">
                  <ShieldAlert className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold text-foreground">Delete your account?</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  This action is permanent and cannot be undone. All your hosted plans, active
                  chats, attendance check-ins, and personal profile settings will be permanently
                  purged.
                </p>
              </div>
              <div className="mt-6 flex flex-col gap-2">
                <button
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setShowDeleteFinal(true);
                  }}
                  className="w-full rounded-full bg-destructive py-2.5 text-sm font-semibold text-destructive-foreground transition hover:opacity-90 active:scale-95"
                >
                  Yes, Continue
                </button>
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="w-full rounded-full border border-border/60 py-2.5 text-sm font-semibold transition hover:bg-accent"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Account Deletion Final Confirmation */}
      {showDeleteFinal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99998] bg-black/80 p-4 backdrop-blur-sm"
            onClick={() => setShowDeleteFinal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="fixed left-1/2 top-1/2 z-[99999] w-[90vw] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border/60 bg-background p-6 shadow-2xl"
            >
              <div className="flex flex-col items-center gap-3 text-center">
                <h3 className="text-lg font-bold text-destructive">Final Confirmation</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  To permanently delete your user profile and all associated data, type{" "}
                  <strong className="text-destructive font-bold">DELETE</strong> in the box below.
                </p>
              </div>
              <div className="mt-4">
                <input
                  type="text"
                  placeholder="Type DELETE"
                  value={deleteInput}
                  onChange={(e) => setDeleteInput(e.target.value)}
                  className="w-full text-center rounded-2xl border border-destructive/40 bg-background px-3 py-2 text-sm outline-none focus:border-destructive"
                />
              </div>
              <div className="mt-6 flex flex-col gap-2">
                <button
                  onClick={handleDeleteFinalConfirm}
                  disabled={deleteAccountMut.isPending}
                  className="flex items-center justify-center gap-1.5 w-full rounded-full bg-destructive py-2.5 text-sm font-bold text-white transition active:scale-95 disabled:opacity-60"
                >
                  {deleteAccountMut.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Deleting...
                    </>
                  ) : (
                    "Delete Permanently"
                  )}
                </button>
                <button
                  onClick={() => {
                    setShowDeleteFinal(false);
                    setDeleteInput("");
                  }}
                  disabled={deleteAccountMut.isPending}
                  className="w-full rounded-full border border-border/60 py-2.5 text-sm font-semibold transition hover:bg-accent"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
