import * as SQLite from 'expo-sqlite';

let dbInstance = null;

export async function getDB() {
  if (dbInstance) return dbInstance;
  dbInstance = await SQLite.openDatabaseAsync('englearn.db');
  await dbInstance.execAsync('PRAGMA journal_mode = WAL;');
  await dbInstance.execAsync('PRAGMA foreign_keys = ON;');
  return dbInstance;
}

// Khởi tạo toàn bộ bảng. Gọi 1 lần lúc app start.
export async function initDB() {
  const db = await getDB();
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      icon TEXT DEFAULT '📚',
      color TEXT DEFAULT '#4F8EF7',
      is_active INTEGER DEFAULT 1,
      source_filename TEXT,
      total_weeks INTEGER DEFAULT 10,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vocab (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL,
      topic TEXT,
      week INTEGER DEFAULT 1,
      word TEXT NOT NULL,
      phonetic TEXT,
      meaning_vi TEXT,
      example_en TEXT,
      example_vi TEXT,
      type TEXT,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sentences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL,
      topic TEXT,
      week INTEGER DEFAULT 1,
      sentence_en TEXT NOT NULL,
      sentence_vi TEXT,
      pattern TEXT,
      variations TEXT,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL,
      ref_type TEXT NOT NULL,
      ref_id INTEGER NOT NULL,
      status TEXT DEFAULT 'new',
      ease REAL DEFAULT 2.5,
      interval_days REAL DEFAULT 0,
      reps INTEGER DEFAULT 0,
      lapses INTEGER DEFAULT 0,
      next_review_at INTEGER,
      last_reviewed_at INTEGER,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL,
      topic TEXT,
      week INTEGER,
      lesson_key TEXT,
      completed INTEGER DEFAULT 0,
      score REAL DEFAULT 0,
      completed_at INTEGER,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_vocab_course ON vocab(course_id, week);
    CREATE INDEX IF NOT EXISTS idx_sent_course ON sentences(course_id, week);
    CREATE INDEX IF NOT EXISTS idx_cards_review ON cards(course_id, next_review_at);
    CREATE INDEX IF NOT EXISTS idx_cards_ref ON cards(ref_type, ref_id);
    CREATE INDEX IF NOT EXISTS idx_progress_course ON progress(course_id, week);
  `);
}

export async function getSetting(key, fallback = null) {
  const db = await getDB();
  const row = await db.getFirstAsync('SELECT value FROM settings WHERE key = ?', [key]);
  return row ? row.value : fallback;
}

export async function setSetting(key, value) {
  const db = await getDB();
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = ?',
    [key, String(value), String(value)]
  );
}
