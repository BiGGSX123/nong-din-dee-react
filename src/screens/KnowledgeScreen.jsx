import { useDeferredValue, useMemo, useState } from 'react';
import { soilById, cropById } from '../data/content';
import { LIBRARY_TABS, TOPICS, REGIONS, REGION_OF } from '../data/library';

// คลังความรู้: everything the game asks about, always available.
//  - จังหวัด: all 77 provinces. A province stays locked (no soil, crop or
//    answers shown) until the player has passed its level — then its 3
//    questions open up as a review. Read from the live level config, so
//    admin edits to the questions show here too
//  - ดิน / อนุรักษ์ดิน / ปุ๋ย & พด. / รู้หรือไม่: written topics (src/data/library.js)
//  - one search box that looks through all of it
const placeOf = (p) => (p === 'กรุงเทพมหานคร' ? p : `จังหวัด${p}`);
const norm = (s) => (s || '').toLowerCase().replace(/\s+/g, '');
// search text for the written topics never changes — build it once
const TOPIC_INDEX = TOPICS.map((t) => ({ t, text: norm([t.title, t.summary, ...t.points].join(' ')) }));

// "หัวข้อ — รายละเอียด" → bold lead-in
function Point({ text }) {
  const i = text.indexOf(' — ');
  if (i < 0) return <li>{text}</li>;
  return <li><b>{text.slice(0, i)}</b> — {text.slice(i + 3)}</li>;
}

function TopicCard({ t, open, onToggle }) {
  return (
    <article className={`lib-card ${open ? 'open' : ''}`}>
      <button type="button" className="lib-card-head" onClick={onToggle} aria-expanded={open}>
        <span className="lib-art"><img src={t.img} alt="" loading="lazy" decoding="async" /></span>
        <span className="lib-head-text">
          <b>{t.title}</b>
          <small>{t.summary}</small>
        </span>
        <span className="lib-caret" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M6 9.5 L12 15.5 L18 9.5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      </button>
      {open && (
        <ul className="lib-points">
          {t.points.map((p) => <Point key={p} text={p} />)}
        </ul>
      )}
    </article>
  );
}

function ProvinceCard({ lvl, unlocked, open, onToggle }) {
  const soil = soilById(lvl.soilId);
  const crop = lvl.cropId ? cropById(lvl.cropId) : null;
  const region = REGION_OF.get(lvl.province);
  if (!unlocked) {
    return (
      <article className="lib-card prov locked">
        <div className="lib-card-head">
          <span className="lib-art prov-art"><img className="pa-lock" src="/icons/ui/lock.webp" alt="" /></span>
          <span className="lib-head-text">
            <b>{lvl.province}{region && <em className={`lib-region r-${region.id}`}>{region.label}</em>}</b>
            <small>ผ่านด่านจังหวัดนี้เพื่อปลดล็อกความรู้</small>
          </span>
        </div>
      </article>
    );
  }
  return (
    <article className={`lib-card prov ${open ? 'open' : ''}`}>
      <button type="button" className="lib-card-head" onClick={onToggle} aria-expanded={open}>
        <span className="lib-art prov-art">
          {soil && <img className="pa-soil" src={soil.img} alt="" loading="lazy" decoding="async" />}
          {crop && <img className="pa-crop" src={crop.img} alt="" loading="lazy" decoding="async" />}
        </span>
        <span className="lib-head-text">
          <b>{lvl.province}{region && <em className={`lib-region r-${region.id}`}>{region.label}</em>}</b>
          <small>{[soil?.nameTh, crop?.nameTh].filter(Boolean).join(' · ')}</small>
        </span>
        <span className="lib-caret" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M6 9.5 L12 15.5 L18 9.5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      </button>
      {open && (
        <ol className="lib-qa">
          {(lvl.questions || []).map((q, i) => (
            <li key={i}>
              <span className="qa-q"><i>ถาม</i>{q.q}</span>
              <span className="qa-a"><i>ตอบ</i>{q.choices?.[q.answer]}</span>
            </li>
          ))}
          <li className="qa-note">ทบทวนจากด่านที่ผ่านแล้ว · ดินและพืชประจำ{placeOf(lvl.province)}: <b>{soil?.nameTh}</b>{crop && <> · <b>{crop.nameTh}</b></>}</li>
        </ol>
      )}
    </article>
  );
}

