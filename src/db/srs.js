// Spaced Repetition Engine - SM-2 rút gọn (kiểu Anki)
// 4 mức đánh giá: 0=Không nhớ, 1=Mơ hồ, 2=Nhớ, 3=Rất dễ

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_EASE = 1.3;

// Tính trạng thái mới của card sau khi người học đánh giá
export function schedule(card, grade) {
  let { ease, interval_days, reps, lapses } = card;
  ease = ease || 2.5;
  interval_days = interval_days || 0;
  reps = reps || 0;
  lapses = lapses || 0;

  const now = Date.now();
  let next_review_at;
  let status;

  if (grade === 0) {
    // Không nhớ -> reset, ôn lại trong 10 phút cùng buổi
    lapses += 1;
    reps = 0;
    interval_days = 0;
    ease = Math.max(MIN_EASE, ease - 0.2);
    next_review_at = now + 10 * 60 * 1000;
    status = 'learning';
  } else if (grade === 1) {
    // Mơ hồ -> 1 ngày
    reps += 1;
    ease = Math.max(MIN_EASE, ease - 0.15);
    interval_days = 1;
    next_review_at = now + interval_days * DAY_MS;
    status = 'review';
  } else {
    // Nhớ (2) hoặc Rất dễ (3)
    reps += 1;
    if (grade === 3) ease = ease + 0.15;

    if (reps === 1) {
      interval_days = grade === 3 ? 3 : 1;
    } else if (reps === 2) {
      interval_days = grade === 3 ? 7 : 3;
    } else {
      interval_days = Math.round(interval_days * ease * (grade === 3 ? 1.3 : 1));
    }
    // chu kỳ mục tiêu: 1 -> 3 -> 7 -> 14 -> 30...
    interval_days = Math.min(interval_days, 180);
    next_review_at = now + interval_days * DAY_MS;
    status = 'review';
  }

  return {
    ease,
    interval_days,
    reps,
    lapses,
    status,
    next_review_at,
    last_reviewed_at: now,
  };
}

export const GRADES = [
  { value: 0, label: 'Không nhớ', emoji: '😵', color: '#E5484D' },
  { value: 1, label: 'Mơ hồ', emoji: '😐', color: '#F76808' },
  { value: 2, label: 'Nhớ', emoji: '🙂', color: '#46A758' },
  { value: 3, label: 'Rất dễ', emoji: '😎', color: '#0090FF' },
];
