import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { parseExcel, importAsCourse } from '../src/db/importer';
import { Btn, Card, Loading } from '../src/components/UI';
import { theme } from '../src/theme';

const ICONS = ['📚', '✈️', '🍜', '🏨', '🗣️', '🌏', '🎯', '💼'];
const COLORS = ['#4F8EF7', '#46A758', '#F76808', '#E5484D', '#8E4EC6', '#F5C518'];

export default function Import() {
  const router = useRouter();
  const [step, setStep] = useState('pick'); // pick | review | naming | importing
  const [parsed, setParsed] = useState(null);
  const [filename, setFilename] = useState('');
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('📚');
  const [color, setColor] = useState('#4F8EF7');

  const pickFile = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        '*/*',
      ],
      copyToCacheDirectory: true,
    });
    if (res.canceled) return;
    const asset = res.assets[0];
    setFilename(asset.name);
    setName(asset.name.replace(/\.(xlsx|xls)$/i, ''));
    setStep('review');
    try {
      const result = await parseExcel(asset.uri);
      if (!result.ok) {
        Alert.alert('Không đọc được file', result.error);
        setStep('pick');
        return;
      }
      setParsed(result);
    } catch (e) {
      Alert.alert('Lỗi', 'Không đọc được file Excel. Kiểm tra định dạng .xlsx và thử lại.');
      setStep('pick');
    }
  };

  const doImport = async () => {
    if (!name.trim()) {
      Alert.alert('Thiếu tên', 'Đặt tên cho khóa học nhé.');
      return;
    }
    setStep('importing');
    try {
      await importAsCourse(parsed, { name: name.trim(), icon, color, source_filename: filename });
      router.replace('/');
    } catch (e) {
      Alert.alert('Lỗi', 'Không tạo được khóa học. Thử lại.');
      setStep('naming');
    }
  };

  if (step === 'importing') return <Loading text="Đang tạo khóa học..." />;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: theme.space.md, paddingBottom: 40 }}>
      {step === 'pick' && (
        <View>
          <Card style={{ marginBottom: theme.space.md }}>
            <Text style={styles.h}>📄 Chọn file Excel</Text>
            <Text style={styles.p}>
              File cần có 2 sheet: <Text style={styles.b}>TuVung</Text> và <Text style={styles.b}>MauCau</Text>, đúng các cột trong file mẫu.
            </Text>
            <Text style={[styles.p, { marginTop: 8 }]}>
              Nhớ <Text style={styles.b}>xóa các dòng ví dụ</Text> trước khi up.
            </Text>
          </Card>
          <Btn title="Chọn file từ máy" icon="📂" onPress={pickFile} />
        </View>
      )}

      {step === 'review' && !parsed && <Loading text="Đang đọc file..." />}

      {step === 'review' && parsed && (
        <View>
          <Card style={{ marginBottom: theme.space.md }}>
            <Text style={styles.h}>✅ Đọc file thành công</Text>
            <View style={styles.statRow}>
              <Stat n={parsed.stats.vocab_count} label="từ vựng" />
              <Stat n={parsed.stats.sentence_count} label="mẫu câu" />
              <Stat n={parsed.stats.weeks} label="tuần" />
              <Stat n={parsed.stats.topics} label="chủ đề" />
            </View>
          </Card>

          {parsed.warnings.length > 0 && (
            <Card style={{ marginBottom: theme.space.md, borderColor: theme.colors.warning + '66' }}>
              <Text style={[styles.h, { color: theme.colors.warning }]}>⚠️ Lưu ý ({parsed.warnings.length})</Text>
              {parsed.warnings.slice(0, 6).map((w, i) => (
                <Text key={i} style={styles.warn}>• {w}</Text>
              ))}
              {parsed.warnings.length > 6 && <Text style={styles.warn}>...và {parsed.warnings.length - 6} cảnh báo khác</Text>}
            </Card>
          )}

          <Btn title="Tiếp tục" onPress={() => setStep('naming')} />
          <Btn title="Chọn file khác" variant="ghost" style={{ marginTop: 8 }} onPress={() => { setParsed(null); setStep('pick'); }} />
        </View>
      )}

      {step === 'naming' && (
        <View>
          <Text style={styles.label}>Tên khóa học</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="VD: Tiếng Anh du lịch"
            placeholderTextColor={theme.colors.textFaint}
          />

          <Text style={styles.label}>Biểu tượng</Text>
          <View style={styles.pickerRow}>
            {ICONS.map((ic) => (
              <TouchableOpacity key={ic} onPress={() => setIcon(ic)} style={[styles.iconPick, icon === ic && styles.iconPickActive]}>
                <Text style={{ fontSize: 24 }}>{ic}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Màu</Text>
          <View style={styles.pickerRow}>
            {COLORS.map((cl) => (
              <TouchableOpacity
                key={cl}
                onPress={() => setColor(cl)}
                style={[styles.colorPick, { backgroundColor: cl }, color === cl && styles.colorPickActive]}
              />
            ))}
          </View>

          <Btn title="Tạo khóa học" icon="✨" style={{ marginTop: theme.space.lg }} onPress={doImport} />
        </View>
      )}
    </ScrollView>
  );
}

function Stat({ n, label }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statN}>{n}</Text>
      <Text style={styles.statL}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  h: { color: theme.colors.text, fontSize: 17, fontWeight: '700', marginBottom: 8 },
  p: { color: theme.colors.textDim, fontSize: 14, lineHeight: 20 },
  b: { color: theme.colors.text, fontWeight: '700' },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  stat: { alignItems: 'center', flex: 1 },
  statN: { color: theme.colors.primary, fontSize: 24, fontWeight: '800' },
  statL: { color: theme.colors.textDim, fontSize: 12, marginTop: 2 },
  warn: { color: theme.colors.textDim, fontSize: 13, lineHeight: 19, marginTop: 2 },
  label: { color: theme.colors.text, fontSize: 14, fontWeight: '600', marginBottom: 8, marginTop: theme.space.md },
  input: {
    backgroundColor: theme.colors.card, color: theme.colors.text, borderRadius: theme.radius.md,
    padding: 14, fontSize: 16, borderWidth: 1, borderColor: theme.colors.border,
  },
  pickerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  iconPick: {
    width: 52, height: 52, borderRadius: theme.radius.md, backgroundColor: theme.colors.card,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent',
  },
  iconPickActive: { borderColor: theme.colors.primary },
  colorPick: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, borderColor: 'transparent' },
  colorPickActive: { borderColor: theme.colors.text },
});
