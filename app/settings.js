import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Switch, ScrollView, Alert, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { getSetting } from '../src/db/schema';
import { setNotifEnabled, setNotifHours } from '../src/db/notifications';
import { exportBackup, importBackup } from '../src/db/backup';
import { Card, Btn, Loading } from '../src/components/UI';
import { theme } from '../src/theme';

export default function Settings() {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [notif, setNotif] = useState(true);
  const [hours, setHours] = useState({ morning: 8, afternoon: 13, evening: 20 });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      setNotif((await getSetting('notif_enabled', '1')) === '1');
      setHours({
        morning: parseInt(await getSetting('notif_morning', '8'), 10),
        afternoon: parseInt(await getSetting('notif_afternoon', '13'), 10),
        evening: parseInt(await getSetting('notif_evening', '20'), 10),
      });
      setLoaded(true);
    })();
  }, []);

  if (!loaded) return <Loading />;

  const toggleNotif = async (val) => {
    setNotif(val);
    await setNotifEnabled(val);
  };

  const changeHour = async (key, delta) => {
    const next = { ...hours, [key]: Math.max(0, Math.min(23, hours[key] + delta)) };
    setHours(next);
    await setNotifHours(next);
  };

  const doExport = async () => {
    setBusy(true);
    try {
      await exportBackup();
    } catch (e) {
      Alert.alert('Lỗi', 'Không xuất được backup.');
    }
    setBusy(false);
  };

  const doImport = () => {
    Alert.alert('Nhập backup', 'Chọn cách nhập:', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Thay thế (xóa data hiện tại)',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          const r = await importBackup('replace');
          setBusy(false);
          if (r.ok) Alert.alert('Xong', `Đã nhập ${r.courses} khóa học.`, [{ text: 'OK', onPress: () => router.replace('/') }]);
          else if (!r.canceled) Alert.alert('Lỗi', r.error || 'Không nhập được.');
        },
      },
      {
        text: 'Gộp (giữ data hiện tại)',
        onPress: async () => {
          setBusy(true);
          const r = await importBackup('merge');
          setBusy(false);
          if (r.ok) Alert.alert('Xong', `Đã gộp thêm ${r.courses} khóa.`, [{ text: 'OK', onPress: () => router.replace('/') }]);
          else if (!r.canceled) Alert.alert('Lỗi', r.error || 'Không nhập được.');
        },
      },
    ]);
  };

  if (busy) return <Loading text="Đang xử lý..." />;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: theme.space.md }}>
      <Text style={styles.section}>Nhắc nhở</Text>
      <Card>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Bật nhắc ôn tập</Text>
            <Text style={styles.rowSub}>Nhắc học và ôn mỗi ngày (offline)</Text>
          </View>
          <Switch
            value={notif}
            onValueChange={toggleNotif}
            trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
            thumbColor="#fff"
          />
        </View>

        {notif && (
          <View style={{ marginTop: 8 }}>
            <HourRow label="☀️ Sáng — nhắc học" value={hours.morning} onChange={(d) => changeHour('morning', d)} />
            <HourRow label="🔄 Chiều — nhắc ôn" value={hours.afternoon} onChange={(d) => changeHour('afternoon', d)} />
            <HourRow label="🌙 Tối — nhắc nếu chưa học" value={hours.evening} onChange={(d) => changeHour('evening', d)} />
          </View>
        )}
      </Card>

      <Text style={styles.section}>Sao lưu dữ liệu</Text>
      <Card>
        <Text style={styles.rowSub}>
          Toàn bộ tiến độ nằm trong máy. Gỡ app hoặc đổi điện thoại sẽ mất. Hãy export định kỳ để giữ an toàn.
        </Text>
        <Btn title="Xuất backup (Export)" icon="⬆️" style={{ marginTop: 12 }} onPress={doExport} />
        <Btn title="Nhập backup (Import)" icon="⬇️" variant="ghost" style={{ marginTop: 8 }} onPress={doImport} />
      </Card>

      <Text style={styles.section}>Về ứng dụng</Text>
      <Card>
        <Text style={styles.rowSub}>EngLearn v1.0 — Học tiếng Anh offline theo khóa tự tạo từ Excel.</Text>
      </Card>
    </ScrollView>
  );
}

function HourRow({ label, value, onChange }) {
  return (
    <View style={[styles.row, { borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 12, marginTop: 12 }]}>
      <Text style={[styles.rowTitle, { flex: 1 }]}>{label}</Text>
      <View style={styles.stepper}>
        <TouchableOpacity onPress={() => onChange(-1)} style={styles.stepBtn}><Text style={styles.stepTxt}>−</Text></TouchableOpacity>
        <Text style={styles.hourVal}>{String(value).padStart(2, '0')}:00</Text>
        <TouchableOpacity onPress={() => onChange(1)} style={styles.stepBtn}><Text style={styles.stepTxt}>+</Text></TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  section: { color: theme.colors.textFaint, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginTop: theme.space.lg, marginBottom: theme.space.sm },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowTitle: { color: theme.colors.text, fontSize: 15, fontWeight: '600' },
  rowSub: { color: theme.colors.textDim, fontSize: 13, lineHeight: 19, marginTop: 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: theme.colors.bgElevated, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.colors.border },
  stepTxt: { color: theme.colors.text, fontSize: 18, fontWeight: '700' },
  hourVal: { color: theme.colors.text, fontSize: 15, fontWeight: '600', width: 54, textAlign: 'center' },
});
