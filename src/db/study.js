import { getDB } from './schema';
import { schedule } from './srs';

// ===== HÀNG ĐỢI ÔN TẬP =====
// Lấy các card tới hạn ôn hôm nay (ưu tiên 'không nhớ'/learning lên đầu)
export async function getDueCards(courseId, limit = 20) {
  const db = await getDB();
  const now = Date.now();
  const rows = await db.getAllAsync(
    `SELECT c.*, v.word, v.phonetic, v.meaning_vi, v.example_en, v.example_vi
     FROM cards c
     JOIN vocab v ON c.ref_id = v.id AND c.ref_type = 'vocab'
     WHERE c.course_id = ?
       AND c.next_review_at IS NOT NULL
       AND c.next_review_at <= ?
     ORDER BY CASE WHEN c.status = 'learning' THEN 0 ELSE 1 END, c.next_review_at ASC
     LIMIT ?`,
    [courseId, now, limit]
  );
  return rows;
}

export async function countDueCards(courseId) {
  const db = await getDB();
  const r = await db.getFirstAsync(
    'SELECT COUNT(*) as n FROM cards WHERE course_id = ? AND next_review_at IS NOT NULL AND next_review_at <= ?',
    [courseId, Date.now()]
  );
  return r.n;
}

// Lưu kết quả ôn 1 card
export async function reviewCard(cardId, grade) {
  const db = await getDB();
  const card = await db.getFirstAsync('SELECT * FROM cards WHERE id = ?', [cardId]);
  if (!card) return;
  const next = schedule(card, grade);
  await db.runAsync(
    `UPDATE cards SET ease = ?, interval_days = ?, reps = ?, lapses = ?,
       status = ?, next_review_at = ?, last_reviewed_at = ? WHERE id = ?`,
    [next.ease, next.interval_days, next.reps, next.lapses, next.status,
     next.next_review_at, next.last_reviewed_at, cardId]
  );
  return next;
}

// ===== BÀI HỌC MỚI (theo topic) =====
// Lấy 1 bài học: các từ 'new' của 1 topic chưa học
export async function getNextLesson(courseId) {
  const db = await getDB();
  // tìm topic đầu tiên còn từ 'new', theo thứ tự week rồi topic
  const row = await db.getFirstAsync(
    `SELECT v.week, v.topic
     FROM cards c JOIN vocab v ON c.ref_id = v.id AND c.ref_type='vocab'
     WHERE c.course_id = ? AND c.status = 'new'
     ORDER BY v.week ASC, v.topic ASC
     LIMIT 1`,
    [courseId]
  );
  if (!row) return null;
  return getLessonContent(courseId, row.week, row.topic);
}

export async function getLessonContent(courseId, week, topic) {
  const db = await getDB();
  const vocab = await db.getAllAsync(
    `SELECT c.id as card_id, v.*
     FROM vocab v JOIN cards c ON c.ref_id = v.id AND c.ref_type='vocab'
     WHERE v.course_id = ? AND v.week = ? AND v.topic = ?
     ORDER BY v.id LIMIT 10`,
    [courseId, week, topic]
  );
  const sentences = await db.getAllAsync(
    'SELECT * FROM sentences WHERE course_id = ? AND week = ? AND topic = ? ORDER BY id LIMIT 6',
    [courseId, week, topic]
  );
  return { week, topic, vocab, sentences };
}

// Đánh dấu các card trong bài là đã học (status: new -> review), hẹn ôn lần đầu
export async function startCardsForLesson(cardIds) {
  if (!cardIds || cardIds.length === 0) return;
  const db = await getDB();
  const now = Date.now();
  const placeholders = cardIds.map(() => '?').join(',');
  await db.runAsync(
    `UPDATE cards SET status = 'review', next_review_at = ?, reps = 0, interval_days = 1
     WHERE id IN (${placeholders}) AND status = 'new'`,
    [now, ...cardIds]
  );
}

// Lưu kết quả hoàn thành 1 topic
export async function saveTopicProgress(courseId, week, topic, score) {
  const db = await getDB();
  const existing = await db.getFirstAsync(
    'SELECT id FROM progress WHERE course_id = ? AND week = ? AND topic = ? AND lesson_key = ?',
    [courseId, week, topic, 'topic_complete']
  );
  if (existing) {
    await db.runAsync(
      'UPDATE progress SET completed = 1, score = ?, completed_at = ? WHERE id = ?',
      [score, Date.now(), existing.id]
    );
  } else {
    await db.runAsync(
      'INSERT INTO progress (course_id, week, topic, lesson_key, completed, score, completed_at) VALUES (?, ?, ?, ?, 1, ?, ?)',
      [courseId, week, topic, 'topic_complete', score, Date.now()]
    );
  }
}

// Thống kê tổng cho màn Home của 1 khóa
export async function getCourseStats(courseId) {
  const db = await getDB();
  const due = await countDueCards(courseId);
  const newCount = await db.getFirstAsync(
    "SELECT COUNT(*) as n FROM cards WHERE course_id = ? AND status = 'new'",
    [courseId]
  );
  const learned = await db.getFirstAsync(
    "SELECT COUNT(*) as n FROM cards WHERE course_id = ? AND status = 'review'",
    [courseId]
  );
  const total = await db.getFirstAsync('SELECT COUNT(*) as n FROM cards WHERE course_id = ?', [courseId]);
  const topicsDone = await db.getFirstAsync(
    'SELECT COUNT(*) as n FROM progress WHERE course_id = ? AND completed = 1',
    [courseId]
  );
  return {
    due,
    new_count: newCount.n,
    learned: learned.n,
    total: total.n,
    topics_done: topicsDone.n,
    progress_pct: total.n > 0 ? Math.round((learned.n / total.n) * 100) : 0,
  };
}

// Build câu hỏi trắc nghiệm cho 1 từ (nghe/đọc chọn nghĩa)
export async function buildQuiz(courseId, vocab) {
  const db = await getDB();
  // lấy 3 nghĩa khác làm đáp án nhiễu
  const distractors = await db.getAllAsync(
    'SELECT meaning_vi FROM vocab WHERE course_id = ? AND id != ? AND meaning_vi != ? ORDER BY RANDOM() LIMIT 3',
    [courseId, vocab.id, vocab.meaning_vi]
  );
  const options = [vocab.meaning_vi, ...distractors.map((d) => d.meaning_vi)];
  // xáo trộn
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { word: vocab.word, phonetic: vocab.phonetic, correct: vocab.meaning_vi, options };
}
