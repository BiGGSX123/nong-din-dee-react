// True/False rules + round picking for the "ถูก หรือ ผิด?" mode. The
// statements themselves live in the database (seeded from LDD's sheet, editable
// in Admin) and arrive with the game config as `bank` = { easy, medium, hard }.

// difficulty levels — time per question, which statement kinds appear, and
// base points per correct answer. Combo bonus: the n-th correct answer in a
// row adds +(n-1) on top (2nd +1, 3rd +2, …), reset by a miss. Mirrors LEVELS /
// scoring in server/src/routes/quickQuiz.js, which awards them for logged-in
// players.
export const TF_ROUND_SIZE = 10;
export const TF_LEVELS = {
  easy: { id: 'easy', label: 'ง่าย', icon: '🌱', img: '/icons/level/easy.webp', timeMs: 15000, perCorrect: 1, hint: 'ความรู้ดินเบื้องต้น' },
  medium: { id: 'medium', label: 'กลาง', icon: '🌿', img: '/icons/level/medium.webp', timeMs: 10000, perCorrect: 2, hint: 'ดินปัญหา · สารเร่ง พด.' },
  hard: { id: 'hard', label: 'ยาก', icon: '🌳', img: '/icons/level/hard.webp', timeMs: 5000, perCorrect: 3, hint: 'ความรู้เชิงลึก' },
  // endless mode: keep answering until all lives are gone; flat points, no combo
  survival: {
    id: 'survival', label: 'เอาตัวรอด', icon: '❤️', img: '/icons/shop/survival.webp', timeMs: 10000, perCorrect: 2,
    survival: true, lives: 3, hint: 'ตอบไปเรื่อยๆ จนหัวใจหมด',
  },
};
export const TF_LEVEL_IDS = Object.keys(TF_LEVELS);

// points for one answer: base + combo bonus for the streak it extends
export const answerPoints = (streak, difficulty = 'medium') => {
  const lv = TF_LEVELS[difficulty] || TF_LEVELS.medium;
  return lv.perCorrect + (lv.noCombo ? 0 : Math.max(0, streak - 1));
};

// whole round from per-question results ([true, false, …]) → { base, combo, total }
export function roundPoints(results, difficulty = 'medium') {
  const lv = TF_LEVELS[difficulty] || TF_LEVELS.medium;
  let streak = 0; let base = 0; let combo = 0;
  for (const ok of results) {
    if (ok) { streak += 1; base += lv.perCorrect; if (!lv.noCombo) combo += streak - 1; } else streak = 0;
  }
  return { base, combo, total: base + combo };
}

function shuffled(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// survival draws from every difficulty
const poolFor = (bank, difficulty) => (difficulty === 'survival' || !bank?.[difficulty]
  ? [...(bank?.easy || []), ...(bank?.medium || []), ...(bank?.hard || [])]
  : bank[difficulty]);

// a round of `count` different statements from that difficulty's 30, in a
// fresh random order every round
export function makeRound(count, difficulty, bank) {
  return shuffled(poolFor(bank, difficulty)).slice(0, count);
}

// survival mode: top up an endless run with `count` more statements, never
// repeating one until all 90 have been asked (then the cycle starts over)
export function moreQuestions(count, asked, bank) {
  const seen = new Set(asked.map((q) => q.text));
  const fresh = shuffled(poolFor(bank, 'survival').filter((q) => !seen.has(q.text))).slice(0, count);
  return fresh.length >= count ? fresh : [...fresh, ...makeRound(count - fresh.length, 'survival', bank)];
}
