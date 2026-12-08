import { createPortal } from 'react-dom';
import { cropById } from '../data/content';
import StarIcon from './StarIcon';

// shown after tapping a level on the map, before the quiz starts: what the
// level is about (3 questions on this province's soil + crops) and which
// stickers it gives. Nothing here names the soil or crop — those are the
// answers — so stickers not earned yet show as dark "???" silhouettes.
export default function LevelIntroModal({ level, levelNumber, soil, bestStars = 0, bestPoints, onStart, onCancel }) {
  const place = level.province === 'กรุงเทพมหานคร' ? level.province : `จังหวัด${level.province}`;
  const crop = level.cropId ? cropById(level.cropId) : null;
  const rewards = [
    { key: 'soil', kind: 'ดิน', img: soil?.img, name: soil?.nameTh, stars: 1, rule: 'ผ่านด่าน', got: bestStars >= 1 },
    crop && { key: 'crop', kind: 'พืช', img: crop.img, name: crop.nameTh, stars: 2, rule: '2 ดาวขึ้นไป', got: bestStars >= 2 },
  ].filter(Boolean);
  return createPortal(
    <div className="intro-overlay" onClick={onCancel}>
      <div className="intro-card welcome-card level-intro" role="dialog" aria-labelledby="level-intro-title" onClick={(e) => e.stopPropagation()}>
        <button className="welcome-close" type="button" onClick={onCancel} aria-label="กลับหน้าผจญภัย">✕</button>
        <div className="welcome-hero" aria-hidden="true">
          <div className="welcome-rays" />
          <img className="welcome-mascot" src="/mascot/nong-din-dee-thinking.webp" alt="" />
        </div>
        <div className="welcome-page">
          <div className="level-intro-num">ด่านที่ {levelNumber}</div>
          <h2 id="level-intro-title" className="welcome-ribbon"><span>{level.province}</span></h2>
          <div className="lir-quiz">
            <span className="lir-quiz-dots" aria-hidden="true"><i>1</i><i>2</i><i>3</i></span>
            <span>ตอบ <b>3 คำถาม</b> เรื่องดินและพืช<br />ของ{place}</span>
          </div>
          <div className="level-intro-rewards">
            <div className="lir-head"><span>สติกเกอร์ที่จะได้</span></div>
            <ul>
              {rewards.map((r) => (
                <li key={r.key} className={r.got ? 'got' : ''}>
                  <span className="lir-slot">
                    <img src={r.img} alt="" />
                    {r.got
                      ? <i className="lir-check" aria-hidden="true">✓</i>
                      : <i className="lir-q" aria-hidden="true">?</i>}
                  </span>
                  <b className="lir-name">{r.got ? r.name : `สติกเกอร์${r.kind}`}</b>
                  <span className="lir-rule">
                    {r.got ? 'ได้แล้ว' : (
                      <>
                        <span className="lir-stars">{Array.from({ length: r.stars }, (_, i) => <StarIcon key={i} filled />)}</span>
                        {r.rule}
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          {bestPoints > 0 && (
            <div className="level-intro-best">
              <img src="/icons/ui/trophy.webp" alt="" />
              <span>สถิติเดิม <b>{bestPoints}</b> เหรียญ <br/>ทำให้เกินสถิติถึงจะได้เหรียญเพิ่ม</span>
            </div>
          )}
          <button className="btn welcome-start" type="button" onClick={onStart}>เริ่มตอบคำถาม</button>
          <button className="welcome-back" type="button" onClick={onCancel}>‹ กลับหน้าผจญภัย</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
