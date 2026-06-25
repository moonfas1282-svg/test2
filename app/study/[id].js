import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useRouter, useLocalSearchParams, Stack } from 'expo-router';
import { getNextLesson, getLessonContent, startCardsForLesson, saveTopicProgress, buildQuiz } from '../../src/db/study';
import { speak, stopSpeaking } from '../../src/tts';
import { Btn, Loading, Empty } from '../../src/components/UI';
import { theme } from '../../src/theme';

// Các phase trong 1 bài
const PHASES = ['intro', 'learn', 'listen', 'arrange', 'test', 'done'];

export default function Study() {
  const { id, week, topic } = useLocalSearchParams();
  const courseId = parseInt(id, 10);
  const router = useRouter();
  const [lesson, setLesson] = useState(undefined);
  const [phase, setPhase] = useState('intro');

  useEffect(() => {
    (async () => {
      let l;
      if (week && topic) l = await getLessonContent(courseId, parseInt(week, 10), topic);
      else l = await getNextLesson(courseId);
      setLesson(l);
    })();
    return () => stopSpeaking();
  }, [courseId, week, topic]);

  if (lesson === undefined) return <Loading text="Đang chuẩn bị bài học..." />;
  if (!lesson || lesson.vocab.length === 0) {
    return (
      <View style={styles.container}>
        <Empty icon="🎉" title="Hết bài mới rồi!" subtitle="Bạn đã học hết các từ mới. Quay lại ôn tập để nhớ lâu hơn." />
        <View style={{ padding: theme.space.md }}>
          <Btn title="Quay lại" onPress={() => router.back()} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: `${lesson.topic}` }} />
      {phase === 'intro' && <Intro lesson={lesson} onNext={() => setPhase('learn')} />}
      {phase === 'learn' && <Learn lesson={lesson} onNext={() => setPhase('listen')} />}
      {phase === 'listen' && <Listen courseId={courseId} lesson={lesson} onNext={() => setPhase('arrange')} />}
      {phase === 'arrange' && <Arrange lesson={lesson} onNext={() => setPhase('test')} />}
      {phase === 'test' && (
        <Test
          courseId={courseId}
          lesson={lesson}
          onDone={async (score) => {
            await startCardsForLesson(lesson.vocab.map((v) => v.card_id));
            await saveTopicProgress(courseId, lesson.week, lesson.topic, score);
            setPhase('done');
          }}
        />
      )}
      {phase === 'done' && <Done onClose={() => router.replace(`/course/${courseId}`)} />}
    </View>
  );
}

function StepHeader({ step, total, label }) {
  return (
    <View style={styles.stepHeader}>
      <Text style={styles.stepLabel}>{label}</Text>
      <View style={styles.progressBar}>
        <View style={[styles.progressFill, { width: `${(step / total) * 100}%` }]} />
      </View>
    </View>
  );
}

// PHASE 1: Giới thiệu tình huống
function Intro({ lesson, onNext }) {
  return (
    <View style={styles.phaseWrap}>
      <StepHeader step={1} total={5} label="Tình huống" />
      <View style={styles.centerBox}>
        <Text style={{ fontSize: 64 }}>🎬</Text>
        <Text style={styles.introTopic}>{lesson.topic}</Text>
        <Text style={styles.introText}>
          Tuần {lesson.week} · {lesson.vocab.length} từ vựng{lesson.sentences.length ? ` · ${lesson.sentences.length} mẫu câu` : ''}
        </Text>
        <Text style={styles.introHint}>Hãy đặt mình vào tình huống này khi học nhé.</Text>
      </View>
      <Btn title="Bắt đầu học" onPress={onNext} />
    </View>
  );
}

