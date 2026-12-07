"use client";

import * as React from "react";
import { cn, relativeTime } from "./utils";
import { Button } from "./button";

/**
 * Shared conversation surface.
 *
 * Used by both the member-facing website and the specialist's admin panel so the
 * two sides cannot drift apart in behaviour or in what they disclose. The privacy
 * notice is part of the component rather than each caller's responsibility: chat
 * here is readable by moderators, and a caller must not be able to omit that.
 */

export interface ChatMessageView {
  id: string;
  body: string;
  senderName: string;
  mine: boolean;
  createdAt: string;
  /** Marks a message that was appended optimistically and not yet confirmed. */
  pending?: boolean;
}

export function MessageBubble({ message }: { message: ChatMessageView }) {
  return (
    <div className={cn("flex w-full", message.mine ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[min(34rem,85%)] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm",
          message.mine
            ? "rounded-br-md bg-aura-primary text-primary-foreground"
            : "rounded-bl-md border border-border bg-card text-foreground",
          message.pending && "opacity-60",
        )}
      >
        {!message.mine && (
          <p className="mb-1 text-[11px] font-semibold opacity-70">{message.senderName}</p>
        )}
        {/* Plain text, never HTML: a message is user input and must not render markup. */}
        <p className="whitespace-pre-wrap break-words">{message.body}</p>
        <p
          className={cn(
            "mt-1.5 text-[10px]",
            message.mine ? "text-primary-foreground/70" : "text-muted-foreground",
          )}
        >
          {relativeTime(message.createdAt)}
          {message.pending ? " · sending" : ""}
        </p>
      </div>
    </div>
  );
}

export function ChatComposer({
  onSend,
  disabled,
  disabledReason,
  placeholder = "Write a message…",
  busy,
}: {
  onSend: (body: string) => void | Promise<void>;
  disabled?: boolean;
  disabledReason?: string;
  placeholder?: string;
  busy?: boolean;
}) {
  const [value, setValue] = React.useState("");
  const canSend = value.trim().length > 0 && !disabled && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSend) return;
    const body = value.trim();
    setValue("");
    await onSend(body);
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex items-end gap-2">
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends, Shift+Enter makes a paragraph — the convention people
            // already expect from every chat app.
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void submit(e);
            }
          }}
          disabled={disabled}
          placeholder={disabled ? (disabledReason ?? "Messaging is closed") : placeholder}
          rows={2}
          maxLength={2000}
          aria-label="Message"
          className="aura-input min-h-[3rem] flex-1 resize-none disabled:cursor-not-allowed disabled:opacity-60"
        />
        <Button type="submit" disabled={!canSend} loading={busy} className="shrink-0">
          Send
        </Button>
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          You, your specialist and AuraCare&apos;s safeguarding team can see this conversation.
        </p>
        <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
          {value.length}/2000
        </span>
      </div>
      {disabled && disabledReason && (
        <p className="text-[11px] text-muted-foreground" role="status">
          {disabledReason}
        </p>
      )}
    </form>
  );
}

/**
 * Auto-scroll helper.
 *
 * Only follows new messages when the reader is already near the bottom: yanking
 * the viewport while someone is reading back through a conversation is worse
 * than missing a message they can scroll to.
 */
export function useStickToBottom(dependency: unknown) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const stick = React.useRef(true);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => {
      const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
      stick.current = distance < 120;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  React.useEffect(() => {
    const el = ref.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [dependency]);

  return ref;
}

export function ThreadHeader({
  counterpartName,
  sessionAt,
  closed,
  closesAt,
}: {
  counterpartName: string;
  sessionAt?: string;
  closed?: boolean;
  closesAt?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
      <div>
        <h2 className="font-display text-lg font-semibold text-foreground">{counterpartName}</h2>
        {sessionAt && (
          <p className="text-xs text-muted-foreground">
            Session {new Date(sessionAt).toLocaleString()}
          </p>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground">
        {closed
          ? "This conversation is closed"
          : closesAt
            ? `Closes ${new Date(closesAt).toLocaleDateString()}`
            : ""}
      </p>
    </div>
  );
}
