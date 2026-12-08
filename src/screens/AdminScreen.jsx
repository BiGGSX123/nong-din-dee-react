import { useRef, useState } from 'react';
import { CROPS, SOIL, soilById } from '../data/content';
import { useConfirmAction } from '../hooks/useConfirmAction';
import Dropdown from '../components/Dropdown';

const LETTER = (i) => String.fromCharCode(65 + i);

const EMPTY_Q = () => ({ q: '', choices: ['', '', ''], answer: 0 });
const clone = (qs) => [0, 1, 2].map((k) => {
  const q = qs?.[k] || EMPTY_Q();
  return { q: q.q || '', choices: [0, 1, 2].map((c) => q.choices?.[c] || ''), answer: Number.isInteger(q.answer) ? q.answer : 0 };
});

// a level's 3 questions (from LDD's sheet), edited as a draft and saved
// together — the server only accepts a complete set (no empty text)
function QuestionsEditor({ level, index, onSave }) {
  const [draft, setDraft] = useState(() => clone(level.questions));
  const [status, setStatus] = useState(null); // null | 'saving' | 'saved' | 'error'
  const saved = JSON.stringify(clone(level.questions));
  const dirty = JSON.stringify(draft) !== saved;
  const complete = draft.every((q) => q.q.trim() && q.choices.every((c) => c.trim()));

  const patch = (k, fn) => { setStatus(null); setDraft((d) => d.map((q, i) => (i === k ? fn(q) : q))); };
  const save = () => {
    setStatus('saving');
    onSave(index, draft).then(() => setStatus('saved')).catch(() => setStatus('error'));
  };

  return (
    <div className="admin-questions">
      {draft.map((q, k) => (
        <div className="admin-q" key={k}>
          <span className="admin-label"><i className="q-num">{k + 1}</i>คำถามข้อ {k + 1}</span>
          <textarea className="admin-input admin-q-text" rows={2} value={q.q} placeholder="พิมพ์คำถาม" onChange={(e) => { const v = e.target.value; patch(k, (o) => ({ ...o, q: v })); }} />
          {q.choices.map((c, ci) => (
            <label className={`admin-q-choice ${q.answer === ci ? 'is-correct' : ''}`} key={ci}>
              <input type="radio" name={`ans-${level.id}-${k}`} checked={q.answer === ci} onChange={() => patch(k, (o) => ({ ...o, answer: ci }))} aria-label={`ตัวเลือก ${LETTER(ci)} เป็นคำตอบที่ถูก`} />
              <span className="admin-choice-letter">{LETTER(ci)}</span>
              <input type="text" className="admin-input" value={c} placeholder={`ตัวเลือก ${LETTER(ci)}`} onChange={(e) => { const v = e.target.value; patch(k, (o) => ({ ...o, choices: o.choices.map((x, j) => (j === ci ? v : x)) })); }} />
              {q.answer === ci && <span className="admin-correct-tag" title="คำตอบที่ถูก">✓</span>}
            </label>
          ))}
        </div>
      ))}
      <div className="admin-q-actions">
        <span className={`admin-q-status ${status || ''}`}>
          {status === 'saving' ? 'กำลังบันทึก...'
            : status === 'saved' ? 'บันทึกแล้ว ✓'
              : status === 'error' ? 'บันทึกไม่สำเร็จ ลองใหม่'
                : !complete ? 'กรอกคำถามและตัวเลือกให้ครบทุกช่อง'
                  : dirty ? 'ยังไม่ได้บันทึก' : 'ในเกมผู้เล่นจะเห็นตัวเลือกสลับลำดับ'}
        </span>
        <button type="button" className="admin-add-btn" disabled={!dirty || !complete || status === 'saving'} onClick={save}>บันทึกคำถาม</button>
        {dirty && <button type="button" className="admin-q-undo" onClick={() => { setDraft(clone(level.questions)); setStatus(null); }}>ยกเลิก</button>}
      </div>
    </div>
  );
}

