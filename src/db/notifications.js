import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { getSetting, setSetting } from './schema';
import { listCourses } from './courses';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: true,
  }),
});

export async function requestNotifPermission() {
  if (!Device.isDevice) return false;
  const { status: existing } = await Notifications.getPermissionsAsync();
  let status = existing;
  if (existing !== 'granted') {
    const res = await Notifications.requestPermissionsAsync();
    status = res.status;
  }
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', {
      name: 'Nhắc ôn tập',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#4F8EF7',
    });
  }
  return status === 'granted';
}

// Lên lịch nhắc theo ngày: sáng (học mới), chiều (ôn), tối (nếu chưa học)
// Dùng daily trigger lặp lại, không cần server.
export async function scheduleDailyReminders() {
  const enabled = (await getSetting('notif_enabled', '1')) === '1';
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!enabled) return;

  const morningHour = parseInt(await getSetting('notif_morning', '8'), 10);
  const afternoonHour = parseInt(await getSetting('notif_afternoon', '13'), 10);
  const eveningHour = parseInt(await getSetting('notif_evening', '20'), 10);

  // đếm thẻ tới hạn để đưa vào nội dung
  const courses = await listCourses();
  const active = courses.filter((c) => c.is_active);
  const totalDue = active.reduce((s, c) => s + c.due_count, 0);

  // Sáng - gợi học
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '☀️ Đến giờ học rồi',
      body: active.length
        ? `Hôm nay học tiếp "${active[0].name}" — chỉ 12 phút thôi.`
        : 'Mở app và bắt đầu khóa học đầu tiên nhé.',
      data: { type: 'morning' },
    },
    trigger: { type: 'daily', hour: morningHour, minute: 0, channelId: 'reminders' },
  });

  // Chiều - nhắc ôn (kèm số thẻ)
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '🔄 Ôn tập từ đến hạn',
      body: totalDue > 0
        ? `Bạn có ${totalDue} thẻ cần ôn. Ôn nhanh kẻo quên!`
        : 'Ôn lại vài từ để nhớ lâu hơn nhé.',
      data: { type: 'review' },
    },
    trigger: { type: 'daily', hour: afternoonHour, minute: 0, channelId: 'reminders' },
  });

  // Tối - nhắc nếu chưa học hôm nay
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '🌙 Đừng bỏ lỡ hôm nay',
      body: 'Còn 1 bài để giữ tiến độ tuần. Học nhanh trước khi ngủ?',
      data: { type: 'evening' },
    },
    trigger: { type: 'daily', hour: eveningHour, minute: 0, channelId: 'reminders' },
  });
}

export async function setNotifEnabled(enabled) {
  await setSetting('notif_enabled', enabled ? '1' : '0');
  await scheduleDailyReminders();
}

export async function setNotifHours({ morning, afternoon, evening }) {
  if (morning != null) await setSetting('notif_morning', morning);
  if (afternoon != null) await setSetting('notif_afternoon', afternoon);
  if (evening != null) await setSetting('notif_evening', evening);
  await scheduleDailyReminders();
}
