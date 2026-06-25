import { getDB } from './schema';

export async function createCourse({ name, icon = '📚', color = '#4F8EF7', source_filename = '', total_weeks = 10 }) {
  const db = await getDB();
  const res = await db.runAsync(
    'INSERT INTO courses (name, icon, color, source_filename, total_weeks, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [name, icon, color, source_filename, total_weeks, Date.now()]
  );
  return res.lastInsertRowId;
}

export async function listCourses() {
  const db = await getDB();
  const courses = await db.getAllAsync('SELECT * FROM courses ORDER BY is_active DESC, created_at DESC');
  // gắn thống kê cho mỗi khóa
  for (const c of courses) {
    const v = await db.getFirstAsync('SELECT COUNT(*) as n FROM vocab WHERE course_id = ?', [c.id]);
    const s = await db.getFirstAsync('SELECT COUNT(*) as n FROM sentences WHERE course_id = ?', [c.id]);
    const due = await db.getFirstAsync(
      'SELECT COUNT(*) as n FROM cards WHERE course_id = ? AND next_review_at IS NOT NULL AND next_review_at <= ?',
      [c.id, Date.now()]
    );
    const learned = await db.getFirstAsync(
      "SELECT COUNT(*) as n FROM cards WHERE course_id = ? AND status = 'review'",
      [c.id]
    );
    const totalCards = await db.getFirstAsync('SELECT COUNT(*) as n FROM cards WHERE course_id = ?', [c.id]);
    c.vocab_count = v.n;
    c.sentence_count = s.n;
    c.due_count = due.n;
    c.learned_count = learned.n;
    c.total_cards = totalCards.n;
    c.progress_pct = totalCards.n > 0 ? Math.round((learned.n / totalCards.n) * 100) : 0;
  }
  return courses;
}

export async function getCourse(courseId) {
  const db = await getDB();
  return db.getFirstAsync('SELECT * FROM courses WHERE id = ?', [courseId]);
}

export async function setCourseActive(courseId, isActive) {
  const db = await getDB();
  await db.runAsync('UPDATE courses SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, courseId]);
}

export async function renameCourse(courseId, name) {
  const db = await getDB();
  await db.runAsync('UPDATE courses SET name = ? WHERE id = ?', [name, courseId]);
}

export async function deleteCourse(courseId) {
  const db = await getDB();
  // ON DELETE CASCADE lo phần vocab/sentences/cards/progress
  await db.runAsync('DELETE FROM courses WHERE id = ?', [courseId]);
}

// Đếm số tuần thực có trong khóa (dựa trên data)
export async function getCourseWeeks(courseId) {
  const db = await getDB();
  const rows = await db.getAllAsync(
    'SELECT DISTINCT week FROM vocab WHERE course_id = ? ORDER BY week',
    [courseId]
  );
  return rows.map((r) => r.week);
}

// Lấy danh sách topic theo tuần kèm tiến độ
export async function getTopicsByWeek(courseId, week) {
  const db = await getDB();
  const topics = await db.getAllAsync(
    'SELECT DISTINCT topic FROM vocab WHERE course_id = ? AND week = ? ORDER BY topic',
    [courseId, week]
  );
  const result = [];
  for (const t of topics) {
    const vc = await db.getFirstAsync(
      'SELECT COUNT(*) as n FROM vocab WHERE course_id = ? AND week = ? AND topic = ?',
      [courseId, week, t.topic]
    );
    const prog = await db.getFirstAsync(
      'SELECT completed, score FROM progress WHERE course_id = ? AND week = ? AND topic = ? AND lesson_key = ?',
      [courseId, week, t.topic, 'topic_complete']
    );
    result.push({
      topic: t.topic,
      vocab_count: vc.n,
      completed: prog ? prog.completed : 0,
      score: prog ? prog.score : 0,
    });
  }
  return result;
}