function AdminLevelRow({
  level, index, isExpanded, isLast,
  onToggle, onFieldChange, onSaveQuestions, onDelete,
  confirmKey, onConfirmDelete, rowRef,
}) {
  const soil = soilById(level.soilId);
  const deleteKey = 'lvl-' + index;
  const isArmed = confirmKey === deleteKey;

  const soilOptions = SOIL.map((s) => ({ value: s.id, label: s.nameTh, img: s.img }));
  const cropOptions = CROPS.map((c) => ({ value: c.id, label: c.nameTh, img: c.img }));

  return (
    <div className={`admin-level-card ${isExpanded ? 'open' : ''}`} ref={rowRef}>
      <button className="admin-level-summary" type="button" onClick={() => onToggle(index)} aria-expanded={isExpanded}>
        <span className="admin-level-num">{index + 1}</span>
        {soil ? <img className="admin-level-thumb" src={soil.img} alt="" /> : <span className="admin-level-thumb" />}
        <span className="admin-level-text">
          <b>{level.province}</b>
          <small>{soil ? soil.nameTh : 'ยังไม่ได้เลือกชุดดิน'}</small>
        </span>
        <span className="admin-level-caret" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M6 9.5 L12 15.5 L18 9.5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      </button>

      {isExpanded && (
        <div className="admin-level-edit">
          <div className="admin-field">
            <span className="admin-label">ชื่อด่าน / จังหวัด</span>
            <input type="text" className="admin-input" value={level.province} onChange={(e) => onFieldChange(index, 'province', e.target.value)} />
          </div>

          <div className="admin-field">
            <span className="admin-label">ชุดดิน</span>
            <Dropdown className="admin-dd" value={level.soilId} options={soilOptions} onChange={(v) => onFieldChange(index, 'soilId', v)} ariaLabel="ชุดดิน" />
          </div>

          <div className="admin-field">
            <span className="admin-label">สติกเกอร์พืช (ได้เมื่อได้ 2 ดาวขึ้นไป)</span>
            <Dropdown className="admin-dd" value={level.cropId} options={cropOptions} onChange={(v) => onFieldChange(index, 'cropId', v)} searchable searchPlaceholder="ค้นหาพืช..." emptyText="ไม่พบพืชนี้" ariaLabel="สติกเกอร์พืช" />
          </div>

          <QuestionsEditor key={level.id} level={level} index={index} onSave={onSaveQuestions} />

          {isLast
            ? (
              <button
                type="button"
                className={`admin-danger-btn ${isArmed ? 'confirming' : ''}`}
                onClick={() => onConfirmDelete(deleteKey, () => onDelete(index))}
              >
                {isArmed ? 'แน่ใจนะ? กดอีกครั้งเพื่อลบ' : 'ลบด่านนี้ (ด่านสุดท้าย)'}
              </button>
            )
            : <div className="admin-delete-hint">ลบได้เฉพาะด่านสุดท้ายเท่านั้น</div>}
        </div>
      )}
    </div>
  );
}

const TF_TABS = [
  { id: 'easy', label: 'ง่าย', img: '/icons/level/easy.webp' },
  { id: 'medium', label: 'กลาง', img: '/icons/level/medium.webp' },
  { id: 'hard', label: 'ยาก', img: '/icons/level/hard.webp' },
];
const TF_MIN = 10; // a round asks 10 — the server refuses to go below this

// ถูก / ผิด switch for one statement's answer
function AnswerToggle({ value, onChange }) {
  return (
    <span className="tf-ans-toggle" role="radiogroup" aria-label="คำตอบ">
      <button type="button" role="radio" aria-checked={value === true} className={`yes ${value === true ? 'on' : ''}`} onClick={() => onChange(true)}>✓ ถูก</button>
      <button type="button" role="radio" aria-checked={value === false} className={`no ${value === false ? 'on' : ''}`} onClick={() => onChange(false)}>✗ ผิด</button>
    </span>
  );
}

const AnswerPill = ({ value }) => <span className={`tf-ans-pill ${value ? 'yes' : 'no'}`}>{value ? '✓ ถูก' : '✗ ผิด'}</span>;
const PencilIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" /><path d="M13.5 6.5l4 4" stroke="currentColor" strokeWidth="2.2" /></svg>
);

