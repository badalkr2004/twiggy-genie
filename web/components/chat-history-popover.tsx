"use client";

import { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  History,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { ConversationSummary } from "@/lib/api";

interface ChatHistoryPopoverProps {
  history: ConversationSummary[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => Promise<void>;
  onNewChat: () => void;
}

type GroupLabel = "Today" | "Yesterday" | "Previous 7 days" | "Older";
const GROUP_ORDER: GroupLabel[] = [
  "Today",
  "Yesterday",
  "Previous 7 days",
  "Older",
];

function getGroupLabel(iso: string): GroupLabel {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Older";
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  const diffDays = Math.floor(
    (startOfToday.getTime() - startOfDate.getTime()) / 86_400_000,
  );
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return "Previous 7 days";
  return "Older";
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "yesterday";
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function ChatHistoryPopover({
  history,
  activeId,
  onSelect,
  onDelete,
  onNewChat,
}: ChatHistoryPopoverProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? history.filter((c) => c.title.toLowerCase().includes(q))
      : history;

    const map = new Map<GroupLabel, ConversationSummary[]>();
    for (const item of filtered) {
      const label = getGroupLabel(item.updatedAt);
      const list = map.get(label) ?? [];
      list.push(item);
      map.set(label, list);
    }

    return GROUP_ORDER.filter((label) => (map.get(label)?.length ?? 0) > 0).map(
      (label) => ({ label, items: map.get(label)! }),
    );
  }, [history, query]);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setConfirmId(null);
      setQuery("");
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDelete(id);
      setConfirmId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors outline-none cursor-pointer ${
          open
            ? "border-primary bg-accent text-accent-foreground"
            : "border-border bg-card hover:bg-secondary"
        }`}
      >
        <History className="h-3.5 w-3.5" />
        <span>History</span>
        {history.length > 0 && (
          <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary/15 px-1 text-[10px] font-bold text-primary tabular-nums">
            {history.length}
          </span>
        )}
        <ChevronDown
          className={`h-3 w-3 opacity-70 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[310px] sm:w-[350px] p-0 rounded-2xl border border-border bg-card shadow-xl gap-0 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-border/60 bg-background/50">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold tracking-tight">
              Past chats
            </span>
            {history.length > 0 && (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-muted-foreground tabular-nums">
                {history.length}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              onNewChat();
              setOpen(false);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary/20 transition-colors cursor-pointer"
          >
            <Plus className="h-3 w-3" />
            New chat
          </button>
        </div>

        {/* Search */}
        {history.length > 0 && (
          <div className="px-3 py-2 border-b border-border/50">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search past chats…"
                className="w-full rounded-full border border-border bg-background/70 py-1.5 pl-8 pr-7 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 rounded-full p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Conversation List */}
        <div className="max-h-[320px] overflow-y-auto p-2 space-y-3">
          {history.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
              <span className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
                <MessageSquare className="h-5 w-5" />
              </span>
              <p className="text-xs font-bold">No past chats yet</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Start asking Genie and your conversations will appear here.
              </p>
            </div>
          ) : grouped.length === 0 ? (
            <div className="py-7 px-4 text-center">
              <p className="text-xs font-semibold text-muted-foreground">
                No chats match &ldquo;{query.trim()}&rdquo;
              </p>
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.label} className="space-y-1">
                <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((chat) => {
                    const isActive = chat.id === activeId;
                    const isConfirming = confirmId === chat.id;
                    const isDeleting = deletingId === chat.id;

                    return (
                      <div
                        key={chat.id}
                        className={`group relative flex items-center gap-2 rounded-xl px-2 py-1.5 transition-colors ${
                          isConfirming
                            ? "bg-destructive/10 ring-1 ring-destructive/25"
                            : isActive
                              ? "bg-accent/80 text-accent-foreground"
                              : "hover:bg-secondary/80"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (isConfirming || isDeleting) return;
                            onSelect(chat.id);
                            setOpen(false);
                          }}
                          className="flex flex-1 min-w-0 items-center gap-2.5 text-left py-0.5 cursor-pointer"
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                              isActive
                                ? "bg-primary text-primary-foreground shadow-sm"
                                : "bg-background text-muted-foreground ring-1 ring-border/70"
                            }`}
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-xs truncate ${
                                isActive ? "font-bold" : "font-semibold"
                              }`}
                            >
                              {chat.title}
                            </p>
                            <p className="text-[10px] text-muted-foreground tabular-nums">
                              {isConfirming
                                ? "Delete this chat?"
                                : formatRelativeTime(chat.updatedAt)}
                            </p>
                          </div>
                        </button>

                        {isConfirming ? (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => handleConfirmDelete(chat.id)}
                              aria-label="Confirm delete"
                              className="inline-flex h-6 items-center gap-1 rounded-full bg-destructive px-2 text-[10px] font-bold text-destructive-foreground hover:opacity-90 disabled:opacity-60 transition cursor-pointer"
                            >
                              {isDeleting ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Check className="h-3 w-3" />
                              )}
                              <span>Delete</span>
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmId(null)}
                              aria-label="Cancel delete"
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-background text-muted-foreground hover:text-foreground ring-1 ring-border/70 transition cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmId(chat.id);
                            }}
                            aria-label={`Delete ${chat.title}`}
                            title="Delete chat"
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground opacity-60 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 hover:bg-destructive/15 hover:text-destructive transition-all cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
