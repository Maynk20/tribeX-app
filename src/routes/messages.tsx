import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ListSkeleton } from "../components/ui/loader";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { MessageCircle, Search, SearchX, X } from "lucide-react";
import { emojiFor, listUserChatsWithPreview, type UserChatSummary } from "@/lib/services";
import { formatChatDate } from "@/lib/date-formatter";
import { getSystemDisplayText, isSystemMessage, parseExpenseId } from "@/lib/message-utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/messages")({
  head: () => ({
    meta: [
      { title: "Messages · tribeX" },
      { name: "description", content: "Chat with your squads and plan hosts." },
    ],
  }),
  component: Messages,
});

function formatLastPreview(chat: UserChatSummary, currentUserId: string): string {
  const m = chat.lastMessage;
  if (!m) {
    return chat.is_online ? "🌐 Virtual Event" : `📍 ${chat.location}`;
  }
  if (isSystemMessage(m.text)) {
    return `📢 ${getSystemDisplayText(m.text)}`;
  }
  if (parseExpenseId(m.text)) {
    return "💰 Split expense request";
  }
  const sFullName = m.sender?.full_name?.trim() ?? "";
  const sUname = m.sender?.username?.trim() ?? "";
  const isGeneric =
    !sFullName ||
    ["user", "squad member", "squad mate", "unknown user"].includes(sFullName.toLowerCase());
  const senderName = !isGeneric ? sFullName : sUname || "Member";
  return m.sender_id === currentUserId ? `You: ${m.text}` : `${senderName}: ${m.text}`;
}

function Messages() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [q, setQ] = useState("");

  const {
    data: chats = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["chats-preview", user?.id],
    queryFn: () => listUserChatsWithPreview(user!.id),
    enabled: !!user,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    if (!user?.id) return;
    const ch = supabase
      .channel(`inbox-messages:${user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => {
        qc.invalidateQueries({ queryKey: ["chats-preview", user.id] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [qc, user?.id]);

  if (loading) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pt-6 sm:px-6">
        <ListSkeleton count={4} variant="row" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-in mx-auto flex w-full max-w-md flex-col items-start gap-4 px-5 pt-10">
        <h1 className="text-2xl font-bold tracking-tight">Your squad chats</h1>
        <p className="text-sm text-muted-foreground">
          Sign in to see messages from plans you host or joined.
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

  const trimmedQuery = q.trim().toLowerCase();
  const visibleChats = chats.filter((c) => {
    if (!trimmedQuery) return true;
    return (
      c.title.toLowerCase().includes(trimmedQuery) ||
      c.location.toLowerCase().includes(trimmedQuery) ||
      c.category.toLowerCase().includes(trimmedQuery) ||
      (c.lastMessage?.text.toLowerCase().includes(trimmedQuery) ?? false)
    );
  });

  return (
    <div className="page-in mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pt-6 pb-8 sm:px-6">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Inbox
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Messages</h1>
      </header>

      <label className="flex h-12 items-center gap-2 rounded-2xl border border-border/60 bg-card px-4 transition focus-within:border-primary">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search squad chats"
          className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        {q.length > 0 && (
          <button
            type="button"
            onClick={() => setQ("")}
            aria-label="Clear search"
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </label>

      {isLoading ? (
        <ListSkeleton count={3} variant="row" />
      ) : error ? (
        <div className="rounded-3xl border border-destructive/30 bg-destructive/10 p-5 text-sm text-destructive">
          <p className="font-semibold">Couldn&apos;t load chats right now.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-3 rounded-full bg-destructive px-4 py-2 text-xs font-bold text-destructive-foreground"
          >
            Retry
          </button>
        </div>
      ) : visibleChats.length === 0 ? (
        trimmedQuery ? (
          <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border bg-card/40 px-6 py-10 text-center">
            <SearchX className="h-7 w-7 text-muted-foreground/60" />
            <div>
              <p className="text-sm font-semibold text-foreground">No matching chats</p>
              <p className="mt-1 text-xs text-muted-foreground">
                No squad chats match &quot;{q.trim()}&quot;. Try a different search term.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setQ("")}
              className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
            >
              Clear Search
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border bg-card/40 px-6 py-10 text-center">
            <MessageCircle className="h-7 w-7 text-muted-foreground/60" />
            <div>
              <p className="text-sm font-semibold text-foreground">No squad chats yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Join an upcoming activity or create your own to chat and coordinate with your squad.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => navigate({ to: "/" })}
                className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
              >
                Explore Plans
              </button>
              <button
                type="button"
                onClick={() => navigate({ to: "/create" })}
                className="rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground"
              >
                Create a Plan
              </button>
            </div>
          </div>
        )
      ) : (
        <ul className="flex flex-col">
          {visibleChats.map((c) => {
            const displayTime = c.lastMessage?.created_at ?? c.date_time;
            const previewText = formatLastPreview(c, user!.id);
            const hasHostAvatar = !!c.host?.avatar_url;

            return (
              <li key={c.id}>
                <Link
                  to="/chat/$activityId"
                  params={{ activityId: c.id }}
                  className="flex items-center gap-3.5 rounded-2xl border-b border-border/50 px-1 py-3 transition hover:bg-accent/40 active:scale-[0.99] last:border-b-0"
                >
                  {hasHostAvatar ? (
                    <img
                      src={c.host!.avatar_url!}
                      alt=""
                      className="h-12 w-12 shrink-0 rounded-full object-cover ring-1 ring-border/60"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-muted text-xl">
                      {emojiFor(c.category)}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <h3 className="truncate text-sm font-semibold text-foreground">
                          {c.title}
                        </h3>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                            c.is_online
                              ? "bg-primary/15 text-primary"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {c.is_online ? "Virtual" : "In-Person"}
                        </span>
                      </div>
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {formatChatDate(displayTime)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{previewText}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
