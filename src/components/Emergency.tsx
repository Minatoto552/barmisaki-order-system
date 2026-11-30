import { BellRing, Check, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useData } from "../lib/data";
import { playEmergencySound } from "../lib/notification-sounds";
import { emergencyKindLabels, emergencyKinds, type EmergencyKind } from "../types";
import { Sheet } from "./Sheet";

const timeOf = (value: string) =>
  new Date(value).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" });

/** Header button that opens the emergency form. Sending takes two deliberate steps. */
export const EmergencyButton = () => {
  const { profile, emergencies, sendEmergency } = useData();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<EmergencyKind>("help");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const active = emergencies.filter((item) => item.status !== "resolved").length;

  const close = () => {
    setOpen(false);
    setSent(false);
    setError("");
    setMessage("");
    setKind("help");
  };

  const submit = async () => {
    if (busy) return;
    if (!profile) {
      setError("緊急通知を送るには、先にアカウントで名前を登録してください。");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await sendEmergency(kind, message.trim());
      setSent(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "送信できませんでした。もう一度お試しください。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="emergency-btn"
        aria-haspopup="dialog"
        aria-label={active ? `緊急（対応中 ${active}件）` : "緊急"}
        onClick={() => setOpen(true)}
      >
        <ShieldAlert />
        <span>緊急</span>
        {active > 0 && <b>{active}</b>}
      </button>
      {open && (
        <Sheet
          title="緊急通知"
          onClose={close}
          footer={
            sent ? (
              <button type="button" className="btn btn-primary" onClick={close}>
                閉じる
              </button>
            ) : (
              <>
                <button type="button" className="btn" onClick={close}>
                  やめる
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-lg"
                  disabled={busy}
                  onClick={() => void submit()}
                >
                  <BellRing />
                  {busy ? "送信中…" : "全員に通知する"}
                </button>
              </>
            )
          }
        >
          {sent ? (
            <div className="success" role="status">
              <span className="success-mark">
                <Check />
              </span>
              <strong>通知しました</strong>
              <p className="muted">スタッフの画面に表示されています。</p>
            </div>
          ) : (
            <>
              <p className="notice">送信すると、ログイン中の全員の画面に表示されます。</p>
              <div className="sheet-section">
                <h3>状況</h3>
                <div className="choice-grid">
                  {emergencyKinds.map((value) => (
                    <button
                      key={value}
                      type="button"
                      className="choice"
                      aria-pressed={kind === value}
                      onClick={() => setKind(value)}
                    >
                      {emergencyKindLabels[value]}
                    </button>
                  ))}
                </div>
              </div>
              <label className="field">
                補足（任意）
                <textarea
                  value={message}
                  maxLength={200}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="場所や様子など"
                  style={{ minHeight: 80 }}
                />
                <small>{message.length}/200</small>
              </label>
              {error && (
                <p className="form-errors" role="alert">
                  {error}
                </p>
              )}
            </>
          )}
        </Sheet>
      )}
    </>
  );
};

/** Pinned banner for unresolved emergencies. Staff can acknowledge and resolve here. */
export const EmergencyBanner = () => {
  const { emergencies, isStaff, updateEmergency } = useData();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  // Only events after this screen opened count as new; set once after mount.
  const mountedAt = useRef(Number.POSITIVE_INFINITY);
  const heard = useRef(new Set<string>());
  const active = emergencies.filter((item) => item.status !== "resolved");

  useEffect(() => {
    mountedAt.current = Date.now();
  }, []);

  useEffect(() => {
    emergencies.forEach((item) => {
      if (heard.current.has(item.id)) return;
      heard.current.add(item.id);
      if (item.status === "active" && Date.parse(item.createdAt) >= mountedAt.current) playEmergencySound();
    });
  }, [emergencies]);

  if (!active.length) return null;

  const advance = async (id: string, next: "acknowledged" | "resolved") => {
    setBusy(id);
    setError("");
    try {
      await updateEmergency(id, next);
    } catch {
      setError("更新できませんでした。もう一度お試しください。");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="alert-stack" aria-live="assertive">
      {active.slice(0, 3).map((item) => (
        <div key={item.id} className={`alert-banner is-${item.status}`} role="alert">
          <span className="alert-icon">
            <BellRing />
          </span>
          <div className="alert-copy">
            <strong>{emergencyKindLabels[item.kind]}</strong>
            <span>
              {item.creatorName}
              {item.message ? `：${item.message}` : ""}
            </span>
            <span className="alert-state">
              {timeOf(item.createdAt)}・{item.status === "active" ? "未対応" : "対応中"}
            </span>
          </div>
          {isStaff && (
            <button
              type="button"
              className={item.status === "active" ? "btn btn-danger" : "btn"}
              disabled={busy === item.id}
              onClick={() => void advance(item.id, item.status === "active" ? "acknowledged" : "resolved")}
            >
              <Check />
              {busy === item.id ? "更新中…" : item.status === "active" ? "対応する" : "解決済みにする"}
            </button>
          )}
        </div>
      ))}
      {error && (
        <p className="app-strip error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};
