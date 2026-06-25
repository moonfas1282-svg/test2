import * as FileSystem from 'expo-file-system';
import * as XLSX from 'xlsx';
import { getDB } from './schema';
import { createCourse } from './courses';

// Tên sheet app sẽ tìm (khớp file mẫu KhoTuVung_Mau.xlsx)
const VOCAB_SHEETS = ['TuVung', 'tuvung', 'Vocab', 'vocab', 'Từ vựng'];
const SENT_SHEETS = ['MauCau', 'maucau', 'Sentences', 'sentences', 'Mẫu câu'];

function findSheet(wb, candidates) {
  for (const name of wb.SheetNames) {
    const lower = name.trim().toLowerCase();
    if (candidates.some((c) => c.toLowerCase() === lower)) return wb.Sheets[name];
  }
  return null;
}

// Chuẩn hóa key cột (bỏ dấu cách, lowercase)
function normRow(row) {
  const out = {};
  for (const k of Object.keys(row)) {
    out[k.trim().toLowerCase()] = typeof row[k] === 'string' ? row[k].trim() : row[k];
  }
  return out;
}

// Đọc file Excel -> trả về data + báo cáo lỗi (KHÔNG ghi DB)
export async function parseExcel(fileUri) {
  const b64 = await FileSystem.readAsStringAsync(fileUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const wb = XLSX.read(b64, { type: 'base64' });

  const vocabSheet = findSheet(wb, VOCAB_SHEETS);
  const sentSheet = findSheet(wb, SENT_SHEETS);

  if (!vocabSheet) {
    return {
      ok: false,
      error: 'Không tìm thấy sheet "TuVung". Kiểm tra lại tên sheet trong file Excel.',
    };
  }

  const vocabRaw = XLSX.utils.sheet_to_json(vocabSheet, { defval: '' }).map(normRow);
  const sentRaw = sentSheet
    ? XLSX.utils.sheet_to_json(sentSheet, { defval: '' }).map(normRow)
    : [];

  const vocab = [];
  const sentences = [];
  const warnings = [];

  // Các dòng ví dụ mẫu hay gặp -> cảnh báo nếu user quên xóa
  const sampleWords = ['boarding pass', 'luggage', 'reservation', 'check-out', 'delayed'];

  vocabRaw.forEach((r, i) => {
    const word = String(r.word || '').trim();
    const meaning = String(r.meaning_vi || '').trim();
    const rowNum = i + 2; // +2 vì header dòng 1, index từ 0

    if (!word) {
      if (meaning) warnings.push(`Dòng ${rowNum} (TuVung): thiếu từ, bỏ qua.`);
      return;
    }
    if (!meaning) {
      warnings.push(`Dòng ${rowNum} (TuVung): "${word}" thiếu nghĩa, bỏ qua.`);
      return;
    }
    vocab.push({
      topic: String(r.topic || 'general').trim().toLowerCase(),
      week: parseInt(r.week, 10) || 1,
      word,
      phonetic: String(r.phonetic || '').trim(),
      meaning_vi: meaning,
      example_en: String(r.example_en || '').trim(),
      example_vi: String(r.example_vi || '').trim(),
      type: String(r.type || '').trim(),
    });
  });

  sentRaw.forEach((r, i) => {
    const en = String(r.sentence_en || '').trim();
    const rowNum = i + 2;
    if (!en) return;
    const variations = [r.variation_1, r.variation_2, r.variation_3]
      .map((v) => String(v || '').trim())
      .filter(Boolean);
    sentences.push({
      topic: String(r.topic || 'general').trim().toLowerCase(),
      week: parseInt(r.week, 10) || 1,
      sentence_en: en,
      sentence_vi: String(r.sentence_vi || '').trim(),
      pattern: String(r.pattern || '').trim(),
      variations: JSON.stringify(variations),
    });
  });

  if (vocab.length === 0) {
    return { ok: false, error: 'Không đọc được từ vựng hợp lệ nào trong file.' };
  }

  // cảnh báo nếu còn dòng mẫu
  const sampleLeft = vocab.filter((v) => sampleWords.includes(v.word.toLowerCase()));
  if (sampleLeft.length >= 3) {
    warnings.unshift('Có vẻ file còn các dòng VÍ DỤ mẫu chưa xóa (boarding pass, luggage...).');
  }

  const weeks = [...new Set(vocab.map((v) => v.week))].sort((a, b) => a - b);
  const topics = [...new Set(vocab.map((v) => v.topic))];

  return {
    ok: true,
    vocab,
    sentences,
    warnings,
    stats: {
      vocab_count: vocab.length,
      sentence_count: sentences.length,
      weeks: weeks.length,
      topics: topics.length,
      week_list: weeks,
    },
  };
}

// Ghi data đã parse vào DB thành 1 khóa mới
export async function importAsCourse(parsed, { name, icon, color, source_filename }) {
  const db = await getDB();
  const totalWeeks = parsed.stats.weeks || 10;
  const courseId = await createCourse({ name, icon, color, source_filename, total_weeks: totalWeeks });

  await db.withTransactionAsync(async () => {
    for (const v of parsed.vocab) {
      const res = await db.runAsync(
        'INSERT INTO vocab (course_id, topic, week, word, phonetic, meaning_vi, example_en, example_vi, type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [courseId, v.topic, v.week, v.word, v.phonetic, v.meaning_vi, v.example_en, v.example_vi, v.type]
      );
      // tạo card spaced repetition cho mỗi từ
      await db.runAsync(
        "INSERT INTO cards (course_id, ref_type, ref_id, status, next_review_at) VALUES (?, 'vocab', ?, 'new', NULL)",
        [courseId, res.lastInsertRowId]
      );
    }
    for (const s of parsed.sentences) {
      await db.runAsync(
        'INSERT INTO sentences (course_id, topic, week, sentence_en, sentence_vi, pattern, variations) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [courseId, s.topic, s.week, s.sentence_en, s.sentence_vi, s.pattern, s.variations]
      );
    }
  });

  return courseId;
}
