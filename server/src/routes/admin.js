import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAdminRole } from '../auth.js';

export const adminRouter = Router();

// GET is public — every player needs this to play, not just admins.
// Only the mutating routes below (PUT/POST/DELETE) require an admin role.
adminRouter.get('/config', async (req, res) => {
  const [levels, tfQuestions] = await Promise.all([
    prisma.adminLevel.findMany({ orderBy: { index: 'asc' } }),
    prisma.adminTFQuestion.findMany({ orderBy: { id: 'asc' }, select: { id: true, level: true, text: true, answer: true } }),
  ]);
  res.json({ levels, tfQuestions });
});

adminRouter.use(requireAdminRole);

/* ---------------- levels ---------------- */
// a level's quiz: exactly 3 questions, each with text, 3 non-empty choices
// and the index of the correct one
function validQuestions(qs) {
  const str = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 500;
  return Array.isArray(qs) && qs.length === 3 && qs.every((q) => q && str(q.q)
    && Array.isArray(q.choices) && q.choices.length === 3 && q.choices.every(str)
    && Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 2);
}

adminRouter.put('/levels/:index', async (req, res) => {
  const index = Number(req.params.index);
  const { province, soilId, cropId, questions } = req.body || {};
  if (questions !== undefined && !validQuestions(questions)) {
    return res.status(400).json({ error: 'questions must be 3 × { q, choices[3], answer 0-2 } with no empty text' });
  }
  const data = { province, soilId, cropId };
  if (questions !== undefined) data.questions = questions.map((q) => ({ q: q.q.trim(), choices: q.choices.map((c) => c.trim()), answer: q.answer }));
  const level = await prisma.adminLevel.update({ where: { index }, data });
  res.json({ level });
});

adminRouter.post('/levels', async (req, res) => {
  const count = await prisma.adminLevel.count();
  const level = await prisma.adminLevel.create({
    data: {
      index: count,
      province: (req.body && req.body.province) || `ด่านพิเศษ ${count + 1}`,
      soilId: 'lowland-clay',
      cropId: 'rice',
      questions: [1, 2, 3].map((n) => ({ q: `คำถามข้อ ${n}`, choices: ['คำตอบที่ถูก', 'ตัวเลือก 2', 'ตัวเลือก 3'], answer: 0 })),
    },
  });
  res.json({ level });
});

// only the last level may be deleted, same rule the localStorage version enforced
adminRouter.delete('/levels/:index', async (req, res) => {
  const index = Number(req.params.index);
  const count = await prisma.adminLevel.count();
  if (index !== count - 1) return res.status(400).json({ error: 'only the last level can be deleted' });
  await prisma.adminLevel.delete({ where: { index } });
  res.json({ ok: true });
});

/* ---------------- ถูก หรือ ผิด statements ---------------- */
const TF_LEVEL_IDS = ['easy', 'medium', 'hard'];
const TF_MIN_PER_LEVEL = 10; // a round asks 10, so a level can't go below that
const tfText = (v) => (typeof v === 'string' && v.trim().length > 0 && v.length <= 500 ? v.trim() : null);

adminRouter.post('/tf-questions', async (req, res) => {
  const { level, text, answer } = req.body || {};
  if (!TF_LEVEL_IDS.includes(level) || !tfText(text) || typeof answer !== 'boolean') {
    return res.status(400).json({ error: 'need level (easy|medium|hard), non-empty text and answer true/false' });
  }
  const question = await prisma.adminTFQuestion.create({ data: { level, text: tfText(text), answer }, select: { id: true, level: true, text: true, answer: true } });
  res.json({ question });
});

adminRouter.put('/tf-questions/:id', async (req, res) => {
  const id = Number(req.params.id);
  const { text, answer } = req.body || {};
  const data = {};
  if (text !== undefined) { if (!tfText(text)) return res.status(400).json({ error: 'text must not be empty' }); data.text = tfText(text); }
  if (answer !== undefined) { if (typeof answer !== 'boolean') return res.status(400).json({ error: 'answer must be true/false' }); data.answer = answer; }
  const question = await prisma.adminTFQuestion.update({ where: { id }, data, select: { id: true, level: true, text: true, answer: true } });
  res.json({ question });
});

adminRouter.delete('/tf-questions/:id', async (req, res) => {
  const id = Number(req.params.id);
  const q = await prisma.adminTFQuestion.findUnique({ where: { id } });
  if (!q) return res.status(404).json({ error: 'not found' });
  const left = await prisma.adminTFQuestion.count({ where: { level: q.level } });
  if (left <= TF_MIN_PER_LEVEL) return res.status(400).json({ error: `each level needs at least ${TF_MIN_PER_LEVEL} questions` });
  await prisma.adminTFQuestion.delete({ where: { id } });
  res.json({ ok: true });
});
