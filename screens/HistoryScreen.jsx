// หน้าที่ไฟล์: หน้าสรุปสถิติย้อนหลัง แสดงกราฟโฟกัสรายวันและยอดสะสมทั้งหมด
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getFocusStreak, getLastNDays } from '../utils/stats';
import { readState } from '../utils/storage';

const formatMinutes = (seconds) => {
  const total = Math.floor(seconds / 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

export default function HistoryScreen({ navigation }) {
  const [days, setDays] = useState([]);
  const [totals, setTotals] = useState({ focusSeconds: 0, lifetimeCoins: 0 });
  const [streak, setStreak] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const list = await getLastNDays(7);
        const state = await readState();
        const currentStreak = await getFocusStreak();
        if (!active) return;
        setDays(list);
        setTotals({
          focusSeconds: state.history?.lifetimeFocusSeconds || 0,
          lifetimeCoins: state.history?.lifetimeCoins || 0,
        });
        setStreak(currentStreak);
      })();
      return () => {
        active = false;
      };
    }, [])
  );

  const max = Math.max(60, ...days.map((d) => d.focusSeconds));

  return (
    <View style={styles.container}>
      <Text style={styles.title}>History</Text>
      <Text style={styles.subtitle}>Last 7 days of focus activity.</Text>

      <View style={styles.summary}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Current streak</Text>
          <Text style={styles.summaryValue}>{streak > 0 ? `🔥 ${streak}d` : '0d'}</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Lifetime focus</Text>
          <Text style={styles.summaryValue}>{formatMinutes(totals.focusSeconds)}</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Lifetime coins</Text>
          <Text style={styles.summaryValue}>{totals.lifetimeCoins}</Text>
        </View>
      </View>

      <ScrollView style={styles.chartWrap} contentContainerStyle={styles.chart}>
        {days.map((d) => {
          const height = (d.focusSeconds / max) * 140;
          const label = d.date.slice(5);
          return (
            <View key={d.date} style={styles.bar}>
              <Text style={styles.barValue}>{formatMinutes(d.focusSeconds)}</Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { height: Math.max(4, height) }]} />
              </View>
              <Text style={styles.barLabel}>{label}</Text>
            </View>
          );
        })}
      </ScrollView>

      <Pressable style={styles.back} onPress={() => navigation.goBack()}>
        <Text style={styles.backText}>Back</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF2D7', paddingTop: 64, paddingHorizontal: 20 },
  title: { fontSize: 32, fontWeight: '900', color: '#5D0000' },
  subtitle: { fontSize: 14, color: '#6b6b6b', marginBottom: 16 },
  summary: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  summaryItem: {
    flex: 1,
    backgroundColor: '#fff',
    marginHorizontal: 4,
    borderRadius: 12,
    padding: 14,
  },
  summaryLabel: { fontSize: 12, color: '#6b6b6b' },
  summaryValue: { fontSize: 20, fontWeight: '800', color: '#2B2B2B' },
  chartWrap: { flex: 1 },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingVertical: 16,
    justifyContent: 'space-between',
  },
  bar: { alignItems: 'center', flex: 1 },
  barValue: { fontSize: 10, color: '#6b6b6b', marginBottom: 4 },
  barTrack: {
    width: 22,
    height: 150,
    backgroundColor: '#F0E2B8',
    borderRadius: 6,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  barFill: { width: '100%', backgroundColor: '#F4A10E', borderRadius: 6 },
  barLabel: { fontSize: 11, marginTop: 6, color: '#2B2B2B' },
  back: {
    alignSelf: 'center',
    backgroundColor: '#DFFFD6',
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 9999,
    marginVertical: 20,
  },
  backText: { fontSize: 16, fontWeight: '700' },
});
