import { useEffect, useMemo, useRef, useState } from 'react';
import { cropById } from '../data/content';
import { playCorrect, playWrong, playPowerUp } from '../lib/sound';
import ItemBar from '../components/ItemBar';
import { TIME_BONUS_MS } from '../data/shopItems';
import QuitConfirmModal from '../components/QuitConfirmModal';

const QUIZ_TIME_MS = 30000; // 30s per question on map levels

// adventure level: the province's 3 questions from LDD's question sheet
// (level.questions = [{ q, choices: [3], answer }]), one per step
export default function QuizScreen({ level, levelNumber, soil, step, correctSoFar = 0, onStepComplete, onBack, inventory = {}, onUseItem }) {
  const [answeredIdx, setAnsweredIdx] = useState(null);
  const [correct, setCorrect] = useState(null);
  const [timedOut, setTimedOut] = useState(false);
  const [timerClass, setTimerClass] = useState('');
  const [barAnimating, setBarAnimating] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(QUIZ_TIME_MS / 1000);
  // timer bar: starts at `barFrom` (fraction of full) and shrinks over `barMs`
  const [barFrom, setBarFrom] = useState(1);
  const [barMs, setBarMs] = useState(QUIZ_TIME_MS);
  // items: choices hidden by 💡 this step, x2 active for this level (the
  // component remounts per level, so this resets between levels)
  const [eliminated, setEliminated] = useState([]);
  const [boostOn, setBoostOn] = useState(false);
  const [timeFlash, setTimeFlash] = useState(0);
  // ‹ กลับ asks first (coins + used items are lost) and pauses the round meanwhile
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [usedItems, setUsedItems] = useState([]);
  const pauseRef = useRef(null); // { remaining, at } while the popup is open
  const pendingAdvanceRef = useRef(null); // the step-complete call waiting after an answer
  const deadlineRef = useRef(0);
  const startedAtRef = useRef(0); // when this question appeared (speed bonus)

  const timeoutRef = useRef(null);
  const warnRef = useRef(null);
  const dangerRef = useRef(null);
  const advanceRef = useRef(null);
  const rafRef = useRef(null);
  const tickRef = useRef(null);

  // the 3 questions come in a fresh random order every attempt (this screen
  // remounts for each play), e.g. the sheet's question 3 may be asked first
  const [qOrder] = useState(() => {
    const a = [0, 1, 2];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  });
  const question = level.questions?.[qOrder[step]];
  // choices in a fresh random order for each question (original indices kept
  // so the answer check never depends on the display order)
  const order = useMemo(() => {
    const n = question?.choices?.length ?? 0;
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }, [level.id, step]); // eslint-disable-line react-hooks/exhaustive-deps

  const answered = answeredIdx !== null;

  function clearTimers() {
    clearInterval(tickRef.current);
    cancelAnimationFrame(rafRef.current);
    clearTimeout(timeoutRef.current);
    clearTimeout(warnRef.current);
    clearTimeout(dangerRef.current);
  }

  // (re)start the countdown with `ms` left — used at the start of each step
  // and again when a ⏱️ item adds time mid-question
  function armTimer(ms) {
    clearTimers();
    deadlineRef.current = Date.now() + ms;
    setBarFrom(Math.min(1, ms / QUIZ_TIME_MS));
    setBarMs(ms);
    setBarAnimating(false);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = requestAnimationFrame(() => setBarAnimating(true));
    });
    setTimerClass(ms <= QUIZ_TIME_MS * 0.2 ? 'danger' : ms <= QUIZ_TIME_MS * 0.5 ? 'warn' : '');
    const warnIn = ms - QUIZ_TIME_MS * 0.5;
    const dangerIn = ms - QUIZ_TIME_MS * 0.2;
    if (warnIn > 0) warnRef.current = setTimeout(() => setTimerClass('warn'), warnIn);
    if (dangerIn > 0) dangerRef.current = setTimeout(() => setTimerClass('danger'), dangerIn);
    // eslint-disable-next-line no-use-before-define
    timeoutRef.current = setTimeout(() => handleAnswer(-1, true), ms);
    setSecondsLeft(Math.ceil(ms / 1000));
    tickRef.current = setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000)));
    }, 200);
  }

  useEffect(() => {
    setAnsweredIdx(null);
    setCorrect(null);
    setTimedOut(false);
    setEliminated([]);
    clearTimeout(advanceRef.current);
    startedAtRef.current = Date.now();
    armTimer(QUIZ_TIME_MS);
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  useEffect(() => () => clearTimeout(advanceRef.current), []);

  // idx = the choice's ORIGINAL index (-1 on timeout)
  function handleAnswer(idx, wasTimedOut) {
    // time stops here: bar and seconds hold what was left when answering
    const left = wasTimedOut ? 0 : Math.max(0, deadlineRef.current - Date.now());
    clearTimers();
    setBarFrom(left / QUIZ_TIME_MS);
    setBarAnimating(false);
    setSecondsLeft(Math.ceil(left / 1000));

    const isCorrect = !wasTimedOut && idx === question?.answer;
    setAnsweredIdx(idx);
    setCorrect(isCorrect);
    setTimedOut(wasTimedOut);
    if (isCorrect) playCorrect(); else playWrong();

    const usedMs = Date.now() - startedAtRef.current; // answer time, before the feedback pause
    pendingAdvanceRef.current = () => { pendingAdvanceRef.current = null; onStepComplete(isCorrect, usedMs); };
    advanceRef.current = setTimeout(() => pendingAdvanceRef.current?.(), 1100);
  }

  // freeze the countdown (or the post-answer pause) while "ออกจริงไหม?" is up
  function askQuit() {
    if (answered) {
      clearTimeout(advanceRef.current);
    } else {
      const remaining = Math.max(0, deadlineRef.current - Date.now());
      clearTimers();
      setBarFrom(remaining / QUIZ_TIME_MS); // bar holds where it is
      setBarAnimating(false);
      pauseRef.current = { remaining, at: Date.now() };
    }
    setConfirmQuit(true);
  }
  function keepPlaying() {
    setConfirmQuit(false);
    if (answered) {
      advanceRef.current = setTimeout(() => pendingAdvanceRef.current?.(), 500);
    } else if (pauseRef.current) {
      // time spent in the popup doesn't count against the speed bonus
      startedAtRef.current += Date.now() - pauseRef.current.at;
      armTimer(pauseRef.current.remaining);
      pauseRef.current = null;
    }
  }

  // hide ⌈half⌉ of this question's wrong choices (never the right one) —
  // with 3 choices that's 1 of the 2 wrong ones
  function fiftyFifty() {
    const wrong = (question?.choices || []).map((_, i) => i).filter((i) => i !== question.answer);
    const shuffled = [...wrong].sort(() => Math.random() - 0.5);
    setEliminated(shuffled.slice(0, Math.ceil(wrong.length / 2)));
  }

  function applyItem(itemId) {
    if (answered || !onUseItem) return;
    onUseItem(itemId, 'map').then((ok) => {
      if (!ok) return;
      setUsedItems((u) => [...u, itemId]);
      if (answeredIdx !== null) return;
      playPowerUp();
      if (itemId === 'time') {
        armTimer(Math.max(0, deadlineRef.current - Date.now()) + TIME_BONUS_MS);
        setTimeFlash((n) => n + 1);
      } else if (itemId === 'fifty') fiftyFifty();
      else if (itemId === 'double') setBoostOn(true);
    });
  }

  const danger = !answered && secondsLeft <= 3;
  // reaching 2 correct answers (2 stars) makes the province's crop sprout on
  // the island right away — counts the answer just given, before the step moves on
  const correctNow = correctSoFar + (answered && correct ? 1 : 0);
  const crop = correctNow >= 2 && level.cropId ? cropById(level.cropId) : null;
  return (
    <section className="tf-show quiz-show">
      {confirmQuit && <QuitConfirmModal title="ออกจากด่านนี้?" usedItems={usedItems} onStay={keepPlaying} onQuit={onBack} />}
      <div className="tf-spot" aria-hidden="true" />
      <div className="quiz-header">
        <button className="quiz-back-btn" type="button" onClick={askQuit} aria-label="กลับหน้าผจญภัย"><i aria-hidden="true">‹</i>กลับ</button>
        <h1>ด่านที่ {levelNumber} · {level.province}</h1>
        {boostOn && <span className="boost-badge">✨ x2</span>}
      </div>
      <div className="tf-timer">
        <div className="tf-timer-track">
          <div
            className={`quiz-timer-bar ${timerClass}`}
            style={{
              width: barAnimating ? '0%' : `${barFrom * 100}%`,
              transition: barAnimating ? `width ${barMs}ms linear` : 'none',
            }}
          />
        </div>
        <span className={`tf-secs ${danger ? 'danger' : ''} ${answered ? 'stopped' : ''}`}>
          {secondsLeft}
          {timeFlash > 0 && <i key={timeFlash} className="tf-secs-plus">+10</i>}
        </span>
      </div>
      <ItemBar mode="map" inventory={inventory} active={{ double: boostOn }} blocked={answered} onUse={applyItem} />
      <div className="quiz-stage-wrap">
        <div className={`quiz-stage ${crop ? 'has-crop' : ''}`}>
          <img className="island" src={soil.img} alt="" />
          {crop && <img className={`crop-img ${correctNow >= 3 ? 'fresh' : ''}`} src={crop.img} alt="" />}
        </div>
        <div className="quiz-stage-label">
          {/* soil name left out on purpose — it's often question 3's answer */}
          <b>{level.province === 'กรุงเทพมหานคร' ? level.province : `จังหวัด${level.province}`}</b>
        </div>
      </div>
      <div className={`q-card ${answered ? (correct ? 'is-correct' : 'is-wrong') : ''}`}>
        <span className="tf-qnum">ข้อ {step + 1}/3</span>
        {answered && (
          <>
            <span className={`tf-stamp ${correct ? 'ok' : 'miss'}`} aria-hidden="true">
              {timedOut ? 'หมดเวลา' : correct ? 'ถูก!' : 'ผิด!'}
            </span>
            {correct && <span className="tf-plus" aria-hidden="true">+1</span>}
          </>
        )}
        {question ? (
          <>
            <h2>{question.q}</h2>
            <div className="choices-3">
              {order.map((ci, pos) => {
                const state = answered && ci === answeredIdx ? (correct ? 'correct' : 'wrong')
                  // a miss (or timeout) reveals the right answer so the player learns it
                  : answered && !correct && ci === question.answer ? 'reveal' : '';
                return (
                  <button
                    key={ci}
                    type="button"
                    className={`choice-btn ${state} ${eliminated.includes(ci) ? 'eliminated' : ''}`}
                    disabled={answered || eliminated.includes(ci)}
                    onClick={() => handleAnswer(ci, false)}
                  >
                    <span className="letter">{String.fromCharCode(65 + pos)}</span>
                    <span className="choice-text">{question.choices[ci]}</span>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <h2>ด่านนี้ยังไม่มีคำถาม</h2>
        )}
      </div>
    </section>
  );
}