// one statement: a tidy read-only row; tap it to edit in place
function TFRow({ q, n, editing, canDelete, onEdit, onClose, onUpdate, onDelete, confirmKey, onConfirm }) {
  const [text, setText] = useState(q.text);
  const [answer, setAnswer] = useState(q.answer);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const dirty = text.trim() !== q.text || answer !== q.answer;
  const delKey = `tf-${q.id}`;
  const close = () => { setText(q.text); setAnswer(q.answer); setError(false); onClose(); };
  const save = () => {
    setBusy(true); setError(false);
    onUpdate(q.id, { text, answer }).then(() => onClose(q.id)).catch(() => setError(true)).finally(() => setBusy(false));
  };

  if (!editing) {
    return (
      <button type="button" className="tf-row" onClick={onEdit}>
        <span className="tf-row-num">{n}</span>
        <span className="tf-row-text">{q.text}</span>
        <span className="tf-row-side">
          <AnswerPill value={q.answer} />
          <span className="tf-row-edit" aria-hidden="true"><PencilIcon /></span>
        </span>
      </button>
    );
  }
  return (
    <div className="tf-row editing">
      <span className="tf-row-num">{n}</span>
      <div className="tf-row-form">
        <textarea className="admin-input" rows={3} value={text} autoFocus onChange={(e) => { setText(e.target.value); setError(false); }} aria-label={`ข้อความข้อ ${n}`} />
        <div className="tf-row-line">
          <span className="tf-row-label">คำตอบ</span>
          <AnswerToggle value={answer} onChange={(v) => { setAnswer(v); setError(false); }} />
        </div>
        {error && <div className="tf-row-error">บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง</div>}
        <div className="tf-row-buttons">
          {canDelete && (
            <button type="button" className={`tf-del ${confirmKey === delKey ? 'confirming' : ''}`} onClick={() => onConfirm(delKey, () => onDelete(q.id))}>
              {confirmKey === delKey ? 'กดอีกครั้งเพื่อลบ' : 'ลบข้อนี้'}
            </button>
          )}
          <span className="tf-row-spacer" />
          <button type="button" className="tf-cancel" onClick={close}>ยกเลิก</button>
          <button type="button" className="admin-add-btn" disabled={!dirty || !text.trim() || busy} onClick={save}>{busy ? 'กำลังบันทึก...' : 'บันทึก'}</button>
        </div>
      </div>
    </div>
  );
}

