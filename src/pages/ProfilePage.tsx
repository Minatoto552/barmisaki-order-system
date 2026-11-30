import { History, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { useData } from "../lib/data";
import { validateDisplayName } from "../lib/validation";

const initialOf = (name: string) => [...name.trim()][0] ?? "";

export const ProfilePage = () => {
  const { profile, recoverableProfiles, saveProfile, restoreProfile } = useData();
  const location = useLocation();
  const navigate = useNavigate();
  const notice = (location.state as { notice?: string } | null)?.notice;
  // Follow the loaded profile until the person starts typing.
  const [draft, setDraft] = useState<string | null>(null);
  const name = draft ?? profile?.displayName ?? "";
  const setName = setDraft;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = validateDisplayName(name);
    setSaved(false);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    const firstTime = !profile;
    try {
      await saveProfile(name.trim());
      if (firstTime && notice) navigate("/order");
      else setSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "保存できませんでした。");
    } finally {
      setBusy(false);
    }
  };

  const restore = async (id: string) => {
    const candidate = recoverableProfiles.find((item) => item.id === id);
    if (!candidate || busy) return;
    setBusy(true);
    setError("");
    try {
      await restoreProfile(candidate);
      setName(candidate.displayName);
      if (notice) navigate("/order");
      else setSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "引き継げませんでした。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <div className="page-bar">
        <h1 className="page-title">アカウント</h1>
      </div>
      {notice && !profile && (
        <p className="notice" role="status" style={{ marginBottom: 12 }}>
          {notice}
        </p>
      )}
      <div className="profile-layout">
        <section className="card" aria-label="プロフィール">
          <div className="identity">
            <span className="avatar">
              {profile?.iconUrl && !profile.iconUrl.startsWith("data:image/svg") ? (
                <img src={profile.iconUrl} alt="" />
              ) : name.trim() ? (
                initialOf(name)
              ) : (
                <UserRound />
              )}
            </span>
            <span>
              <strong>{profile?.displayName ?? "未登録"}</strong>
              <small>{profile ? "注文や通知にこの名前が表示されます" : "名前を登録すると注文できます"}</small>
            </span>
          </div>
          <form className="sheet-section" onSubmit={(event) => void submit(event)}>
            <label className="field">
              <span>
                表示名 <span className="required">必須</span>
              </span>
              <input
                autoComplete="nickname"
                value={name}
                maxLength={32}
                onChange={(event) => setName(event.target.value)}
                placeholder="VRChatでの名前"
              />
            </label>
            {error && (
              <p className="form-errors" role="alert">
                {error}
              </p>
            )}
            {saved && (
              <p className="notice" role="status">
                保存しました
              </p>
            )}
            <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
              {busy ? "保存中…" : profile ? "名前を変更" : "登録する"}
            </button>
          </form>
        </section>
        {!profile && recoverableProfiles.length > 0 && (
          <section className="card" aria-label="以前のアカウント">
            <h2>以前のアカウントを引き継ぐ</h2>
            <p>この端末で前に使っていた名前を選ぶと、そのまま続けて使えます。</p>
            <div className="restore-list">
              {recoverableProfiles.map((candidate) => (
                <button
                  key={candidate.id}
                  type="button"
                  className="restore-item"
                  disabled={busy}
                  onClick={() => void restore(candidate.id)}
                >
                  <span className="avatar small" aria-hidden="true">
                    {initialOf(candidate.displayName)}
                  </span>
                  {candidate.displayName}
                  <span>
                    <History aria-hidden="true" /> 引き継ぐ
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
