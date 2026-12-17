import { createPortal } from 'react-dom';
import { itemById } from '../data/shopItems';

// "ออกจริงไหม?" — shown when the ‹ กลับ button is pressed mid-round (adventure
// level or ถูก หรือ ผิด). Leaving forfeits this round's coins, and any items
// already used this round are gone for good, so the player confirms first.
// The screen pauses its countdown while this is open.
export default function QuitConfirmModal({ title, usedItems = [], onStay, onQuit }) {
  const used = [...new Set(usedItems)].map(itemById).filter(Boolean);
  return createPortal(
    <div className="card-detail-overlay" onClick={onStay}>
      <div className="soldout-card quit-card" role="alertdialog" aria-labelledby="quit-title" onClick={(e) => e.stopPropagation()}>
        <img className="quit-mascot" src="/mascot/nong-din-dee-sad.webp" alt="" />
        <h2 id="quit-title">{title}</h2>
        <p>ถ้าออกตอนนี้ <b>เหรียญที่ได้ในรอบนี้จะหายไป</b></p>
        {used.length > 0 && (
          <div className="quit-items">
            <span>ไอเทมที่ใช้ไปแล้วจะไม่ได้คืน</span>
            <ul>
              {used.map((it) => (
                <li key={it.id}><img src={it.img} alt="" />{it.name}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="confirm-actions">
          <button type="button" className="btn secondary" onClick={onQuit}>ออก</button>
          <button type="button" className="btn" onClick={onStay} autoFocus>เล่นต่อ</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
