import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Copy,
  Flag,
  IndianRupee,
  Info,
  Loader2,
  LogOut,
  MapPinned,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  UserX,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import {
  blockUser,
  checkInActivity,
  emojiFor,
  getMeetingLink,
  leaveActivity,
  listAttendees,
  listMessages,
  markNoShow,
  sendMessage,
  type JoinRequestWithUser,
  type MessageWithSender,
} from "@/lib/services";
import { formatDateSeparator, formatTime, isSameDay } from "@/lib/date-formatter";
import { getSystemDisplayText, isSystemMessage, parseExpenseId } from "@/lib/message-utils";
import { friendlyError } from "@/lib/friendly-error";
import { ExpenseCard } from "@/components/expense-card";
import { MemoryBanner } from "@/components/memory-banner";
import { ListSkeleton } from "@/components/ui/loader";

const SplitExpenseModal = lazy(() =>
  import("@/components/split-expense-modal").then((m) => ({ default: m.SplitExpenseModal })),
);
const ReportModal = lazy(() =>
  import("@/components/report-modal").then((m) => ({ default: m.ReportModal })),
);
const ManageRequestsModal = lazy(() =>
  import("@/components/manage-requests-modal").then((m) => ({ default: m.ManageRequestsModal })),
);
const RateSquadModal = lazy(() =>
  import("@/components/rate-squad-modal").then((m) => ({ default: m.RateSquadModal })),
);

export const Route = createFileRoute("/chat/$activityId")({
  head: () => ({ meta: [{ title: "Chat · tribeX" }] }),
  component: ChatPage,
});

type OptimisticMessage = MessageWithSender & {
  _localState?: "sending" | "failed";
  _clientKey?: string;
};

type ChatActivity = {
  id: string;
  host_id: string;
  title: string;
  category: string;
  location: string;
  date_time: string;
  latitude: number | null;
  longitude: number | null;
  is_online: boolean;
  meeting_link: string | null;
  host: {
    id: string;
    full_name: string | null;
    username: string | null;
    avatar_url: string | null;
  } | null;
};