export default function KnowledgeScreen({ levels = [], levelStatus = [] }) {
  const [tab, setTab] = useState('province');
  const [region, setRegion] = useState('all');
  const [query, setQuery] = useState('');
  const [openIds, setOpenIds] = useState(() => new Set());
  const toggle = (id) => setOpenIds((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  // typing stays instant: results re-render from a deferred copy of the query
  const q = norm(useDeferredValue(query));
  // provinces sorted + their search text, rebuilt only when levels/progress
  // change (not per keystroke). A locked province is findable by name only —
  // its answers stay hidden until the level is passed
  const provIndex = useMemo(() => levels
    .map((l, i) => {
      const unlocked = Boolean(levelStatus[i]?.completed);
      const text = norm(unlocked
        ? [l.province, soilById(l.soilId)?.nameTh, l.cropId && cropById(l.cropId)?.nameTh,
          ...(l.questions || []).flatMap((x) => [x.q, x.choices?.[x.answer]])].join(' ')
        : l.province);
      return { l, unlocked, text, region: REGION_OF.get(l.province)?.id };
    })
    .sort((a, b) => a.l.province.localeCompare(b.l.province, 'th')), [levels, levelStatus]);
  const unlockedCount = provIndex.filter((p) => p.unlocked).length;

  const searching = q.length > 0;
  const foundTopics = searching ? TOPIC_INDEX.filter((x) => x.text.includes(q)).map((x) => x.t) : [];
  const foundProv = searching ? provIndex.filter((p) => p.text.includes(q)) : [];
  const shownProv = region === 'all' ? provIndex : provIndex.filter((p) => p.region === region);

  return (
    <>
      <section className="know-banner">
        <div className="know-banner-text">
          <span className="know-banner-tag"><img src="/icons/ui/book.webp" alt="" />คลังความรู้</span>
          <h1>คลังความรู้ดินไทย</h1>
          <p>ครบทุกเรื่องในเกม ทั้ง 77 จังหวัด · จากกรมพัฒนาที่ดิน</p>
        </div>
        <img className="know-banner-mascot" src="/mascot/nong-din-dee-thinking.webp" alt="" />
      </section>

      <label className="lib-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.6" /><path d="M15.5 15.5 L20.5 20.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" /></svg>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหา เช่น ดินเค็ม, พด.1, เชียงใหม่, หญ้าแฝก" aria-label="ค้นหาความรู้" />
        {query && <button type="button" className="lib-search-clear" onClick={() => setQuery('')} aria-label="ล้างคำค้น">✕</button>}
      </label>

      {searching ? (
        <div className="know-list lib-results" key="search">
          {foundTopics.length + foundProv.length === 0 && (
            <div className="lib-empty">
              <img src="/mascot/nong-din-dee-thinking.webp" alt="" />
              <span>ไม่พบ "{query}" ลองคำอื่น เช่น ชื่อจังหวัด ชื่อดิน หรือชื่อพืช</span>
            </div>
          )}
          {foundTopics.length > 0 && <h3 className="lib-group">ความรู้ <span>{foundTopics.length}</span></h3>}
          {foundTopics.map((t) => <TopicCard key={t.id} t={t} open={openIds.has(t.id)} onToggle={() => toggle(t.id)} />)}
          {foundProv.length > 0 && <h3 className="lib-group">จังหวัด <span>{foundProv.length}</span></h3>}
          {foundProv.map(({ l, unlocked }) => <ProvinceCard key={l.id} lvl={l} unlocked={unlocked} open={openIds.has(`p${l.id}`)} onToggle={() => toggle(`p${l.id}`)} />)}
        </div>
      ) : (
        <>
          <div className="know-tabs lib-tabs" role="tablist">
            {LIBRARY_TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`know-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
                <img className="know-tab-icon" src={t.img} alt="" />{t.label}
              </button>
            ))}
          </div>

          {tab === 'province' ? (
            <div className="know-list" key="province">
              <div className="lib-regions" role="group" aria-label="ภาค">
                {[{ id: 'all', label: 'ทั้งหมด' }, ...REGIONS].map((r) => (
                  <button key={r.id} type="button" className={`lib-region-chip ${region === r.id ? 'on' : ''}`} onClick={() => setRegion(r.id)}>
                    {r.label}
                  </button>
                ))}
              </div>
              <p className="lib-hint">ปลดล็อกแล้ว <b>{unlockedCount}</b>/{provIndex.length} จังหวัด</p>
              {shownProv.map(({ l, unlocked }) => <ProvinceCard key={l.id} lvl={l} unlocked={unlocked} open={openIds.has(`p${l.id}`)} onToggle={() => toggle(`p${l.id}`)} />)}
            </div>
          ) : (
            <div className="know-list" key={tab}>
              {TOPICS.filter((t) => t.tab === tab).map((t) => <TopicCard key={t.id} t={t} open={openIds.has(t.id)} onToggle={() => toggle(t.id)} />)}
            </div>
          )}
        </>
      )}
    </>
  );
}