// PHASE 2: Gặp từ mới (lướt qua, có audio)
function Learn({ lesson, onNext }) {
  const [idx, setIdx] = useState(0);
  const v = lesson.vocab[idx];
  const isLast = idx === lesson.vocab.length - 1;

  useEffect(() => { speak(v.word); }, [idx]);

  return (
    <View style={styles.phaseWrap}>
      <StepHeader step={2} total={5} label={`Từ mới  ${idx + 1}/${lesson.vocab.length}`} />
      <ScrollView contentContainerStyle={styles.centerBox}>
        <TouchableOpacity onPress={() => speak(v.word)} style={styles.speakBtn}>
          <Text style={styles.speakIcon}>🔊</Text>
        </TouchableOpacity>
        <Text style={styles.word}>{v.word}</Text>
        {!!v.phonetic && <Text style={styles.phonetic}>{v.phonetic}</Text>}
        <Text style={styles.meaning}>{v.meaning_vi}</Text>
        {!!v.example_en && (
          <View style={styles.exampleBox}>
            <TouchableOpacity onPress={() => speak(v.example_en)}>
              <Text style={styles.exampleEn}>🔊 {v.example_en}</Text>
            </TouchableOpacity>
            {!!v.example_vi && <Text style={styles.exampleVi}>{v.example_vi}</Text>}
          </View>
        )}
      </ScrollView>
      <View style={styles.navRow}>
        {idx > 0 && <Btn title="← Trước" variant="ghost" style={{ flex: 1 }} onPress={() => setIdx(idx - 1)} />}
        <Btn
          title={isLast ? 'Tiếp tục →' : 'Từ tiếp →'}
          style={{ flex: 2 }}
          onPress={() => (isLast ? onNext() : setIdx(idx + 1))}
        />
      </View>
    </View>
  );
}