function ChatPage() {
  const { activityId } = Route.useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [text, setText] = useState("");
  const [optimisticMsgs, setOptimisticMsgs] = useState<OptimisticMessage[]>([]);
  const [olderMessages, setOlderMessages] = useState<MessageWithSender[]>([]);
  const [hasMoreOlder, setHasMoreOlder] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const [splitOpen, setSplitOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    type: "activity" | "chat_message";
    id: string;
    title: string;
  } | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);
  const [meetingModalOpen, setMeetingModalOpen] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [showBlockConfirm, setShowBlockConfirm] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const didInitialScrollRef = useRef(false);

  const { data: activity, isLoading: isActivityLoading } = useQuery<ChatActivity | null>({
    queryKey: ["activity", activityId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("activities")
        .select(
          "id, title, category, location, date_time, host_id, latitude, longitude, is_online, host:profiles!activities_host_id_fkey(id, full_name, username, avatar_url)",
        )
        .eq("id", activityId)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const rawHost = Array.isArray(data.host) ? data.host[0] : data.host;
      let resolvedLink: string | null = null;
      if (data.is_online) {
        resolvedLink = await getMeetingLink(activityId).catch(() => null);
      }
      return {
        ...data,
        meeting_link: resolvedLink,
        host: rawHost ?? null,
      } as ChatActivity;
    },
  });

  const { data: attendees = [], refetch: refetchAttendees } = useQuery({
    queryKey: ["attendees", activityId],
    queryFn: () => listAttendees(activityId),
    enabled: !!user,
  });

  const {
    data: latestMessages = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["messages", activityId],
    queryFn: async () => {
      const rows = await listMessages(activityId, { limit: 40 });
      if (rows.length < 40) setHasMoreOlder(false);
      return rows;
    },
    enabled: !!user,
    refetchInterval: 10000,
  });

  // Reset pagination caches if route param changes
  useEffect(() => {
    setOlderMessages([]);
    setOptimisticMsgs([]);
    setHasMoreOlder(true);
    didInitialScrollRef.current = false;
  }, [activityId]);

  // Realtime WebSocket subscription for messages, expenses, and expense shares (matching Flutter ChatState)
  useEffect(() => {
    if (!activityId) return;
    const channel = supabase
      .channel(`chat-realtime:${activityId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `activity_id=eq.${activityId}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: ["messages", activityId] });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "expenses",
          filter: `activity_id=eq.${activityId}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: ["expense"] });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "expense_shares",
        },
        () => {
          qc.invalidateQueries({ queryKey: ["expense"] });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activityId, qc]);

  const blockMut = useMutation({
    mutationFn: (targetId: string) => blockUser(targetId),
    onSuccess: () => {
      toast.success("Host blocked");
      qc.invalidateQueries({ queryKey: ["blocked-ids", user?.id] });
      qc.invalidateQueries({ queryKey: ["activities"] });
      navigate({ to: "/" });
    },
    onError: (e: Error) => toast.error(friendlyError(e)),
  });

  const combinedMessages = useMemo<OptimisticMessage[]>(() => {
    const seenIds = new Set<string>();
    const merged: OptimisticMessage[] = [];
    for (const m of olderMessages) {
      if (!seenIds.has(m.id)) {
        seenIds.add(m.id);
        merged.push(m);
      }
    }
    for (const m of latestMessages) {
      if (!seenIds.has(m.id)) {
        seenIds.add(m.id);
        merged.push(m);
      }
    }
    for (const opt of optimisticMsgs) {
      const alreadyPersisted = merged.some(
        (m) =>
          m.sender_id === opt.sender_id &&
          m.text === opt.text &&
          Math.abs(new Date(m.created_at).getTime() - new Date(opt.created_at).getTime()) < 15_000,
      );
      if (!alreadyPersisted) {
        merged.push(opt);
      }
    }
    return merged;
  }, [olderMessages, latestMessages, optimisticMsgs]);

  useEffect(() => {
    if (combinedMessages.length === 0) return;
    bottomRef.current?.scrollIntoView({
      behavior: didInitialScrollRef.current ? "smooth" : "auto",
    });
    didInitialScrollRef.current = true;
  }, [combinedMessages.length]);

  async function handleLoadOlder() {
    if (loadingOlder || !hasMoreOlder) return;
    const oldest = combinedMessages[0];
    if (!oldest) return;
    setLoadingOlder(true);
    try {
      const batch = await listMessages(activityId, { limit: 40, before: oldest.created_at });
      if (batch.length < 40) setHasMoreOlder(false);
      if (batch.length > 0) {
        setOlderMessages((prev) => [...batch, ...prev]);
      }
    } catch (err) {
      toast.error(friendlyError(err, "Couldn't load earlier messages"));
    } finally {
      setLoadingOlder(false);
    }
  }

  const canPost = !!user && !!activity;
  const hostName = activity?.host?.full_name || activity?.host?.username || "Host";
  const isHost = !!user && !!activity && activity.host_id === user.id;
  const isVirtual = !!activity?.is_online;
  const myRequest = useMemo(
    () => (user ? attendees.find((r) => r.user_id === user.id) : undefined),
    [attendees, user],
  );
  const isMember = isHost || !!myRequest;
  const hasEventStarted = !!activity && new Date(activity.date_time).getTime() < Date.now();

  function handleBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      window.history.back();
    } else {
      navigate({ to: "/messages" });
    }
  }

  async function submitMessageText(trimmed: string, existingClientKey?: string) {
    if (!trimmed || !canPost || !user) return;
    const clientKey =
      existingClientKey ?? `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();

    if (existingClientKey) {
      setOptimisticMsgs((prev) =>
        prev.map((m) =>
          m._clientKey === existingClientKey ? { ...m, _localState: "sending" } : m,
        ),
      );
    } else {
      setText("");
      setOptimisticMsgs((prev) => [
        ...prev,
        {
          id: clientKey,
          _clientKey: clientKey,
          _localState: "sending",
          activity_id: activityId,
          sender_id: user.id,
          text: trimmed,
          created_at: nowIso,
          sender: null,
        },
      ]);
    }

    try {
      await sendMessage(activityId, trimmed);
      setOptimisticMsgs((prev) => prev.filter((m) => m._clientKey !== clientKey));
      await qc.invalidateQueries({ queryKey: ["messages", activityId] });
    } catch (err) {
      setOptimisticMsgs((prev) =>
        prev.map((m) => (m._clientKey === clientKey ? { ...m, _localState: "failed" } : m)),
      );
      toast.error(friendlyError(err, "Couldn't send message"));
    }
  }

  function onSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    void submitMessageText(trimmed);
  }

  if (loading) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 pt-6">
        <ListSkeleton count={4} variant="row" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-in mx-auto flex w-full max-w-md flex-col items-start gap-4 px-5 pt-10">
        <h1 className="text-2xl font-bold tracking-tight">Sign in to chat</h1>
        <p className="text-sm text-muted-foreground">
          You need an account to message hosts and squads.
        </p>
        <button
          type="button"
          onClick={() => navigate({ to: "/auth" })}
          className="rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
        >
          Sign in
        </button>
      </div>
    );
  }

  return (
    <div className="page-in mx-auto flex h-dvh w-full max-w-3xl flex-col border-x border-border/30 bg-background">
      <header className="flex shrink-0 items-center gap-2.5 border-b border-border/60 bg-background/95 px-3 py-2.5 backdrop-blur sm:px-4">
        <button
          type="button"
          onClick={handleBack}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition hover:bg-accent active:scale-95"
          aria-label="Back"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-lg">
          {activity ? emojiFor(activity.category) : "💬"}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h1 className="truncate text-sm font-bold">{activity?.title ?? "Chat"}</h1>
            {activity && (
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                  isVirtual ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
                }`}
              >
                {isVirtual ? "🌐 Virtual" : "📍 In-Person"}
              </span>
            )}
          </div>
          <p className="truncate text-[11px] text-muted-foreground">
            {isVirtual
              ? `Host · ${hostName}${activity?.date_time ? ` · ${formatTime(activity.date_time)}` : ""}`
              : `${activity?.location ?? ""} · Host: ${hostName}`}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isVirtual && (
            <button
              type="button"
              onClick={() => setMeetingModalOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary transition hover:bg-primary/20 active:scale-95"
              title="Meeting details"
              aria-label="Meeting details"
            >
              <Video className="h-4 w-4" />
            </button>
          )}
          {hasEventStarted && (
            <button
              type="button"
              onClick={() => setRateOpen(true)}
              className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-90 active:scale-95"
              title="Rate your squad"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Rate Squad</span>
            </button>
          )}
          {isHost && (
            <button
              type="button"
              onClick={() => setManageOpen(true)}
              className="flex items-center gap-1.5 rounded-full border border-border/60 bg-muted px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-accent active:scale-95"
              title="Manage Squad & Attendees"
            >
              <Users className="h-3.5 w-3.5 text-primary" />
              <span className="hidden sm:inline">Manage Squad</span>
            </button>
          )}
          {!isHost && activity?.host_id && (
            <>
              {myRequest && (
                <button
                  type="button"
                  onClick={() => setShowLeaveConfirm(true)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-border/60 bg-background text-muted-foreground transition hover:border-destructive/60 hover:text-destructive active:scale-95"
                  title="Leave plan"
                  aria-label="Leave plan"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setReportTarget({
                    type: "activity",
                    id: activityId,
                    title: activity.title,
                  })
                }
                className="flex h-8 w-8 items-center justify-center rounded-full border border-border/60 bg-background text-muted-foreground transition hover:border-destructive/60 hover:text-destructive active:scale-95"
                title="Report plan"
                aria-label="Report plan"
              >
                <Flag className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowBlockConfirm(true)}
                disabled={blockMut.isPending}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-border/60 bg-background text-muted-foreground transition hover:border-destructive/60 hover:text-destructive active:scale-95"
                title={`Block ${hostName}`}
                aria-label={`Block ${hostName}`}
              >
                <UserX className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {activity && (
          <CheckInPanel
            activity={activity}
            isHost={isHost}
            attendees={attendees}
            myRequest={myRequest}
            onChanged={() => refetchAttendees()}
          />
        )}

        {activity && isMember && (
          <MemoryBanner activity={activity} canUpload={isMember} userId={user?.id} />
        )}

        {isActivityLoading || isLoading ? (
          <div className="flex flex-col gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-2xl bg-card" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
            <p className="mb-2">{friendlyError(error, "Couldn't load messages.")}</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="rounded-full bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground"
            >
              Retry
            </button>
          </div>
        ) : combinedMessages.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-dashed border-border bg-card/40 p-6 text-center text-sm text-muted-foreground">
            No messages yet. Say hi to {hostName} 👋
          </div>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {hasMoreOlder && combinedMessages.length >= 40 && (
              <li className="flex justify-center py-2">
                <button
                  type="button"
                  onClick={handleLoadOlder}
                  disabled={loadingOlder}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-primary transition hover:border-primary/50 disabled:opacity-50"
                >
                  {loadingOlder ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ArrowUp className="h-3.5 w-3.5" />
                  )}
                  Load earlier messages
                </button>
              </li>
            )}

            {combinedMessages.map((m, idx) => {
              const prev = idx > 0 ? combinedMessages[idx - 1] : null;
              const showDateDivider = !prev || !isSameDay(prev.created_at, m.created_at);
              const expId = parseExpenseId(m.text);
              const isSystem = !expId && isSystemMessage(m.text);

              const showSenderInfo =
                !m.sender_id ||
                m.sender_id === user?.id ||
                !prev ||
                showDateDivider ||
                isSystemMessage(prev.text) ||
                !!parseExpenseId(prev.text) ||
                prev.sender_id !== m.sender_id;

              return (
                <Fragment key={m.id}>
                  {showDateDivider && (
                    <li className="my-3 flex justify-center">
                      <span className="rounded-full border border-border/60 bg-muted px-3 py-1 text-[10px] font-bold text-muted-foreground">
                        {formatDateSeparator(m.created_at)}
                      </span>
                    </li>
                  )}

                  {expId ? (
                    <li className="my-1 flex justify-center">
                      <div className="w-full max-w-sm">
                        <ExpenseCard expenseId={expId} currentUserId={user?.id} />
                      </div>
                    </li>
                  ) : isSystem ? (
                    <li className="my-1.5 flex justify-center px-4">
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-border/50 bg-muted/80 px-3.5 py-1.5 text-[11px] font-medium text-muted-foreground">
                        <Info className="h-3 w-3 shrink-0" />
                        <span>{getSystemDisplayText(m.text)}</span>
                      </div>
                    </li>
                  ) : (
                    <MessageBubble
                      m={m}
                      mine={m.sender_id === user?.id}
                      showSenderInfo={showSenderInfo}
                      onRetry={
                        m._localState === "failed" && m._clientKey
                          ? () => void submitMessageText(m.text, m._clientKey)
                          : undefined
                      }
                      onReport={
                        m.sender_id !== user?.id
                          ? () =>
                              setReportTarget({
                                type: "chat_message",
                                id: m.id,
                                title: m.text.slice(0, 80),
                              })
                          : undefined
                      }
                    />
                  )}
                </Fragment>
              );
            })}
            <div ref={bottomRef} />
          </ul>
        )}
      </div>

      <form
        onSubmit={onSend}
        className="relative flex shrink-0 items-center gap-2 border-t border-border/60 bg-background px-4 py-3"
      >
        {attachOpen && (
          <>
            <button
              type="button"
              aria-label="Close attach menu"
              onClick={() => setAttachOpen(false)}
              className="fixed inset-0 z-30 cursor-default bg-transparent"
            />
            <div className="absolute bottom-full left-3 z-40 mb-2 w-56 overflow-hidden rounded-2xl border border-border/60 bg-popover shadow-xl">
              <button
                type="button"
                onClick={() => {
                  setAttachOpen(false);
                  setSplitOpen(true);
                }}
                className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition hover:bg-accent"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
                  <IndianRupee className="h-4 w-4" />
                </span>
                <span>
                  <span className="block font-semibold">Split expense</span>
                  <span className="block text-[11px] text-muted-foreground">
                    Post a bill with UPI split
                  </span>
                </span>
              </button>
            </div>
          </>
        )}

        <button
          type="button"
          onClick={() => setAttachOpen((v) => !v)}
          disabled={!canPost}
          title="Add"
          aria-label="Add attachment"
          aria-expanded={attachOpen}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border/60 bg-card text-foreground transition hover:bg-accent active:scale-95 disabled:opacity-50 ${
            attachOpen ? "rotate-45" : ""
          }`}
        >
          <Plus className="h-5 w-5" />
        </button>

        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={canPost ? `Message ${hostName}…` : "Join this plan to chat"}
          maxLength={1000}
          disabled={!canPost}
          className="flex-1 rounded-full border border-border/60 bg-card px-4 py-3 text-sm outline-none transition focus:border-primary disabled:opacity-60"
        />

        <button
          type="submit"
          disabled={!canPost || !text.trim()}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition hover:scale-105 active:scale-95 disabled:opacity-50 disabled:hover:scale-100"
          aria-label="Send"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {/* Virtual Meeting Details Modal */}
      {meetingModalOpen &&
        activity &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99998] bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setMeetingModalOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="fixed left-1/2 top-1/2 z-[99999] w-[90vw] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-border bg-card p-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                    <Video className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold">Virtual Meeting Link</h3>
                    <p className="text-xs text-muted-foreground">Host: {hostName} · Online Event</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMeetingModalOpen(false)}
                  className="rounded-full p-1 text-muted-foreground hover:bg-accent"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {activity.meeting_link?.trim() ? (
                <div className="mt-4 flex flex-col gap-3">
                  <div className="rounded-xl border border-border bg-background p-3 text-xs font-semibold text-primary break-all select-all">
                    {activity.meeting_link}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        window.open(activity.meeting_link!, "_blank", "noopener,noreferrer");
                        setMeetingModalOpen(false);
                      }}
                      className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                    >
                      Join Meeting
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(activity.meeting_link!);
                        setMeetingModalOpen(false);
                        toast.success("Meeting link copied to clipboard!");
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-4 py-2.5 text-xs font-semibold"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 rounded-xl bg-muted p-4 text-xs leading-relaxed text-muted-foreground">
                  The host has not posted the meeting link yet, or access is still pending. Ask
                  directly in this squad chat!
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}

      <Suspense fallback={null}>
        {splitOpen && (
          <SplitExpenseModal
            activityId={activityId}
            open
            onOpenChange={setSplitOpen}
            currentUserId={user?.id}
          />
        )}
        {reportTarget && (
          <ReportModal
            open
            onClose={() => setReportTarget(null)}
            targetType={reportTarget.type}
            targetId={reportTarget.id}
            targetTitle={reportTarget.title}
          />
        )}
        {manageOpen && (
          <ManageRequestsModal
            activityId={activityId}
            activityTitle={activity?.title}
            open
            onClose={() => {
              setManageOpen(false);
              refetchAttendees();
            }}
          />
        )}
        {rateOpen && (
          <RateSquadModal
            open
            onClose={() => setRateOpen(false)}
            planId={activityId}
            planTitle={activity?.title}
            hostId={activity?.host_id ?? null}
            viewerId={user?.id ?? null}
          />
        )}
      </Suspense>

      {showLeaveConfirm &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99998] bg-black/80 p-4 backdrop-blur-sm"
            onClick={() => !isLeaving && setShowLeaveConfirm(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="fixed left-1/2 top-1/2 z-[99999] w-[90vw] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border/60 bg-background p-6 shadow-2xl"
            >
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/15 text-destructive">
                  <LogOut className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold text-foreground">Leave this plan?</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  You will be removed from this plan and will lose access to the squad chat.
                </p>
              </div>
              <div className="mt-6 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={isLeaving}
                  onClick={async () => {
                    setIsLeaving(true);
                    try {
                      await leaveActivity(activityId);
                      toast.success("You left the plan");
                      qc.invalidateQueries({ queryKey: ["user-activities", user?.id] });
                      qc.invalidateQueries({ queryKey: ["activities"] });
                      navigate({ to: "/messages" });
                    } catch (err) {
                      toast.error(friendlyError(err, "Couldn't leave plan"));
                      setIsLeaving(false);
                      setShowLeaveConfirm(false);
                    }
                  }}
                  className="w-full rounded-full bg-destructive py-2.5 text-sm font-semibold text-destructive-foreground transition hover:opacity-90 active:scale-95 disabled:opacity-50"
                >
                  {isLeaving ? "Leaving…" : "Yes, Leave Plan"}
                </button>
                <button
                  type="button"
                  disabled={isLeaving}
                  onClick={() => setShowLeaveConfirm(false)}
                  className="w-full rounded-full border border-border/60 py-2.5 text-sm font-semibold transition hover:bg-accent"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {showBlockConfirm &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99998] bg-black/80 p-4 backdrop-blur-sm"
            onClick={() => !blockMut.isPending && setShowBlockConfirm(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="fixed left-1/2 top-1/2 z-[99999] w-[90vw] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border/60 bg-background p-6 shadow-2xl"
            >
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/15 text-destructive">
                  <ShieldAlert className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold text-foreground">Block {hostName}?</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  You won&apos;t see their events or messages anymore. You can unblock them anytime
                  from Settings.
                </p>
              </div>
              <div className="mt-6 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={blockMut.isPending}
                  onClick={() => {
                    if (activity?.host_id) {
                      blockMut.mutate(activity.host_id);
                    }
                  }}
                  className="w-full rounded-full bg-destructive py-2.5 text-sm font-semibold text-destructive-foreground transition hover:opacity-90 active:scale-95 disabled:opacity-50"
                >
                  {blockMut.isPending ? "Blocking…" : `Yes, Block ${hostName}`}
                </button>
                <button
                  type="button"
                  disabled={blockMut.isPending}
                  onClick={() => setShowBlockConfirm(false)}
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

function MessageBubble({
  m,
  mine,
  showSenderInfo,
  onReport,
  onRetry,
}: {
  m: OptimisticMessage;
  mine: boolean;
  showSenderInfo: boolean;
  onReport?: () => void;
  onRetry?: () => void;
}) {
  const time = formatTime(m.created_at);
  const rawName = m.sender?.full_name?.trim();
  const rawUname = m.sender?.username?.trim();
  const isGeneric =
    !rawName ||
    ["user", "squad member", "squad mate", "unknown user"].includes(rawName.toLowerCase());
  const senderName = !isGeneric ? rawName : rawUname ? `@${rawUname}` : mine ? "You" : "Member";
  const avatarUrl = m.sender?.avatar_url;
  const initial = (senderName.replace(/^@/, "") || "U")[0]?.toUpperCase() ?? "U";

  return (
    <li
      className={`group flex items-end gap-2 ${mine ? "justify-end" : "justify-start"} ${
        showSenderInfo ? "mt-1.5" : "mt-0.5"
      }`}
    >
      {!mine &&
        (showSenderInfo ? (
          <div className="mb-0.5 flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-[10px] font-bold text-primary">
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              initial
            )}
          </div>
        ) : (
          <div className="w-7 shrink-0" />
        ))}

      <div
        className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm shadow-xs ${
          mine
            ? m._localState === "failed"
              ? "rounded-br-xs border border-destructive/40 bg-destructive text-destructive-foreground"
              : "rounded-br-xs bg-primary text-primary-foreground"
            : "rounded-bl-xs border border-border/60 bg-card text-foreground"
        }`}
      >
        {!mine && showSenderInfo && (
          <p className="mb-0.5 text-[11px] font-bold text-primary">{senderName}</p>
        )}
        <p className="whitespace-pre-wrap break-words text-[13px] leading-snug">{m.text}</p>
        <div className="mt-1 flex items-center justify-end gap-2">
          <span
            className={`text-[10px] ${mine ? "text-primary-foreground/75" : "text-muted-foreground"}`}
          >
            {time}
          </span>
          {mine && m._localState === "sending" && (
            <Loader2 className="h-3 w-3 animate-spin text-primary-foreground/80" />
          )}
          {mine && m._localState === "failed" && onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 text-[10px] font-bold underline"
            >
              <RefreshCw className="h-2.5 w-2.5" /> Retry
            </button>
          )}
        </div>
      </div>

      {!mine && onReport && (
        <button
          type="button"
          onClick={onReport}
          aria-label="Report message"
          title="Report message"
          className="mb-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground opacity-0 transition hover:bg-accent hover:text-destructive group-hover:opacity-100 focus:opacity-100 sm:group-focus-within:opacity-100"
        >
          <Flag className="h-3 w-3" />
        </button>
      )}
    </li>
  );
}

function CheckInPanel({
  activity,
  isHost,
  attendees,
  myRequest,
  onChanged,
}: {
  activity: ChatActivity;
  isHost: boolean;
  attendees: JoinRequestWithUser[];
  myRequest: JoinRequestWithUser | undefined;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [busyNoShow, setBusyNoShow] = useState<string | null>(null);

  // Virtual Meeting Hub (matching Flutter CheckInPanel._buildVirtualMeetingPanel)
  if (activity.is_online) {
    const platformLabel =
      activity.location.trim() && activity.location.trim() !== "Online"
        ? activity.location.trim()
        : "Online Video Call";

    async function handleOpenVirtual() {
      const link =
        activity.meeting_link?.trim() || (await getMeetingLink(activity.id).catch(() => null));
      if (!link) {
        toast.error("Meeting link will be shared by host shortly.");
        return;
      }
      if (/^https?:\/\//i.test(link)) {
        window.open(link, "_blank", "noopener,noreferrer");
      } else {
        await navigator.clipboard.writeText(link);
        toast.success(`Meeting link copied: ${link}`);
      }
    }

    async function handleCopyVirtual() {
      const link =
        activity.meeting_link?.trim() || (await getMeetingLink(activity.id).catch(() => null));
      if (!link) {
        toast.error("No meeting link available yet");
        return;
      }
      await navigator.clipboard.writeText(link);
      toast.success("Link copied to clipboard!");
    }

    return (
      <div className="mb-3 rounded-2xl border border-border/60 bg-card p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
              <Video className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-400">
                Virtual Meeting Hub
              </p>
              <p className="truncate text-xs font-bold text-foreground">{platformLabel}</p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[9px] font-extrabold tracking-wider text-emerald-600 dark:text-emerald-400">
            ONLINE
          </span>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={handleOpenVirtual}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 active:scale-[0.99]"
          >
            <Video className="h-3.5 w-3.5" /> Join Meeting
          </button>
          <button
            type="button"
            onClick={handleCopyVirtual}
            className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-accent"
          >
            <Copy className="h-3.5 w-3.5" /> Copy
          </button>
        </div>

        <p className="mt-2.5 flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
          <Users className="h-3.5 w-3.5" />
          Squad Members ({attendees.length + 1})
        </p>
      </div>
    );
  }

  const hasPin = activity.latitude !== null && activity.longitude !== null;
  const start = new Date(activity.date_time).getTime();
  const now = Date.now();
  const inWindow = now >= start - 2 * 60 * 60 * 1000 && now <= start + 6 * 60 * 60 * 1000;
  const canCheckIn =
    hasPin && inWindow && !isHost && !!myRequest && !myRequest.checked_in_at && !myRequest.no_show;
  const alreadyCheckedIn = !isHost && !!myRequest?.checked_in_at;

  async function handleCheckIn() {
    setBusy(true);
    try {
      const res = await checkInActivity(activity.id);
      if (res.status === "checked_in") {
        toast.success(`✅ Checked in · ${Math.round(res.distance_m)} m from venue`);
        onChanged();
      } else if (res.status === "already") {
        toast.info("You're already checked in for this plan.");
      } else if (res.status === "too_far") {
        toast.error(
          `Too far — you're ${Math.round(res.distance_m)} m from the venue (150 m limit).`,
        );
      }
    } catch (err) {
      toast.error(friendlyError(err, "Couldn't check you in"));
    } finally {
      setBusy(false);
    }
  }

  async function handleNoShow(reqId: string) {
    setBusyNoShow(reqId);
    try {
      await markNoShow(reqId);
      toast.success("Marked as no-show");
      onChanged();
    } catch (err) {
      toast.error(friendlyError(err, "Couldn't update attendee"));
    } finally {
      setBusyNoShow(null);
    }
  }

  if (!hasPin && !isHost) return null;

  return (
    <div className="mb-3 rounded-2xl border border-border/60 bg-card p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" /> Venue check-in
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {!hasPin
              ? "Host hasn't pinned the venue coordinates yet."
              : alreadyCheckedIn
                ? "You're verified as present. Enjoy the plan!"
                : inWindow
                  ? "Tap check-in when you arrive (must be within 150 m)."
                  : "Opens 2 hours before the plan starts."}
          </p>
        </div>
        {canCheckIn && !alreadyCheckedIn && (
          <button
            type="button"
            onClick={handleCheckIn}
            disabled={busy}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:scale-105 active:scale-95 disabled:opacity-50 disabled:hover:scale-100"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <MapPinned className="h-3.5 w-3.5" />
            )}
            {busy ? "Checking…" : "Check in"}
          </button>
        )}
        {alreadyCheckedIn && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-green-500/15 px-3 py-1.5 text-xs font-semibold text-green-600 dark:text-green-400">
            <CheckCircle2 className="h-3.5 w-3.5" /> Verified
          </span>
        )}
      </div>

      {isHost && attendees.length > 0 && (
        <div className="mt-3 flex flex-col gap-1.5 border-t border-border/60 pt-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Attendee roster
          </p>
          <ul className="flex flex-col gap-1.5">
            {attendees.map((r) => {
              const name = r.user?.full_name || r.user?.username || "Player";
              const verified = !!r.checked_in_at;
              const noShow = r.no_show;
              return (
                <li
                  key={r.id}
                  className="flex items-center gap-2 rounded-xl bg-background/60 px-2.5 py-1.5"
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-[10px] font-bold text-primary">
                    {r.user?.avatar_url ? (
                      <img src={r.user.avatar_url} alt="" className="h-full w-full object-cover" />
                    ) : (
                      name[0]?.toUpperCase()
                    )}
                  </div>
                  <span className="min-w-0 flex-1 truncate text-xs">{name}</span>
                  {verified ? (
                    <span className="flex items-center gap-1 rounded-full bg-green-500/15 px-2 py-0.5 text-[10px] font-semibold text-green-600 dark:text-green-400">
                      <CheckCircle2 className="h-3 w-3" /> Verified
                    </span>
                  ) : noShow ? (
                    <span className="flex items-center gap-1 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-600 dark:text-red-400">
                      <UserX className="h-3 w-3" /> No-show
                    </span>
                  ) : (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      Pending
                    </span>
                  )}
                  {!verified && !noShow && (
                    <button
                      type="button"
                      onClick={() => handleNoShow(r.id)}
                      disabled={busyNoShow === r.id}
                      title="Mark as no-show"
                      className="rounded-full border border-border/60 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground transition hover:border-red-500/60 hover:text-red-500 active:scale-95 disabled:opacity-50"
                    >
                      {busyNoShow === r.id ? "…" : "No-show"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
