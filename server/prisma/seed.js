import { PrismaClient } from '@prisma/client';
import { buildDefaultLevels, bankLevel, DEFAULT_TF_QUESTIONS } from '../src/defaults.js';

const prisma = new PrismaClient();

async function main() {
  // levels: insert missing ones; a level that already exists is left alone so
  // admin edits survive every deploy — except it gets the question sheet's
  // questions/soil/crop once, while it has no questions yet (migration)
  const levels = buildDefaultLevels();
  const existing = new Map((await prisma.adminLevel.findMany()).map((l) => [l.index, l]));
  let filled = 0;
  for (const lvl of levels) {
    const row = existing.get(lvl.index);
    if (!row) await prisma.adminLevel.create({ data: lvl });
    else if (!Array.isArray(row.questions) || row.questions.length === 0) {
      const bank = bankLevel(row.province);
      if (bank) { await prisma.adminLevel.update({ where: { index: lvl.index }, data: bank }); filled++; }
    }
  }
  if (filled) console.log(`filled questions for ${filled} existing levels`);
  // true/false bank: only when the table is empty (first deploy) — after that
  // it's the admin's to edit
  if ((await prisma.adminTFQuestion.count()) === 0) {
    await prisma.adminTFQuestion.createMany({ data: DEFAULT_TF_QUESTIONS });
    console.log(`seeded ${DEFAULT_TF_QUESTIONS.length} true/false questions`);
  }
  console.log(`seeded ${levels.length} levels`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