// PHASE 3: Nghe chọn nghĩa
function Listen({ courseId, lesson, onNext }) {
  const [idx, setIdx] = useState(0);
  const [quiz, setQuiz] = useState(null);
  const [picked, setPicked] = useState(null);
  const v = lesson.vocab[idx];

  const loadQuiz = useCallback(async () => {
    const q = await buildQuiz(courseId, v);
    setQuiz(q);
    setPicked(null);
    setTimeout(() => speak(v.word), 300);
  }, [idx]);

  useEffect(() => { loadQuiz(); }, [idx]);

  if (!quiz) return <Loading />;
  const isLast = idx === lesson.vocab.length - 1;

  const pick = (opt) => {
    if (picked) return;
    setPicked(opt);
    setTimeout(() => {
      if (isLast) onNext();
      else setIdx(idx + 1);
    }, 900);
  };

  return (
    <View style={styles.phaseWrap}>
      <StepHeader step={3} total={5} label={`Nghe chọn nghĩa  ${idx + 1}/${lesson.vocab.length}`} />
      <View style={styles.centerBox}>
        <TouchableOpacity onPress={() => speak(v.word)} style={styles.speakBtnBig}>
          <Text style={{ fontSize: 40 }}>🔊</Text>
          <Text style={styles.tapHint}>Nhấn để nghe lại</Text>
        </TouchableOpacity>
        <Text style={styles.wordSmall}>{v.word}</Text>
      </View>
      <View style={{ gap: 10 }}>
        {quiz.options.map((opt) => {
          let bg = theme.colors.card;
          if (picked) {
            if (opt === quiz.correct) bg = theme.colors.success + '33';
            else if (opt === picked) bg = theme.colors.danger + '33';
          }
          return (
            <TouchableOpacity key={opt} style={[styles.option, { backgroundColor: bg }]} onPress={() => pick(opt)}>
              <Text style={styles.optionText}>{opt}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// PHASE 4: Ghép câu (xáo từ -> xếp lại)
function Arrange({ lesson, onNext }) {
  const hasSentences = lesson.sentences.length > 0;
  const [idx, setIdx] = useState(0);

  // nếu không có câu -> tự bỏ qua phase này (hook luôn được gọi, không đặt sau return)
  useEffect(() => {
    if (!hasSentences) onNext();
  }, [hasSentences]);

  if (!hasSentences) return <Loading />;

  const s = lesson.sentences[Math.min(idx, lesson.sentences.length - 1)];
  return (
    <ArrangeOne
      key={idx}
      sentence={s}
      step={idx + 1}
      total={lesson.sentences.length}
      onNext={() => {
        if (idx >= lesson.sentences.length - 1) onNext();
        else setIdx(idx + 1);
      }}
    />
  );
}

function ArrangeOne({ sentence, onNext, step, total }) {
  const correct = sentence.sentence_en.replace(/\s+/g, ' ').trim().split(' ');
  const [pool, setPool] = useState(() => shuffle([...correct]));
  const [built, setBuilt] = useState([]);
  const [checked, setChecked] = useState(false);

  const addWord = (w, i) => {
    setBuilt([...built, w]);
    setPool(pool.filter((_, idx) => idx !== i));
  };
  const removeWord = (i) => {
    if (checked) return;
    const w = built[i];
    setBuilt(built.filter((_, idx) => idx !== i));
    setPool([...pool, w]);
  };

  const isCorrect = built.join(' ') === correct.join(' ');

  return (
    <View style={styles.phaseWrap}>
      <StepHeader step={4} total={5} label={`Ghép câu  ${step}/${total}`} />
      <View style={{ flex: 1 }}>
        <Text style={styles.arrangeHint}>{sentence.sentence_vi || 'Xếp các từ thành câu đúng'}</Text>
        <TouchableOpacity onPress={() => speak(sentence.sentence_en)} style={styles.listenChip}>
          <Text style={{ color: theme.colors.primary }}>🔊 Nghe câu</Text>
        </TouchableOpacity>

        <View style={styles.builtBox}>
          {built.length === 0 && <Text style={styles.builtPlaceholder}>Chọn từ bên dưới...</Text>}
          {built.map((w, i) => (
            <TouchableOpacity key={i} style={styles.wordChipBuilt} onPress={() => removeWord(i)}>
              <Text style={styles.wordChipText}>{w}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {checked && (
          <Text style={[styles.resultText, { color: isCorrect ? theme.colors.success : theme.colors.danger }]}>
            {isCorrect ? '✅ Chính xác!' : `❌ Đúng là: ${sentence.sentence_en}`}
          </Text>
        )}

        <View style={styles.poolBox}>
          {pool.map((w, i) => (
            <TouchableOpacity key={i} style={styles.wordChip} onPress={() => addWord(w, i)} disabled={checked}>
              <Text style={styles.wordChipText}>{w}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {!checked ? (
        <Btn title="Kiểm tra" disabled={built.length !== correct.length} onPress={() => { setChecked(true); speak(sentence.sentence_en); }} />
      ) : (
        <Btn title="Tiếp tục →" onPress={onNext} />
      )}
    </View>
  );
}

// PHASE 5: Test cuối bài (không gợi ý)
function Test({ courseId, lesson, onDone }) {
  const [idx, setIdx] = useState(0);
  const [quiz, setQuiz] = useState(null);
  const [picked, setPicked] = useState(null);
  const [correct, setCorrect] = useState(0);
  const v = lesson.vocab[idx];

  useEffect(() => {
    (async () => {
      const q = await buildQuiz(courseId, v);
      setQuiz(q);
      setPicked(null);
    })();
  }, [idx]);

  if (!quiz) return <Loading />;
  const isLast = idx === lesson.vocab.length - 1;

  const pick = (opt) => {
    if (picked) return;
    setPicked(opt);
    const ok = opt === quiz.correct;
    if (ok) setCorrect((c) => c + 1);
    setTimeout(() => {
      if (isLast) {
        const score = Math.round(((correct + (ok ? 1 : 0)) / lesson.vocab.length) * 100);
        onDone(score);
      } else setIdx(idx + 1);
    }, 800);
  };

  return (
    <View style={styles.phaseWrap}>
      <StepHeader step={5} total={5} label={`Kiểm tra  ${idx + 1}/${lesson.vocab.length}`} />
      <View style={styles.centerBox}>
        <Text style={styles.testWord}>{v.word}</Text>
        {!!v.phonetic && <Text style={styles.phonetic}>{v.phonetic}</Text>}
        <Text style={styles.testQ}>Nghĩa là gì?</Text>
      </View>
      <View style={{ gap: 10 }}>
        {quiz.options.map((opt) => {
          let bg = theme.colors.card;
          if (picked) {
            if (opt === quiz.correct) bg = theme.colors.success + '33';
            else if (opt === picked) bg = theme.colors.danger + '33';
          }
          return (
            <TouchableOpacity key={opt} style={[styles.option, { backgroundColor: bg }]} onPress={() => pick(opt)}>
              <Text style={styles.optionText}>{opt}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function Done({ onClose }) {
  return (
    <View style={styles.phaseWrap}>
      <View style={styles.centerBox}>
        <Text style={{ fontSize: 72 }}>🏆</Text>
        <Text style={styles.doneTitle}>Hoàn thành bài học!</Text>
        <Text style={styles.introText}>Các từ đã được thêm vào lịch ôn tập. Hẹn gặp lại khi tới hạn ôn.</Text>
      </View>
      <Btn title="Xong" onPress={onClose} />
    </View>
  );
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  phaseWrap: { flex: 1, padding: theme.space.md },
  stepHeader: { marginBottom: theme.space.md },
  stepLabel: { color: theme.colors.textDim, fontSize: 13, marginBottom: 8, fontWeight: '600' },
  progressBar: { height: 6, backgroundColor: theme.colors.border, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: theme.colors.primary, borderRadius: 3 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  introTopic: { color: theme.colors.text, fontSize: 28, fontWeight: '800', textTransform: 'capitalize', marginTop: 12 },
  introText: { color: theme.colors.textDim, fontSize: 15, textAlign: 'center', lineHeight: 22 },
  introHint: { color: theme.colors.textFaint, fontSize: 14, textAlign: 'center', marginTop: 8 },
  speakBtn: { width: 64, height: 64, borderRadius: 32, backgroundColor: theme.colors.primary + '22', alignItems: 'center', justifyContent: 'center' },
  speakBtnBig: { width: 120, height: 120, borderRadius: 60, backgroundColor: theme.colors.primary + '22', alignItems: 'center', justifyContent: 'center', gap: 6 },
  speakIcon: { fontSize: 32 },
  tapHint: { color: theme.colors.textDim, fontSize: 12 },
  word: { color: theme.colors.text, fontSize: 38, fontWeight: '800', textAlign: 'center' },
  wordSmall: { color: theme.colors.textDim, fontSize: 16, marginTop: 12 },
  testWord: { color: theme.colors.text, fontSize: 36, fontWeight: '800', textAlign: 'center' },
  phonetic: { color: theme.colors.primary, fontSize: 18 },
  meaning: { color: theme.colors.text, fontSize: 22, fontWeight: '600', textAlign: 'center', marginTop: 4 },
  exampleBox: { backgroundColor: theme.colors.card, borderRadius: theme.radius.md, padding: theme.space.md, marginTop: 16, width: '100%' },
  exampleEn: { color: theme.colors.text, fontSize: 16, lineHeight: 22 },
  exampleVi: { color: theme.colors.textDim, fontSize: 14, marginTop: 6 },
  navRow: { flexDirection: 'row', gap: theme.space.sm },
  option: { padding: 18, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.border },
  optionText: { color: theme.colors.text, fontSize: 16, textAlign: 'center', fontWeight: '500' },
  testQ: { color: theme.colors.textDim, fontSize: 16, marginTop: 8 },
  arrangeHint: { color: theme.colors.text, fontSize: 18, fontWeight: '600', textAlign: 'center', marginBottom: 10 },
  listenChip: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 16, backgroundColor: theme.colors.primary + '22', borderRadius: 20, marginBottom: 16 },
  builtBox: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, minHeight: 100, backgroundColor: theme.colors.bgElevated, borderRadius: theme.radius.md, padding: 12, borderWidth: 1, borderColor: theme.colors.border, alignContent: 'flex-start' },
  builtPlaceholder: { color: theme.colors.textFaint, fontSize: 14 },
  poolBox: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 20, justifyContent: 'center' },
  wordChip: { backgroundColor: theme.colors.card, paddingVertical: 10, paddingHorizontal: 14, borderRadius: theme.radius.sm, borderWidth: 1, borderColor: theme.colors.border },
  wordChipBuilt: { backgroundColor: theme.colors.primary + '33', paddingVertical: 10, paddingHorizontal: 14, borderRadius: theme.radius.sm, borderWidth: 1, borderColor: theme.colors.primary },
  wordChipText: { color: theme.colors.text, fontSize: 16 },
  resultText: { fontSize: 15, fontWeight: '600', textAlign: 'center', marginTop: 16 },
  doneTitle: { color: theme.colors.text, fontSize: 24, fontWeight: '800', marginTop: 12 },
});
