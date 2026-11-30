import { Bell, Megaphone, Send } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { useData } from "../lib/data";
import { playAnnouncementSound } from "../lib/notification-sounds";
import { loadStoredChoice, saveStoredChoice } from "../lib/stored-choice";
import {
  announcementKindLabels,
  announcementKinds,
  type Announcement,
  type AnnouncementKind,
} from "../types";
import { Sheet } from "./Sheet";

const SEEN_KEY = "barmisaki-notices-seen";
const timeOf = (value: string) =>
  new Date(value).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" });

/** Bell button with today's announcements, a composer for staff, and a toast for new arrivals. */
export const NoticeCenter = () => {
  const { announcements, serviceDayStart, isStaff, profile, sendAnnouncement } = useData();
  const [open, setOpen] = useState(false);
  const [lastSeen, setLastSeen] = useState(() => Number(loadStoredChoice(SEEN_KEY, (value) => /^\d+$/.test(value)) || 0));
  const [kind, setKind] = useState<AnnouncementKind>("notice");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [toast, setToast] = useState<Announcement | null>(null);
  // Only events after this screen opened count as new; set once after mount.
  const mountedAt = useRef(Number.POSITIVE_INFINITY);
  const shown = useRef(new Set<string>());

  const today = useMemo(
    () =>
      announcements
        .filter((item) => Date.parse(item.createdAt) >= serviceDayStart)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [announcements, serviceDayStart],
  );
  const unread = today.filter((item) => Date.parse(item.createdAt) > lastSeen).length;

  useEffect(() => {
    mountedAt.current = Date.now();
  }, []);

  useEffect(() => {
    const fresh = announcements.find(
      (item) => !shown.current.has(item.id) && Date.parse(item.createdAt) >= mountedAt.current,
    );
    announcements.forEach((item) => shown.current.add(item.id));
    if (!fresh) return;
    setToast(fresh);
    playAnnouncementSound();
  }, [announcements]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 8000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const markSeen = () => {
    const now = Date.now();
    setLastSeen(now);
    saveStoredChoice(SEEN_KEY, String(now));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !message.trim()) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await sendAnnouncement(kind, message.trim());
      setMessage("");
      setFeedback("送信しました。全員の画面に表示されます。");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "送信できませんでした。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="icon-btn"
        aria-label={`お知らせ（未読 ${unread}件）`}
        onClick={() => {
          setOpen(true);
          markSeen();
        }}
      >
        <Bell />
        {unread > 0 && <b className="count-dot">{unread}</b>}
      </button>
      {open && (
        <Sheet
          title="お知らせ"
          side="right"
          onClose={() => {
            setOpen(false);
            markSeen();
          }}
        >
          {isStaff && profile && (
            <form className="composer" onSubmit={(event) => void submit(event)}>
              <div className="segmented" role="group" aria-label="お知らせの種類">
                {announcementKinds.map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={kind === value}
                    onClick={() => setKind(value)}
                  >
                    {announcementKindLabels[value]}
                  </button>
                ))}
              </div>
              <label className="field">
                <span className="sr-only">お知らせ内容</span>
                <textarea
                  aria-label="お知らせ内容"
                  value={message}
                  maxLength={300}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="全員に伝える内容"
                  style={{ minHeight: 72 }}
                />
              </label>
              <button
                type="submit"
                className={kind === "urgent" ? "btn btn-danger" : "btn btn-primary"}
                disabled={busy || !message.trim()}
              >
                <Send />
                {busy ? "送信中…" : "送信"}
              </button>
              {feedback && (
                <p className="notice" role="status">
                  {feedback}
                </p>
              )}
              {error && (
                <p className="form-errors" role="alert">
                  {error}
                </p>
              )}
            </form>
          )}
          {today.length ? (
            <ul className="notice-list">
              {today.map((item) => (
                <li key={item.id} className={`notice-item ${item.kind}`}>
                  <header>
                    <span className="notice-kind">{announcementKindLabels[item.kind]}</span>
                    <span>{item.creatorName}</span>
                    <span>{timeOf(item.createdAt)}</span>
                  </header>
                  <p>{item.message}</p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty">
              <Megaphone />
              <strong>今日のお知らせはまだありません</strong>
            </div>
          )}
        </Sheet>
      )}
      {toast && (
        <div className="toast-zone">
          <div className={`toast toast-${toast.kind}`} role={toast.kind === "urgent" ? "alert" : "status"}>
            <Megaphone />
            <span>
              {announcementKindLabels[toast.kind]}：{toast.message}
            </span>
          </div>
        </div>
      )}
    </>
  );
};