// the "ถูก หรือ ผิด?" bank, one difficulty at a time
function TFEditor({ bank, onAdd, onUpdate, onDelete }) {
  const [level, setLevel] = useState('easy');
  const [filter, setFilter] = useState('all'); // all | true | false
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [savedId, setSavedId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [newText, setNewText] = useState('');
  const [newAnswer, setNewAnswer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmKey, triggerConfirm] = useConfirmAction();

  const list = bank?.[level] || [];
  const total = (bank?.easy?.length || 0) + (bank?.medium?.length || 0) + (bank?.hard?.length || 0);
  const trueCount = list.filter((q) => q.answer).length;
  const falseCount = list.length - trueCount;
  const truePct = list.length ? Math.round((trueCount / list.length) * 100) : 0;
  const lopsided = list.length >= 10 && (truePct >= 70 || truePct <= 30);
  const needle = query.trim();
  const shown = list
    .map((q, i) => ({ q, n: i + 1 }))
    .filter(({ q }) => (filter === 'all' || String(q.answer) === filter) && (!needle || q.text.includes(needle)));
  const levelLabel = TF_TABS.find((t) => t.id === level).label;

  const switchLevel = (id) => { setLevel(id); setEditingId(null); setAdding(false); };
  const add = () => {
    setBusy(true);
    onAdd(level, newText, newAnswer)
      .then(() => { setNewText(''); setAdding(false); })
      .catch(() => {})
      .finally(() => setBusy(false));
  };
  const closeRow = (id) => { setEditingId(null); if (id) { setSavedId(id); setTimeout(() => setSavedId(null), 1600); } };

  return (
    <section className="admin-card tf-editor">
      <h3 className="admin-card-title"><span className="tf-mini" aria-hidden="true"><b>✓</b><b>✗</b></span>คำถาม ถูก หรือ ผิด <span className="admin-count">{total}</span></h3>

      <div className="tf-admin-tabs" role="tablist">
        {TF_TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={level === t.id} className={level === t.id ? 'on' : ''} onClick={() => switchLevel(t.id)}>
            <img src={t.img} alt="" />{t.label}<small>{bank?.[t.id]?.length || 0}</small>
          </button>
        ))}
      </div>

      <div className="tf-balance">
        <div className="tf-balance-bar" aria-hidden="true">
          <span className="yes" style={{ width: `${truePct}%` }} />
          <span className="no" style={{ width: `${100 - truePct}%` }} />
        </div>
        <div className="tf-balance-legend">
          <span className="yes">✓ ถูก {trueCount}</span>
          <span className="no">✗ ผิด {falseCount}</span>
        </div>
        {lopsided && (
          <p className="tf-balance-tip">
            คำตอบเอียงไปทาง “{truePct >= 70 ? 'ถูก' : 'ผิด'}” มาก ผู้เล่นเดาได้ง่าย ลองเพิ่มข้อที่คำตอบเป็น “{truePct >= 70 ? 'ผิด' : 'ถูก'}”
          </p>
        )}
      </div>

      {adding ? (
        <div className="tf-add-form">
          <span className="tf-add-title">เพิ่มคำถามในระดับ{levelLabel}</span>
          <textarea className="admin-input" rows={3} value={newText} autoFocus placeholder="พิมพ์ข้อความ เช่น ดินเหนียวอุ้มน้ำได้ดีกว่าดินทราย" onChange={(e) => setNewText(e.target.value)} />
          <div className="tf-row-line">
            <span className="tf-row-label">คำตอบ</span>
            <AnswerToggle value={newAnswer} onChange={setNewAnswer} />
          </div>
          <div className="tf-row-buttons">
            <span className="tf-row-spacer" />
            <button type="button" className="tf-cancel" onClick={() => { setAdding(false); setNewText(''); }}>ยกเลิก</button>
            <button type="button" className="admin-add-btn" disabled={!newText.trim() || busy} onClick={add}>{busy ? 'กำลังเพิ่ม...' : 'เพิ่มคำถาม'}</button>
          </div>
        </div>
      ) : (
        <button type="button" className="tf-add-open" onClick={() => { setAdding(true); setEditingId(null); }}>
          <span>+</span>เพิ่มคำถามในระดับ{levelLabel}
        </button>
      )}

      <div className="tf-toolbar">
        <label className="tf-search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.6" /><path d="M15.5 15.5 L20.5 20.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" /></svg>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหาข้อความ" aria-label="ค้นหาคำถาม" />
        </label>
        <div className="tf-filter" role="group" aria-label="กรองคำตอบ">
          {[['all', 'ทั้งหมด'], ['true', 'ถูก'], ['false', 'ผิด']].map(([id, label]) => (
            <button key={id} type="button" className={`${id} ${filter === id ? 'on' : ''}`} onClick={() => setFilter(id)}>{label}</button>
          ))}
        </div>
      </div>

      <div className="tf-list">
        {shown.length === 0 && <div className="admin-empty">ไม่พบคำถามที่ตรงกับเงื่อนไข</div>}
        {shown.map(({ q, n }) => (
          <div key={q.id} className={savedId === q.id ? 'tf-just-saved' : ''}>
            <TFRow
              key={`${q.id}-${q.text}-${q.answer}-${editingId === q.id}`}
              q={q} n={n} editing={editingId === q.id} canDelete={list.length > TF_MIN}
              onEdit={() => { setEditingId(q.id); setAdding(false); }} onClose={closeRow}
              onUpdate={onUpdate} onDelete={onDelete} confirmKey={confirmKey} onConfirm={triggerConfirm}
            />
          </div>
        ))}
      </div>
      <p className="tf-admin-foot">แต่ละระดับต้องมีอย่างน้อย {TF_MIN} ข้อ (เกมถามรอบละ 10 ข้อ) · ที่แก้จะขึ้นในเกมทันที</p>
    </section>
  );
}

