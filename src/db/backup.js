import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { getDB } from './schema';

const BACKUP_VERSION = 1;

// Xuất toàn bộ khóa + tiến độ ra file JSON
export async function exportBackup() {
  const db = await getDB();
  const courses = await db.getAllAsync('SELECT * FROM courses');
  const vocab = await db.getAllAsync('SELECT * FROM vocab');
  const sentences = await db.getAllAsync('SELECT * FROM sentences');
  const cards = await db.getAllAsync('SELECT * FROM cards');
  const progress = await db.getAllAsync('SELECT * FROM progress');
  const settings = await db.getAllAsync('SELECT * FROM settings');

  const payload = {
    version: BACKUP_VERSION,
    exported_at: Date.now(),
    data: { courses, vocab, sentences, cards, progress, settings },
  };

  const date = new Date().toISOString().slice(0, 10);
  const fileUri = `${FileSystem.documentDirectory}englearn_backup_${date}.json`;
  await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(payload), {
    encoding: FileSystem.EncodingType.UTF8,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/json',
      dialogTitle: 'Lưu backup EngLearn',
    });
  }
  return fileUri;
}

// Nhập từ file backup. mode: 'replace' xóa hết rồi nạp, 'merge' giữ cũ thêm mới
export async function importBackup(mode = 'replace') {
  const pick = await DocumentPicker.getDocumentAsync({
    type: 'application/json',
    copyToCacheDirectory: true,
  });
  if (pick.canceled) return { ok: false, canceled: true };

  const uri = pick.assets[0].uri;
  const raw = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.UTF8 });
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'File backup không hợp lệ.' };
  }
  if (!payload.data || !payload.data.courses) {
    return { ok: false, error: 'File backup sai định dạng.' };
  }

  const db = await getDB();
  const d = payload.data;

  await db.withTransactionAsync(async () => {
    if (mode === 'replace') {
      await db.execAsync(
        'DELETE FROM cards; DELETE FROM progress; DELETE FROM vocab; DELETE FROM sentences; DELETE FROM courses; DELETE FROM settings;'
      );
    }
    // map id cũ -> id mới để giữ quan hệ
    const courseIdMap = {};
    for (const c of d.courses) {
      const res = await db.runAsync(
        'INSERT INTO courses (name, icon, color, is_active, source_filename, total_weeks, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [c.name, c.icon, c.color, c.is_active, c.source_filename, c.total_weeks || 10, c.created_at]
      );
      courseIdMap[c.id] = res.lastInsertRowId;
    }
    const vocabIdMap = {};
    for (const v of d.vocab) {
      const res = await db.runAsync(
        'INSERT INTO vocab (course_id, topic, week, word, phonetic, meaning_vi, example_en, example_vi, type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [courseIdMap[v.course_id], v.topic, v.week, v.word, v.phonetic, v.meaning_vi, v.example_en, v.example_vi, v.type]
      );
      vocabIdMap[v.id] = res.lastInsertRowId;
    }
    for (const s of d.sentences) {
      await db.runAsync(
        'INSERT INTO sentences (course_id, topic, week, sentence_en, sentence_vi, pattern, variations) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [courseIdMap[s.course_id], s.topic, s.week, s.sentence_en, s.sentence_vi, s.pattern, s.variations]
      );
    }
    for (const card of d.cards) {
      await db.runAsync(
        'INSERT INTO cards (course_id, ref_type, ref_id, status, ease, interval_days, reps, lapses, next_review_at, last_reviewed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [courseIdMap[card.course_id], card.ref_type, vocabIdMap[card.ref_id] || card.ref_id,
         card.status, card.ease, card.interval_days, card.reps, card.lapses, card.next_review_at, card.last_reviewed_at]
      );
    }
    for (const p of d.progress) {
      await db.runAsync(
        'INSERT INTO progress (course_id, topic, week, lesson_key, completed, score, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [courseIdMap[p.course_id], p.topic, p.week, p.lesson_key, p.completed, p.score, p.completed_at]
      );
    }
    if (mode === 'replace' && d.settings) {
      for (const st of d.settings) {
        await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [st.key, st.value]);
      }
    }
  });

  return { ok: true, courses: d.courses.length };
}
