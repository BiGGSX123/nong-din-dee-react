import { useEffect, useRef, useState } from 'react';
import { coinFlight } from '../lib/coinFly';

const HUD_SUB = {
  quiz: (province) => province,
  harvest: () => 'เก็บเกี่ยว',
  ranking: () => 'จัดอันดับ & ภาพรวม',
  collection: () => 'คลังสะสม',
  knowledge: () => 'คลังความรู้',
  'true-false': () => 'โหมดถูกหรือผิด',
  shop: () => 'ร้านค้าไอเทม',
  profile: () => 'ข้อมูลส่วนตัว',
  admin: () => 'จัดการด่าน (แอดมิน)',
};

export default function Hud({ screen, currentProvince, rankTitle, points, quizStep, player, isAdmin = false, onOpenSettings, onOpenShop, onOpenProfile }) {
  // map screen has no subtitle — its header already shows progress
  const sub = screen === 'quiz'
    ? HUD_SUB.quiz(currentProvince)
    : (HUD_SUB[screen] ? HUD_SUB[screen]() : '');

  const avatarSrc = player?.pictureUrl || '/mascot/nong-din-dee.webp';
  const displayName = player?.displayName || 'น้องดินดี';

  // brief scale+glow pulse whenever points go up (e.g. after a harvest) —
  // purely presentational, doesn't affect the points value itself
  const prevPointsRef = useRef(points);
  const [bump, setBump] = useState(false);
  useEffect(() => {
    if (points > prevPointsRef.current) {
      setBump(true);
      const t = setTimeout(() => setBump(false), 500);
      prevPointsRef.current = points;
      return () => clearTimeout(t);
    }
    prevPointsRef.current = points;
  }, [points]);

  // the number counts up instead of jumping. When a result screen sends coins
  // flying in (lib/coinFly), the count-up runs while they land; spending
  // (points going down) updates straight away
  const [shown, setShown] = useState(points);
  const shownRef = useRef(points);
  useEffect(() => {
    const from = shownRef.current;
    if (points <= from) { shownRef.current = points; setShown(points); return undefined; }
    let raf = 0;
    // wait a beat: the screen that earned them may be about to launch coins
    const timer = setTimeout(() => {
      const now = performance.now();
      const { firstLand, lastLand } = coinFlight();
      const flying = lastLand > now;
      const start = flying ? Math.max(now, firstLand) : now;
      const end = flying ? Math.max(lastLand, start + 300) : now + 600;
      const step = (ts) => {
        const k = ts < start ? 0 : Math.min(1, (ts - start) / (end - start));
        const v = Math.round(from + (points - from) * (1 - (1 - k) * (1 - k)));
        if (v !== shownRef.current) { shownRef.current = v; setShown(v); }
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, 80);
    return () => { clearTimeout(timer); cancelAnimationFrame(raf); };
  }, [points]);

  return (
    <div className="hud">
      <div className="hud-top">
        {/* avatar + name open the profile / points history (not mid-quiz) */}
        <button
          type="button"
          className={`hud-profile-btn ${screen === 'profile' ? 'active' : ''}`}
          onClick={onOpenProfile}
          disabled={screen === 'quiz'}
          aria-label="ข้อมูลส่วนตัวและประวัติเหรียญ"
        >
          <span className={`hud-avatar-wrap ${isAdmin ? 'is-admin' : ''}`}>
            <img className="avatar" src={avatarSrc} alt="" />
            {isAdmin && (
              <svg className="hud-admin-shield" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 2 L20 5 V11 C20 16 16.5 20 12 22 C7.5 20 4 16 4 11 V5 Z" fill="#E5484D" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
                <path d="M8.5 12 L11 14.5 L15.5 9.5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </span>
          <span className="hud-profile-text">
            <span className="hud-name-row">
              <span className="hud-name">{displayName}</span>
              {isAdmin && <span className="hud-admin-badge" title="ผู้ดูแลระบบ">ADMIN</span>}
            </span>
            {/* mid-quiz: the province being played; otherwise the player's rank title */}
            {screen === 'quiz'
              ? sub && <span className="hud-sub">{sub}</span>
              : rankTitle && <span className="hud-rank">{rankTitle}</span>}
          </span>
        </button>
        <div className={`hud-points ${bump ? 'bump' : ''}`}><img src="/icons/shop/points.webp" alt="" />{shown.toLocaleString()}</div>
        {/* separate shop button — hidden mid-quiz so it can't interrupt a timed question */}
        {screen !== 'quiz' && (
          <button
            className={`hud-shop-btn ${screen === 'shop' ? 'active' : ''}`}
            type="button"
            onClick={onOpenShop}
            aria-label="ร้านค้าไอเทม"
          >
            <img src="/icons/shop/shop.webp" alt="" />
          </button>
        )}
        <button className="hud-settings-btn" type="button" onClick={onOpenSettings} aria-label="ตั้งค่า"><img src="/icons/ui/gear.webp" alt="" /></button>
      </div>
      {screen === 'quiz' && (
        <div className="qdots">
          {[0, 1, 2].map((i) => (
            <i key={i} className={i < quizStep ? 'done' : i === quizStep ? 'active' : ''} />
          ))}
        </div>
      )}
    </div>
  );
}
