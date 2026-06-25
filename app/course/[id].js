import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect, Stack } from 'expo-router';
import { getCourse, getCourseWeeks, getTopicsByWeek } from '../../src/db/courses';
import { getCourseStats } from '../../src/db/study';
import { Card, ProgressRing, Loading } from '../../src/components/UI';
import { theme } from '../../src/theme';

export default function CourseDetail() {
  const { id } = useLocalSearchParams();
  const courseId = parseInt(id, 10);
  const router = useRouter();
  const [course, setCourse] = useState(null);
  const [stats, setStats] = useState(null);
  const [weeks, setWeeks] = useState([]);
  const [expandedWeek, setExpandedWeek] = useState(null);
  const [topics, setTopics] = useState({});

  const load = useCallback(async () => {
    const c = await getCourse(courseId);
    const s = await getCourseStats(courseId);
    const w = await getCourseWeeks(courseId);
    setCourse(c);
    setStats(s);
    setWeeks(w);
    if (w.length && expandedWeek === null) {
      setExpandedWeek(w[0]);
      loadTopics(w[0]);
    }
  }, [courseId]);

  const loadTopics = async (week) => {
    const t = await getTopicsByWeek(courseId, week);
    setTopics((prev) => ({ ...prev, [week]: t }));
  };

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!course || !stats) return <Loading text="Đang tải khóa học..." />;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: theme.space.md, paddingBottom: 40 }}>
      <Stack.Screen options={{ title: course.name, headerBackTitle: 'Khóa' }} />

      {/* HÔM NAY */}
      <Text style={styles.sectionTitle}>Hôm nay</Text>
      <View style={styles.todayRow}>
        <TaskCard
          icon="🔄"
          n={stats.due}
          label="thẻ cần ôn"
          color={theme.colors.warning}
          disabled={stats.due === 0}
          onPress={() => router.push(`/review/${courseId}`)}
        />
        <TaskCard
          icon="📖"
          n={stats.new_count}
          label="từ chưa học"
          color={theme.colors.primary}
          disabled={stats.new_count === 0}
          onPress={() => router.push(`/study/${courseId}`)}
        />
      </View>

      {/* TIẾN ĐỘ */}
      <Card style={{ marginTop: theme.space.md, flexDirection: 'row', alignItems: 'center', gap: theme.space.md }}>
        <ProgressRing size={72} stroke={7} progress={stats.progress_pct} label={`${stats.progress_pct}%`} color={course.color} />
        <View style={{ flex: 1 }}>
          <Text style={styles.statBig}>{stats.learned}/{stats.total} thẻ đã học</Text>
          <Text style={styles.statDim}>{stats.topics_done} chủ đề hoàn thành</Text>
          <Text style={styles.statDim}>{course.vocab_count ?? ''} từ trong khóa</Text>
        </View>
      </Card>

      {/* LỘ TRÌNH THEO TUẦN */}
      <Text style={styles.sectionTitle}>Lộ trình ({weeks.length} tuần)</Text>
      {weeks.map((w) => {
        const isOpen = expandedWeek === w;
        const wt = topics[w] || [];
        const done = wt.filter((t) => t.completed).length;
        return (
          <Card key={w} style={{ marginBottom: theme.space.sm, padding: 0 }}>
            <TouchableOpacity
              style={styles.weekHeader}
              onPress={() => {
                if (isOpen) setExpandedWeek(null);
                else { setExpandedWeek(w); loadTopics(w); }
              }}
            >
              <Text style={styles.weekTitle}>Tuần {w}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                {wt.length > 0 && <Text style={styles.weekMeta}>{done}/{wt.length}</Text>}
                <Text style={styles.chevron}>{isOpen ? '▲' : '▼'}</Text>
              </View>
            </TouchableOpacity>
            {isOpen && (
              <View style={styles.topicList}>
                {wt.length === 0 && <Text style={styles.statDim}>Đang tải...</Text>}
                {wt.map((t) => (
                  <TouchableOpacity
                    key={t.topic}
                    style={styles.topicRow}
                    onPress={() => router.push(`/study/${courseId}?week=${w}&topic=${encodeURIComponent(t.topic)}`)}
                  >
                    <Text style={styles.topicCheck}>{t.completed ? '✅' : '⚪'}</Text>
                    <Text style={styles.topicName}>{t.topic}</Text>
                    <Text style={styles.topicCount}>{t.vocab_count} từ</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </Card>
        );
      })}
    </ScrollView>
  );
}

function TaskCard({ icon, n, label, color, onPress, disabled }) {
  return (
    <TouchableOpacity
      style={[styles.taskCard, { borderColor: disabled ? theme.colors.border : color + '66' }, disabled && { opacity: 0.5 }]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
    >
      <Text style={{ fontSize: 28 }}>{icon}</Text>
      <Text style={[styles.taskN, { color: disabled ? theme.colors.textDim : color }]}>{n}</Text>
      <Text style={styles.taskLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  sectionTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '700', marginTop: theme.space.lg, marginBottom: theme.space.sm },
  todayRow: { flexDirection: 'row', gap: theme.space.sm },
  taskCard: {
    flex: 1, backgroundColor: theme.colors.card, borderRadius: theme.radius.lg, padding: theme.space.md,
    alignItems: 'center', borderWidth: 1.5, gap: 4,
  },
  taskN: { fontSize: 30, fontWeight: '800' },
  taskLabel: { color: theme.colors.textDim, fontSize: 13 },
  statBig: { color: theme.colors.text, fontSize: 16, fontWeight: '700' },
  statDim: { color: theme.colors.textDim, fontSize: 13, marginTop: 2 },
  weekHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: theme.space.md },
  weekTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '700' },
  weekMeta: { color: theme.colors.textDim, fontSize: 13 },
  chevron: { color: theme.colors.textFaint, fontSize: 12 },
  topicList: { paddingHorizontal: theme.space.md, paddingBottom: theme.space.sm },
  topicRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12, borderTopWidth: 1, borderTopColor: theme.colors.border },
  topicCheck: { fontSize: 16 },
  topicName: { color: theme.colors.text, fontSize: 15, flex: 1, textTransform: 'capitalize' },
  topicCount: { color: theme.colors.textFaint, fontSize: 13 },
});
