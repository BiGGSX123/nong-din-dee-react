// default game content: the 77 provinces with their questions, soil and crop
// sticker, plus the true/false bank — both generated from LDD's question sheet
// (LDD_Soil_Quest_Questions_77Provinces_TF.xlsx) into ./data/*.json
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// 77 provinces × 3 questions, plus each province's soil + crop sticker
const PROVINCE_BANK = require('./data/provinceQuestions.json');
const BANK_BY_PROVINCE = new Map(PROVINCE_BANK.map((p) => [p.province, p]));

// the sheet's 90 true/false statements (30 per level), as AdminTFQuestion rows
const TF_BANK = require('./data/tfQuestions.json');
export const DEFAULT_TF_QUESTIONS = ['easy', 'medium', 'hard']
  .flatMap((level) => TF_BANK[level].map((q) => ({ level, text: q.text, answer: q.answer })));

// level index = position in this list (Thai alphabetical)
const PROVINCES = [
  'กรุงเทพมหานคร', 'กระบี่', 'กาญจนบุรี', 'กาฬสินธุ์', 'กำแพงเพชร', 'ขอนแก่น', 'จันทบุรี', 'ฉะเชิงเทรา', 'ชลบุรี', 'ชัยนาท',
  'ชัยภูมิ', 'ชุมพร', 'เชียงราย', 'เชียงใหม่', 'ตรัง', 'ตราด', 'ตาก', 'นครนายก', 'นครปฐม', 'นครพนม',
  'นครราชสีมา', 'นครศรีธรรมราช', 'นครสวรรค์', 'นนทบุรี', 'นราธิวาส', 'น่าน', 'บึงกาฬ', 'บุรีรัมย์', 'ปทุมธานี', 'ประจวบคีรีขันธ์',
  'ปราจีนบุรี', 'ปัตตานี', 'พระนครศรีอยุธยา', 'พะเยา', 'พังงา', 'พัทลุง', 'พิจิตร', 'พิษณุโลก', 'เพชรบุรี', 'เพชรบูรณ์',
  'แพร่', 'ภูเก็ต', 'มหาสารคาม', 'มุกดาหาร', 'แม่ฮ่องสอน', 'ยโสธร', 'ยะลา', 'ร้อยเอ็ด', 'ระนอง', 'ระยอง',
  'ราชบุรี', 'ลพบุรี', 'ลำปาง', 'ลำพูน', 'เลย', 'ศรีสะเกษ', 'สกลนคร', 'สงขลา', 'สตูล', 'สมุทรปราการ',
  'สมุทรสงคราม', 'สมุทรสาคร', 'สระแก้ว', 'สระบุรี', 'สิงห์บุรี', 'สุโขทัย', 'สุพรรณบุรี', 'สุราษฎร์ธานี', 'สุรินทร์', 'หนองคาย',
  'หนองบัวลำภู', 'อ่างทอง', 'อำนาจเจริญ', 'อุดรธานี', 'อุตรดิตถ์', 'อุทัยธานี', 'อุบลราชธานี',
];

// the parts of a level that come from the question sheet
export function bankLevel(province) {
  const b = BANK_BY_PROVINCE.get(province);
  return b ? { soilId: b.soilId, cropId: b.cropId, questions: b.questions } : null;
}

export function buildDefaultLevels() {
  return PROVINCES.map((province, index) => ({
    index,
    province,
    ...(bankLevel(province) ?? { soilId: 'lowland-clay', cropId: 'rice', questions: [] }),
  }));
}
