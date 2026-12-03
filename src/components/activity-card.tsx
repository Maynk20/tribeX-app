import { useState } from "react";
import {
  BadgeCheck,
  Bell,
  Check,
  Clock,
  ExternalLink,
  Flag,
  Hash,
  Hourglass,
  Lock,
  MapPin,
  MessageCircle,
  Pencil,
  Shield,
  Star,
  Trash2,
  Users,
  Video,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { AMENITY_MAP, emojiForCategory, type AmenityKey } from "@/lib/categories";
import { formatWhen } from "@/lib/date-formatter";
import { formatDistance } from "@/lib/geo";
import {
  getMeetingLink,
  hasSafetyShield,
  isUrgentActive,
  type ActivityWithHost,
  type MaskedActivity,
} from "@/lib/services";
import { friendlyError } from "@/lib/friendly-error";

export interface ActivityCardProps {
  activity: MaskedActivity<ActivityWithHost>;
  onJoin: () => void;
  onMessage: () => void;
  joining: boolean;
  onImage: (url: string) => void;
  isHost: boolean;
  hasRequested: boolean;
  viewerIsFemale: boolean;
  viewerIsVerified: boolean;
  hasProfileGpsLocation: boolean;
  distanceKm?: number | null;
  myStatus: "hosting" | "confirmed" | "pending" | null;
  pendingCount: number;
  onManage: () => void;
  onToggleUrgent: () => void;
  urgentBusy: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onReport?: () => void;
  onAddGpsLocation?: () => void;
  isPreview?: boolean;
}

/** Activity feed card matching Flutter ActivityCard layout, virtual link access, and safety rules. */
export function ActivityCard({
  activity: a,
  onJoin,
  onMessage,
  joining,
  onImage,
  isHost,
  hasRequested,
  viewerIsFemale,
  viewerIsVerified,
  hasProfileGpsLocation,
  distanceKm,
  myStatus,
  pendingCount,
  onManage,
  onToggleUrgent,
  urgentBusy,
  onEdit,
  onDelete,
  onReport,
  onAddGpsLocation,
  isPreview = false,
}: ActivityCardProps) {
  const [openingMeeting, setOpeningMeeting] = useState(false);
  const [imgBroken, setImgBroken] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);

  const urgentSlots = a.slots_left <= 3;
  const hostName = a.host?.full_name || a.host?.username || "Host";
  const urgentActive = isUrgentActive(a);
  const shielded = hasSafetyShield(a);
  const shieldLabel =
    a.women_only && a.verified_only
      ? "Women & verified only"
      : a.women_only
        ? "Women only"
        : a.verified_only
          ? "Verified only"
          : null;

  // Safety gate: GPS only applies to in-person events, never virtual events.
  const blockedByWomenOnly = !!a.women_only && !viewerIsFemale;
  const blockedByVerified = !!a.verified_only && !viewerIsVerified;
  const blockedByGps = !a.is_online && !hasProfileGpsLocation;
  const safetyBlock = blockedByWomenOnly
    ? "Women Only Plan"
    : blockedByVerified
      ? "Verification Required"
      : blockedByGps
        ? "Add GPS Location"
        : null;

  const canSeeMeetingLink = !!a.is_online && (isHost || myStatus === "confirmed");
  const formattedDistance = !a.is_online ? formatDistance(distanceKm) : null;

  async function resolveLink(): Promise<string | null> {
    if (a.meeting_link && a.meeting_link.trim()) return a.meeting_link.trim();
    if (isPreview) return null;
    return getMeetingLink(a.id);
  }

  async function handleOpenMeeting() {
    if (isPreview) {
      toast.info("Meeting link button is active once published");
      return;
    }
    if (openingMeeting) return;
    setOpeningMeeting(true);
    try {
      const link = await resolveLink();
      if (!link) {
        toast.error("Meeting link will be shared by host shortly.");
        return;
      }
      if (/^https?:\/\//i.test(link)) {
        window.open(link, "_blank", "noopener,noreferrer");
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(link);
        toast.success(`Meeting link copied: ${link}`);
      }
    } catch (err) {
      toast.error(friendlyError(err, "Could not open meeting link"));
    } finally {
      setOpeningMeeting(false);
    }
  }

  async function handleCopyMeeting(e: React.MouseEvent) {
    e.stopPropagation();
    if (isPreview) return;
    try {
      const link = await resolveLink();
      if (!link) {
        toast.error("Meeting link not added yet");
        return;
      }
      await navigator.clipboard.writeText(link);
      toast.success("Meeting link copied to clipboard");
    } catch {
      toast.error("Couldn't copy meeting link");
    }
  }

  const locationDisplay = a.is_online
    ? a.location.trim() && a.location.trim() !== "Online"
      ? `Virtual · ${a.location.trim()}`
      : "Virtual Event · Online"
    : `${a.is_masked ? "~ " : ""}${a.location}`;

  return (
    <li className="group relative flex h-full list-none flex-col overflow-hidden rounded-3xl border border-border/60 bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md active:scale-[0.99]">
      {isHost && pendingCount > 0 && (
        <button
          type="button"
          onClick={onManage}
          className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold text-primary-foreground shadow-md ring-2 ring-background transition hover:scale-105 active:scale-95"
          aria-label={`${pendingCount} pending requests`}
        >
          <Bell className="h-3 w-3" />
          {pendingCount} pending
        </button>
      )}

      {urgentActive && (
        <div
          className="absolute left-3 top-3 z-10 flex items-center gap-1 rounded-full bg-red-500 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-lg ring-2 ring-background animate-pulse"
          aria-label="Urgent: spot needed"
        >
          <Zap className="h-3 w-3 fill-current" />
          Urgent · Spot needed
        </div>
      )}

      {a.image_url && !imgBroken && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onImage(a.image_url!);
          }}
          className="-mx-4 -mt-4 mb-3 block h-36 w-[calc(100%+2rem)] overflow-hidden bg-muted"
          aria-label="View photo"
        >
          <img
            src={a.image_url}
            alt={a.title}
            loading="lazy"
            decoding="async"
            onError={() => setImgBroken(true)}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        </button>
      )}

      <div className="flex items-start gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-2xl leading-none text-primary transition group-hover:scale-105">
          <span aria-hidden>{emojiForCategory(a.category)}</span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
              {a.category}
            </span>
            {a.is_online && (
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                <Video className="h-2.5 w-2.5" /> Virtual
              </span>
            )}
            {myStatus === "confirmed" && (
              <span className="shrink-0 rounded-full bg-green-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-green-600 dark:text-green-400">
                Joined
              </span>
            )}
            {myStatus === "pending" && (
              <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Pending
              </span>
            )}
            {myStatus === "hosting" && (
              <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                Hosting
              </span>
            )}
            {shielded && shieldLabel && (
              <span
                className="flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary"
                title={a.is_masked ? "Exact venue hidden until host approves" : shieldLabel}
              >
                <Shield className="h-2.5 w-2.5" /> {shieldLabel}
              </span>
            )}
            <span className="ml-auto shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-foreground">
              {(a.cost_per_head ?? 0) > 0 ? `₹${a.cost_per_head}/head` : "Free"}
            </span>
          </div>

          <h3 className="mt-1.5 line-clamp-2 text-base font-semibold tracking-tight text-foreground">
            {a.title}
          </h3>

          <div className="mt-1 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
            {a.is_online ? (
              <Video className="h-3 w-3 shrink-0" />
            ) : (
              <MapPin className="h-3 w-3 shrink-0" />
            )}
            {formattedDistance && (
              <span className="shrink-0 rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                {formattedDistance}
              </span>
            )}
            <span className="truncate">{locationDisplay}</span>
          </div>

          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3 w-3 shrink-0" />
            <span>{formatWhen(a.date_time)}</span>
          </p>

          {/* Virtual Meeting CTA or locked notice matching Flutter ActivityCard */}
          {a.is_online && (
            <div className="mt-2">
              {canSeeMeetingLink ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleOpenMeeting}
                    onContextMenu={handleCopyMeeting}
                    disabled={openingMeeting}
                    className="flex flex-1 items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1.5 text-left text-xs font-semibold text-emerald-600 transition hover:bg-emerald-500/20 active:scale-[0.99] dark:text-emerald-400"
                  >
                    <Video className="h-3.5 w-3.5 shrink-0" />
                    <span className="flex-1 truncate">
                      {openingMeeting ? "Opening meeting link…" : "Join Meeting · Tap to open link"}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </button>
                </div>
              ) : (
                <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Lock className="h-3 w-3 shrink-0" />
                  <span>Meeting link visible once joined</span>
                </p>
              )}
            </div>
          )}

          {((a.amenities ?? []).length > 0 || (a.topic_tags ?? []).length > 0) && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {(a.amenities ?? []).slice(0, 4).map((k) => {
                const meta = AMENITY_MAP[k as AmenityKey];
                if (!meta) return null;
                return (
                  <span
                    key={k}
                    className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-foreground/80"
                  >
                    {meta.badge}
                  </span>
                );
              })}
              {(a.topic_tags ?? []).slice(0, 3).map((t) => (
                <span
                  key={t}
                  className="flex items-center gap-0.5 rounded-full border border-border/60 bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                >
                  <Hash className="h-2.5 w-2.5" />
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-auto flex flex-col gap-3 border-t border-border/60 pt-3">
        <div className="flex items-center gap-x-2 gap-y-1 overflow-hidden text-xs">
          <span className="flex shrink-0 items-center gap-1 text-muted-foreground">
            <Users className="h-3.5 w-3.5" />
            <span className={urgentSlots ? "font-semibold text-primary" : ""}>
              {a.slots_left}/{a.total_slots}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-muted-foreground">
            <Star className="h-3.5 w-3.5 fill-current text-primary" />
            {Number(a.host?.rating ?? 5).toFixed(1)}
          </span>
          <span className="flex min-w-0 flex-1 items-center gap-1 text-muted-foreground">
            <span aria-hidden className="shrink-0">
              ·
            </span>
            {a.host?.avatar_url && !avatarBroken ? (
              <img
                src={a.host.avatar_url}
                alt=""
                loading="lazy"
                decoding="async"
                onError={() => setAvatarBroken(true)}
                className="h-4 w-4 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[9px] font-bold text-primary">
                {hostName[0]?.toUpperCase() ?? "H"}
              </span>
            )}
            <span className="truncate">{hostName}</span>
            {a.host?.is_verified && (
              <BadgeCheck className="h-3 w-3 shrink-0 text-primary" aria-label="Verified host" />
            )}
          </span>
        </div>

        <div className="flex w-full flex-wrap items-center gap-1.5">
          {isHost && a.slots_left > 0 && (
            <button
              type="button"
              onClick={onToggleUrgent}
              disabled={urgentBusy || isPreview}
              title={
                urgentActive ? "Cancel urgent alert" : "Send urgent spot alert to nearby players"
              }
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-50 ${
                urgentActive
                  ? "animate-pulse bg-red-500 text-white shadow-sm hover:bg-red-600"
                  : "border border-amber-500/60 bg-amber-500/10 text-amber-600 hover:bg-amber-500/20 dark:text-amber-400"
              }`}
              aria-label={urgentActive ? "Urgent on" : "Urgent fill"}
            >
              <Zap className="h-3.5 w-3.5" />
            </button>
          )}

          {isHost ? (
            <>
              <button
                type="button"
                onClick={onManage}
                disabled={isPreview}
                className="min-w-0 flex-1 truncate whitespace-nowrap rounded-full border border-primary/40 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary transition hover:scale-[1.02] active:scale-95 disabled:opacity-70"
              >
                Manage
              </button>
              <button
                type="button"
                onClick={onMessage}
                disabled={isPreview}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/60 bg-background text-muted-foreground transition hover:border-primary/60 hover:text-primary active:scale-95"
                aria-label="Group chat"
                title="Group chat"
              >
                <MessageCircle className="h-3.5 w-3.5" />
              </button>
              {new Date(a.date_time).getTime() > Date.now() && !isPreview && (
                <button
                  type="button"
                  onClick={onEdit}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/60 bg-background text-muted-foreground transition hover:border-primary/60 hover:text-primary active:scale-95"
                  aria-label="Edit plan"
                  title="Edit plan"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
              {!isPreview && (
                <button
                  type="button"
                  onClick={onDelete}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/60 bg-background text-muted-foreground transition hover:border-destructive/60 hover:text-destructive active:scale-95"
                  aria-label="Delete plan"
                  title="Delete plan"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onMessage}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/60 bg-background text-muted-foreground transition hover:border-primary/60 hover:text-primary active:scale-95"
                aria-label="Message host"
                title="Chat"
              >
                <MessageCircle className="h-3.5 w-3.5" />
              </button>
              {onReport && (
                <button
                  type="button"
                  onClick={onReport}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/60 bg-background text-muted-foreground transition hover:border-destructive/60 hover:text-destructive active:scale-95"
                  aria-label="Report plan"
                  title="Report plan"
                >
                  <Flag className="h-3.5 w-3.5" />
                </button>
              )}

              {myStatus === "pending" || hasRequested ? (
                <button
                  type="button"
                  disabled
                  className="flex min-w-0 flex-1 items-center justify-center gap-1 truncate rounded-full border border-border/60 bg-muted px-3 py-2 text-xs font-semibold text-muted-foreground disabled:cursor-not-allowed"
                >
                  <Hourglass className="h-3 w-3 shrink-0" /> Request Pending
                </button>
              ) : myStatus === "confirmed" ? (
                <button
                  type="button"
                  onClick={onMessage}
                  className="flex min-w-0 flex-1 items-center justify-center gap-1 truncate rounded-full bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-500/25 active:scale-95 dark:text-emerald-400"
                >
                  <Check className="h-3.5 w-3.5 shrink-0" /> Joined
                </button>
              ) : safetyBlock ? (
                <button
                  type="button"
                  disabled={!(blockedByGps && onAddGpsLocation)}
                  onClick={blockedByGps ? onAddGpsLocation : undefined}
                  title={blockedByGps ? "Tap to add your GPS profile location" : safetyBlock}
                  className={`flex min-w-0 flex-1 items-center justify-center gap-1 truncate rounded-full border border-border/60 bg-muted px-3 py-2 text-xs font-semibold text-muted-foreground ${
                    blockedByGps && onAddGpsLocation
                      ? "cursor-pointer transition hover:border-primary/60 hover:text-primary active:scale-95"
                      : "disabled:cursor-not-allowed"
                  }`}
                >
                  <Shield className="h-3 w-3 shrink-0" /> {safetyBlock}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onJoin}
                  disabled={joining || a.slots_left <= 0}
                  className="min-w-0 flex-1 truncate rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-transform hover:scale-[1.02] active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
                >
                  {a.slots_left <= 0 ? "Full" : joining ? "Sending…" : "Request to Join"}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </li>
  );
}
