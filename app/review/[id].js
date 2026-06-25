import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter, useLocalSearchParams, Stack } from 'expo-router';
import { getDueCards, reviewCard } from '../../src/db/study';
import { GRADES } from '../../src/db/srs';
import { speak, stopSpeaking } from '../../src/tts';
import { Btn, Loading, Empty } from '../../src/components/UI';
import { theme } from '../../src/theme';

export default function Review() {
  const { id } = useLocalSearchParams();
  const courseId = parseInt(id, 10);
  const router = useRouter();
  const [queue, setQueue] = useState(null);
  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(0);

  useEffect(() => {
    (async () => {
      const cards = await getDueCards(courseId, 30);
      setQueue(cards);
    })();
    return () => stopSpeaking();
  }, [courseId]);

  useEffect(() => {
    if (queue && queue[idx]) speak(queue[idx].word);
  }, [idx, queue]);

  if (queue === null) return <Loading text="Đang tải thẻ ôn..." />;

  if (queue.length === 0 || idx >= queue.length) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Ôn tập' }} />
        <Empty
          icon={done > 0 ? '🎉' : '✨'}
          title={done > 0 ? `Ôn xong ${done} thẻ!` : 'Không có thẻ cần ôn'}
          subtitle={done > 0 ? 'Các thẻ đã được hẹn lại theo lịch nhớ. Quay lại sau nhé.' : 'Tất cả thẻ đều chưa tới hạn ôn. Học bài mới hoặc quay lại sau.'}
        />
        <View style={{ padding: theme.space.md }}>
          <Btn title="Xong" onPress={() => router.replace(`/course/${courseId}`)} />
        </View>
      </View>
    );
  }

  const card = queue[idx];

  const grade = async (g) => {
    await reviewCard(card.id, g);
    setDone(done + 1);
    setRevealed(false);
    setIdx(idx + 1);
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: `Ôn tập  ${idx + 1}/${queue.length}` }} />
      <View style={styles.progressBar}>
        <View style={[styles.progressFill, { width: `${(idx / queue.length) * 100}%` }]} />
      </View>

      <TouchableOpacity style={styles.cardArea} activeOpacity={1} onPress={() => !revealed && setRevealed(true)}>
        <TouchableOpacity onPress={() => speak(card.word)} style={styles.speakBtn}>
          <Text style={{ fontSize: 28 }}>🔊</Text>
        </TouchableOpacity>
        <Text style={styles.word}>{card.word}</Text>
        {!!card.phonetic && <Text style={styles.phonetic}>{card.phonetic}</Text>}

        {!revealed ? (
          <Text style={styles.tapToReveal}>Nhấn để xem nghĩa</Text>
        ) : (
          <View style={styles.answer}>
            <View style={styles.divider} />
            <Text style={styles.meaning}>{card.meaning_vi}</Text>
            {!!card.example_en && (
              <TouchableOpacity onPress={() => speak(card.example_en)} style={styles.exampleBox}>
                <Text style={styles.exampleEn}>🔊 {card.example_en}</Text>
                {!!card.example_vi && <Text style={styles.exampleVi}>{card.example_vi}</Text>}
              </TouchableOpacity>
            )}
          </View>
        )}
      </TouchableOpacity>

      {revealed ? (
        <View style={styles.gradeRow}>
          {GRADES.map((g) => (
            <TouchableOpacity key={g.value} style={[styles.gradeBtn, { borderColor: g.color }]} onPress={() => grade(g.value)}>
              <Text style={{ fontSize: 24 }}>{g.emoji}</Text>
              <Text style={[styles.gradeLabel, { color: g.color }]}>{g.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <Btn title="Xem nghĩa" onPress={() => setRevealed(true)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg, padding: theme.space.md },
  progressBar: { height: 6, backgroundColor: theme.colors.border, borderRadius: 3, overflow: 'hidden', marginBottom: theme.space.md },
  progressFill: { height: '100%', backgroundColor: theme.colors.primary },
  cardArea: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  speakBtn: { width: 60, height: 60, borderRadius: 30, backgroundColor: theme.colors.primary + '22', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  word: { color: theme.colors.text, fontSize: 40, fontWeight: '800', textAlign: 'center' },
  phonetic: { color: theme.colors.primary, fontSize: 18 },
  tapToReveal: { color: theme.colors.textFaint, fontSize: 14, marginTop: 24 },
  answer: { alignItems: 'center', width: '100%', marginTop: 8 },
  divider: { width: 60, height: 2, backgroundColor: theme.colors.border, marginVertical: 16 },
  meaning: { color: theme.colors.text, fontSize: 24, fontWeight: '700', textAlign: 'center' },
  exampleBox: { backgroundColor: theme.colors.card, borderRadius: theme.radius.md, padding: theme.space.md, marginTop: 20, width: '100%' },
  exampleEn: { color: theme.colors.text, fontSize: 16, lineHeight: 22 },
  exampleVi: { color: theme.colors.textDim, fontSize: 14, marginTop: 6 },
  gradeRow: { flexDirection: 'row', gap: 8 },
  gradeBtn: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: theme.radius.md, borderWidth: 1.5, backgroundColor: theme.colors.card, gap: 4 },
  gradeLabel: { fontSize: 12, fontWeight: '700' },
});