export default function AdminScreen({
  levels,
  onUpdateLevel, onUpdateLevelQuestions, onDeleteLevel, onAddLevel,
  tfBank, onAddTFQuestion, onUpdateTFQuestion, onDeleteTFQuestion,
  isAdmin,
}) {
  const [expandedLevel, setExpandedLevel] = useState(null);
  const [newLevelName, setNewLevelName] = useState('');
  const [levelQuery, setLevelQuery] = useState('');
  const [confirmKey, triggerConfirm] = useConfirmAction();
  const rowRefs = useRef({});

  // gated by the logged-in LINE account's role (Player.role === 'admin'),
  // checked again server-side on every write — this is just the UI message
  if (!isAdmin) {
    return (
      <>
        <h1>จัดการด่าน (แอดมิน)</h1>
        <div className="lede">บัญชีนี้ไม่มีสิทธิ์แอดมิน ต้องล็อกอินด้วยบัญชี LINE ที่ตั้งสิทธิ์แอดมินไว้ในระบบก่อน</div>
      </>
    );
  }

  const toggle = (idx) => {
    const willExpand = expandedLevel !== idx;
    setExpandedLevel(willExpand ? idx : null);
    if (willExpand) {
      requestAnimationFrame(() => rowRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  };

  const handleAddLevel = () => {
    const name = newLevelName.trim() || `ด่านพิเศษ ${levels.length + 1}`;
    onAddLevel(name);
    setNewLevelName('');
    setLevelQuery('');
    const newIdx = levels.length;
    setExpandedLevel(newIdx);
    requestAnimationFrame(() => rowRefs.current[newIdx]?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const q = levelQuery.trim();
  const shownLevels = levels.map((lvl, i) => ({ lvl, i })).filter(({ lvl }) => !q || lvl.province.includes(q));

  return (
    <div className="admin-page">
      <section className="admin-hero">
        <span className="admin-hero-icon"><img src="/icons/ui/gear.webp" alt="" /></span>
        <div className="admin-hero-text">
          <h1>จัดการด่าน</h1>
          <p>แก้แล้วบันทึกเข้าฐานข้อมูลทันที ผู้เล่นทุกคนเห็นค่าใหม่</p>
        </div>
        <div className="admin-stats">
          <span><b>{levels.length}</b>ด่าน</span>
          <span><b>{levels.length * 3}</b>คำถาม</span>
        </div>
      </section>

      <section className="admin-card">
        <h3 className="admin-card-title"><img src="/icons/ui/pin.webp" alt="" />เพิ่มด่านใหม่</h3>
        <div className="admin-row">
          <input
            type="text" className="admin-input" placeholder="ชื่อด่าน เช่น ด่านพิเศษ 1"
            value={newLevelName}
            onChange={(e) => setNewLevelName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleAddLevel(); }}
          />
          <button className="admin-add-btn" type="button" onClick={handleAddLevel}>+ เพิ่มด่าน</button>
        </div>
      </section>

      <section className="admin-card">
        <h3 className="admin-card-title"><img src="/icons/ui/map.webp" alt="" />ด่านทั้งหมด <span className="admin-count">{levels.length}</span></h3>
        <label className="admin-search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.6" /><path d="M15.5 15.5 L20.5 20.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" /></svg>
          <input type="text" placeholder="ค้นหาจังหวัด..." value={levelQuery} onChange={(e) => setLevelQuery(e.target.value)} />
        </label>
        <div className="admin-level-list">
          {shownLevels.map(({ lvl, i }) => (
            <AdminLevelRow
              key={lvl.id ?? i}
              level={lvl}
              index={i}
              isExpanded={expandedLevel === i}
              isLast={i === levels.length - 1}
              onToggle={toggle}
              onFieldChange={onUpdateLevel}
              onSaveQuestions={onUpdateLevelQuestions}
              onDelete={onDeleteLevel}
              confirmKey={confirmKey}
              onConfirmDelete={triggerConfirm}
              rowRef={(el) => { rowRefs.current[i] = el; }}
            />
          ))}
          {shownLevels.length === 0 && <div className="admin-empty">ไม่พบจังหวัด “{q}”</div>}
        </div>
      </section>

      <TFEditor bank={tfBank} onAdd={onAddTFQuestion} onUpdate={onUpdateTFQuestion} onDelete={onDeleteTFQuestion} />
    </div>
  );
}
