import { playCoin } from './sound';

// "เหรียญบินเข้า": a handful of coins burst out of an element (the
// "+xx เหรียญสะสม" pill on a result screen, the daily-bonus button…) and fly
// in an arc into the HUD coin counter, each landing with a little "กริ๊ง".
// The HUD (Hud.jsx) asks coinFlight() so its number counts up while the coins
// land instead of jumping straight to the new total.

const COIN_IMG = '/icons/shop/points.webp';
const FLY_MS = 760;     // one coin's trip
const STAGGER_MS = 75;  // gap between coins leaving

// the current/next flight: when the first coin lands and when the last does
let flight = { firstLand: 0, lastLand: 0 };
export function coinFlight() { return flight; }

const reduceMotion = () => typeof window !== 'undefined'
  && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// fromEl: where the coins come from. count grows a little with the amount.
// delayMs: wait before taking off (e.g. until the pill's pop-in has played)
export function flyCoins(fromEl, { amount = 10, delayMs = 0 } = {}) {
  if (!fromEl || amount <= 0) return;
  const count = Math.max(5, Math.min(12, Math.round(4 + Math.log2(amount + 1))));
  const now = performance.now();
  flight = {
    firstLand: now + delayMs + FLY_MS,
    lastLand: now + delayMs + FLY_MS + (count - 1) * STAGGER_MS,
  };
  setTimeout(() => launch(fromEl, count), delayMs);
}

function launch(fromEl, count) {
  const target = document.querySelector('.hud-points img');
  if (!target || !fromEl.isConnected) return;
  const f = fromEl.getBoundingClientRect();
  const t = target.getBoundingClientRect();
  const x0 = f.left + f.width / 2;
  const y0 = f.top + f.height / 2;
  const x1 = t.left + t.width / 2;
  const y1 = t.top + t.height / 2;
  const size = 30;
  const still = reduceMotion();

  for (let i = 0; i < count; i++) {
    const el = document.createElement('img');
    el.src = COIN_IMG;
    el.alt = '';
    el.className = 'fly-coin';
    el.style.cssText = `position:fixed;left:${x0 - size / 2}px;top:${y0 - size / 2}px;width:${size}px;height:${size}px;z-index:9999;pointer-events:none;will-change:transform,opacity;`;
    document.body.appendChild(el);

    // burst out to a point around the pill, then arc up into the counter
    const ang = (-Math.PI / 2) + ((i / (count - 1 || 1)) - 0.5) * Math.PI * 1.3;
    const r = 38 + (i % 3) * 14;
    const bx = Math.cos(ang) * r;
    const by = Math.sin(ang) * r * 0.8;
    const dx = x1 - x0;
    const dy = y1 - y0;
    // a sideways bulge so the coins swing in on a curve, not a straight line
    const mx = bx + (dx - bx) * 0.45 + (i % 2 ? -40 : 40);
    const my = by + (dy - by) * 0.55;
    const spin = (i % 2 ? -1 : 1) * 260;
    const frames = still
      ? [{ transform: `translate(${dx}px,${dy}px) scale(0.6)`, opacity: 0 }, { transform: `translate(${dx}px,${dy}px) scale(0.6)`, opacity: 0 }]
      : [
        { transform: 'translate(0,0) scale(0.3) rotate(0deg)', opacity: 0, offset: 0 },
        { transform: `translate(${bx}px,${by}px) scale(1.15) rotate(${spin * 0.3}deg)`, opacity: 1, offset: 0.24 },
        { transform: `translate(${mx}px,${my}px) scale(0.95) rotate(${spin * 0.7}deg)`, opacity: 1, offset: 0.62 },
        { transform: `translate(${dx}px,${dy}px) scale(0.6) rotate(${spin}deg)`, opacity: 0.95, offset: 1 },
      ];
    const anim = el.animate(frames, {
      duration: FLY_MS,
      delay: i * STAGGER_MS,
      easing: 'cubic-bezier(.45,.05,.55,.95)',
      fill: 'both',
    });
    anim.onfinish = () => {
      el.remove();
      playCoin({ pitch: 1 + i * 0.035, gain: 0.55 });
      // the counter pops each time a coin lands
      const hud = document.querySelector('.hud-points');
      if (hud) {
        hud.classList.remove('coin-hit');
        void hud.offsetWidth; // restart the pop animation
        hud.classList.add('coin-hit');
      }
    };
    anim.oncancel = () => el.remove();
  }
}
