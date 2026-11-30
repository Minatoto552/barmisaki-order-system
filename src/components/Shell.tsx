import {
  BookOpen,
  CircleUserRound,
  ClipboardList,
  Martini,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";

import { useData } from "../lib/data";
import { installNotificationSoundUnlock, playAnnouncementSound } from "../lib/notification-sounds";
import { loadStoredChoice, saveStoredChoice } from "../lib/stored-choice";
import { EmergencyBanner, EmergencyButton } from "./Emergency";
import { NoticeCenter } from "./NoticeCenter";

const SOUND_KEY = "barmisaki-sound";

const tabs = [
  { to: "/order", label: "注文", icon: Martini },
  { to: "/orders", label: "注文管理", icon: ClipboardList },
  { to: "/products", label: "商品管理", icon: BookOpen },
  { to: "/account", label: "アカウント", icon: CircleUserRound },
] as const;

export const Shell = () => {
  const { ready, error, runtimeMode, orders, isStaff, serviceDayStart } = useData();
  const location = useLocation();
  const [sound, setSound] = useState(() => loadStoredChoice(SOUND_KEY, (value) => value === "on" || value === "off") === "on");
  const [orderToast, setOrderToast] = useState("");
  // Only events after this screen opened count as new; set once after mount.
  const mountedAt = useRef(Number.POSITIVE_INFINITY);
  const seenCarts = useRef(new Set<string>());

  const pending = useMemo(
    () =>
      new Set(
        orders
          .filter((order) => order.status !== "completed" && Date.parse(order.createdAt) >= serviceDayStart)
          .map((order) => order.cartId || order.id),
      ).size,
    [orders, serviceDayStart],
  );
  const title = tabs.find((tab) => tab.to === location.pathname)?.label ?? "注文";
  // The order screen fills the window height; other screens scroll normally.
  const screen = location.pathname.split("/")[1] || "order";

  useEffect(() => {
    mountedAt.current = Date.now();
    return installNotificationSoundUnlock();
  }, []);

  useEffect(() => {
    document.title = `${title} | Bar Misaki`;
  }, [title]);

  // Staff hear about carts placed after this screen opened.
  useEffect(() => {
    const fresh = new Set<string>();
    orders.forEach((order) => {
      const key = order.cartId || order.id;
      if (!seenCarts.current.has(key) && order.status === "pending" && Date.parse(order.createdAt) >= mountedAt.current) {
        fresh.add(key);
      }
      seenCarts.current.add(key);
    });
    if (fresh.size && isStaff) {
      setOrderToast(`新しい注文が ${fresh.size} 件入りました`);
      playAnnouncementSound();
    }
  }, [orders, isStaff]);

  useEffect(() => {
    if (!orderToast) return undefined;
    const timer = window.setTimeout(() => setOrderToast(""), 6000);
    return () => window.clearTimeout(timer);
  }, [orderToast]);

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    saveStoredChoice(SOUND_KEY, next ? "on" : "off");
  };

  const connection = error ? "is-error" : !ready ? "is-waiting" : "";
  const connectionLabel = error ? "接続エラー" : !ready ? "接続中" : runtimeMode === "sample" ? "DEMO" : "LIVE";

  const links = () =>
    tabs.map(({ to, label, icon: Icon }) => (
      <NavLink key={to} to={to}>
        <Icon />
        <span>{label}</span>
        {to === "/orders" && pending > 0 && (
          <b className="nav-count" aria-label={`未完了 ${pending}件`}>
            {pending}
          </b>
        )}
      </NavLink>
    ));

  return (
    <div className="app" data-screen={screen}>
      <a className="skip-link" href="#main">
        本文へ移動
      </a>
      <header className="app-header">
        <NavLink to="/order" className="brand" aria-label="Bar Misaki 注文へ">
          <span className="brand-mark" aria-hidden="true">
            BM
          </span>
          <span className="brand-name">Bar Misaki</span>
        </NavLink>
        <b className="header-title">{title}</b>
        <nav className="top-nav" aria-label="メインメニュー">
          {links()}
        </nav>
        <div className="header-tools">
          <span className={`conn ${connection}`} role="status">
            <i aria-hidden="true" />
            <span>{connectionLabel}</span>
          </span>
          <button
            type="button"
            className="icon-btn"
            aria-pressed={sound}
            aria-label={sound ? "通知音をオフにする" : "通知音をオンにする"}
            onClick={toggleSound}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
          <NoticeCenter />
          <EmergencyButton />
        </div>
      </header>
      <EmergencyBanner />
      {runtimeMode === "sample" && <p className="app-strip demo">デモモード：データはこのブラウザ内にだけ保存されます</p>}
      {error && (
        <p className="app-strip error" role="alert">
          {error}
        </p>
      )}
      <main id="main" className="app-main" tabIndex={-1} aria-busy={!ready}>
        <Outlet />
      </main>
      <nav className="tab-bar" aria-label="メインメニュー（下部）">
        {links()}
      </nav>
      {orderToast && (
        <div className="toast-zone">
          <div className="toast toast-order" role="status">
            <ClipboardList />
            <span>{orderToast}</span>
            <NavLink to="/orders" onClick={() => setOrderToast("")}>
              注文管理へ
            </NavLink>
          </div>
        </div>
      )}
    </div>
  );
};
