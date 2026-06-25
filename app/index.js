import React, { useState, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, Alert, RefreshControl, Modal, TextInput } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { listCourses, setCourseActive, deleteCourse, renameCourse } from '../src/db/courses';
import { Card, ProgressRing, Empty, Loading } from '../src/components/UI';
import { theme } from '../src/theme';

export default function Home() {
  const router = useRouter();
  const [courses, setCourses] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [renaming, setRenaming] = useState(null); // {id, name}
  const [renameText, setRenameText] = useState('');

  const load = useCallback(async () => {
    const data = await listCourses();
    setCourses(data);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const toggleActive = async (course) => {
    await setCourseActive(course.id, !course.is_active);
    load();
  };

  const onLongPress = (course) => {
    Alert.alert(course.name, 'Chọn thao tác', [
      { text: course.is_active ? 'Tắt (Inactive)' : 'Bật (Active)', onPress: () => toggleActive(course) },
      {
        text: 'Đổi tên',
        onPress: () => {
          setRenameText(course.name);
          setRenaming(course);
        },
      },
      {
        text: 'Xóa khóa',
        style: 'destructive',
        onPress: () =>
          Alert.alert('Xóa khóa?', `Xóa "${course.name}" và toàn bộ tiến độ. Không thể hoàn tác.`, [
            { text: 'Hủy', style: 'cancel' },
            { text: 'Xóa', style: 'destructive', onPress: () => deleteCourse(course.id).then(load) },
          ]),
      },
      { text: 'Đóng', style: 'cancel' },
    ]);
  };

  if (courses === null) return <Loading text="Đang tải..." />;

  const active = courses.filter((c) => c.is_active);
  const inactive = courses.filter((c) => !c.is_active);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <FlatList
        data={active}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={{ padding: theme.space.md, paddingBottom: 100 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
        ListEmptyComponent={
          <Empty
            icon="📚"
            title="Chưa có khóa học nào"
            subtitle="Nhấn nút + bên dưới để up file Excel và tạo khóa học đầu tiên của bạn."
          />
        }
        renderItem={({ item }) => (
          <CourseCard course={item} onPress={() => router.push(`/course/${item.id}`)} onLongPress={() => onLongPress(item)} />
        )}
        ListFooterComponent={
          inactive.length > 0 ? (
            <View style={{ marginTop: theme.space.lg }}>
              <Text style={styles.sectionLabel}>Đã tắt ({inactive.length})</Text>
              {inactive.map((item) => (
                <CourseCard
                  key={item.id}
                  course={item}
                  dimmed
                  onPress={() => router.push(`/course/${item.id}`)}
                  onLongPress={() => onLongPress(item)}
                />
              ))}
            </View>
          ) : null
        }
      />

      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.settingsBtn} onPress={() => router.push('/settings')}>
          <Text style={{ fontSize: 22 }}>⚙️</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.fab} onPress={() => router.push('/import')} activeOpacity={0.85}>
          <Text style={styles.fabText}>+  Tạo khóa mới</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={!!renaming} transparent animationType="fade" onRequestClose={() => setRenaming(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Đổi tên khóa</Text>
            <TextInput
              style={styles.modalInput}
              value={renameText}
              onChangeText={setRenameText}
              autoFocus
              placeholder="Tên khóa học"
              placeholderTextColor={theme.colors.textFaint}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtn} onPress={() => setRenaming(null)}>
                <Text style={styles.modalBtnText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: theme.colors.primary }]}
                onPress={async () => {
                  if (renameText.trim()) await renameCourse(renaming.id, renameText.trim());
                  setRenaming(null);
                  load();
                }}
              >
                <Text style={[styles.modalBtnText, { color: '#fff', fontWeight: '700' }]}>Lưu</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function CourseCard({ course, onPress, onLongPress, dimmed }) {
  return (
    <Card style={[styles.courseCard, dimmed && { opacity: 0.5 }]} onPress={onPress}>
      <TouchableOpacity activeOpacity={0.85} onPress={onPress} onLongPress={onLongPress} style={styles.courseRow}>
        <View style={[styles.iconBox, { backgroundColor: (course.color || theme.colors.primary) + '22' }]}>
          <Text style={{ fontSize: 26 }}>{course.icon || '📚'}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.titleRow}>
            <Text style={styles.courseName} numberOfLines={1}>{course.name}</Text>
            <View style={[styles.dot, { backgroundColor: course.is_active ? theme.colors.success : theme.colors.textFaint }]} />
          </View>
          <Text style={styles.courseMeta}>
            {course.vocab_count} từ · {course.sentence_count} câu
          </Text>
          <Text style={styles.courseMeta}>
            {course.due_count > 0 ? `🔄 ${course.due_count} thẻ cần ôn` : 'Không có thẻ tới hạn'}
          </Text>
        </View>
        <ProgressRing size={56} stroke={5} progress={course.progress_pct} label={`${course.progress_pct}%`} color={course.color || theme.colors.primary} />
      </TouchableOpacity>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  courseCard: { marginBottom: theme.space.md, padding: 0 },
  courseRow: { flexDirection: 'row', alignItems: 'center', padding: theme.space.md, gap: theme.space.md },
  iconBox: { width: 52, height: 52, borderRadius: theme.radius.md, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  courseName: { color: theme.colors.text, fontSize: 17, fontWeight: '700', flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  courseMeta: { color: theme.colors.textDim, fontSize: 13, marginTop: 2 },
  sectionLabel: { color: theme.colors.textFaint, fontSize: 13, fontWeight: '600', marginBottom: 8, textTransform: 'uppercase' },
  bottomBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', padding: theme.space.md, gap: theme.space.sm,
    backgroundColor: theme.colors.bg, borderTopWidth: 1, borderTopColor: theme.colors.border,
  },
  settingsBtn: {
    width: 52, height: 52, borderRadius: theme.radius.md, backgroundColor: theme.colors.card,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.colors.border,
  },
  fab: {
    flex: 1, height: 52, borderRadius: theme.radius.md, backgroundColor: theme.colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  fabText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  modalBackdrop: { flex: 1, backgroundColor: '#000000AA', alignItems: 'center', justifyContent: 'center', padding: theme.space.lg },
  modalBox: { width: '100%', backgroundColor: theme.colors.bgElevated, borderRadius: theme.radius.lg, padding: theme.space.lg, borderWidth: 1, borderColor: theme.colors.border },
  modalTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '700', marginBottom: theme.space.md },
  modalInput: { backgroundColor: theme.colors.card, color: theme.colors.text, borderRadius: theme.radius.md, padding: 14, fontSize: 16, borderWidth: 1, borderColor: theme.colors.border },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: theme.space.md },
  modalBtn: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: theme.radius.md },
  modalBtnText: { color: theme.colors.text, fontSize: 15 },
});
