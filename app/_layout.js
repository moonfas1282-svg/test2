import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { initDB } from '../src/db/schema';
import { requestNotifPermission, scheduleDailyReminders } from '../src/db/notifications';
import { Loading } from '../src/components/UI';
import { theme } from '../src/theme';

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      await initDB();
      await requestNotifPermission();
      await scheduleDailyReminders();
      setReady(true);
    })();
  }, []);

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
        <Loading text="Đang khởi động..." />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.colors.bg },
          headerTintColor: theme.colors.text,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: theme.colors.bg },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Khóa học của tôi' }} />
        <Stack.Screen name="course/[id]" options={{ title: '' }} />
        <Stack.Screen name="study/[id]" options={{ title: 'Học', presentation: 'modal' }} />
        <Stack.Screen name="review/[id]" options={{ title: 'Ôn tập', presentation: 'modal' }} />
        <Stack.Screen name="import" options={{ title: 'Tạo khóa mới', presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ title: 'Cài đặt' }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
