import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { theme } from '../theme';

export function Btn({ title, onPress, variant = 'primary', disabled, style, icon }) {
  const bg = {
    primary: theme.colors.primary,
    ghost: 'transparent',
    danger: theme.colors.danger,
    card: theme.colors.card,
  }[variant];
  const borderColor = variant === 'ghost' ? theme.colors.border : 'transparent';
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}
      style={[
        styles.btn,
        { backgroundColor: bg, borderColor, borderWidth: variant === 'ghost' ? 1 : 0, opacity: disabled ? 0.4 : 1 },
        style,
      ]}
    >
      {icon ? <Text style={styles.btnIcon}>{icon}</Text> : null}
      <Text style={[styles.btnText, variant === 'ghost' && { color: theme.colors.text }]}>{title}</Text>
    </TouchableOpacity>
  );
}

export function Card({ children, style, onPress }) {
  const Wrap = onPress ? TouchableOpacity : View;
  return (
    <Wrap onPress={onPress} activeOpacity={0.85} style={[styles.card, style]}>
      {children}
    </Wrap>
  );
}

// Vòng tròn tiến độ (kiểu CS:GO/Apple ring)
export function ProgressRing({ size = 64, stroke = 6, progress = 0, color = theme.colors.primary, label }) {
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (Math.min(100, Math.max(0, progress)) / 100) * circ;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={theme.colors.border} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {label != null && (
        <View style={StyleSheet.absoluteFill}>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: theme.colors.text, fontWeight: '700', fontSize: 14 }}>{label}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

export function Loading({ text }) {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={theme.colors.primary} size="large" />
      {text ? <Text style={styles.loadingText}>{text}</Text> : null}
    </View>
  );
}

export function Empty({ icon = '📭', title, subtitle }) {
  return (
    <View style={styles.empty}>
      <Text style={{ fontSize: 56 }}>{icon}</Text>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.emptySub}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: theme.radius.md,
    gap: 8,
  },
  btnIcon: { fontSize: 16 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    padding: theme.space.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { color: theme.colors.textDim, fontSize: 14 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  emptyTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '700', textAlign: 'center' },
  emptySub: { color: theme.colors.textDim, fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
