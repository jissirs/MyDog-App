// หน้าที่ไฟล์: หน้าเควสต์รายวัน แสดงความคืบหน้าและให้กดรับรางวัลเมื่อครบเป้า
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFonts, Jua_400Regular } from '@expo-google-fonts/jua';
import { useFocusEffect } from '@react-navigation/native';
import { QUEST_DEFS, claimQuest, getTodayQuests } from '../utils/quests';

export default function QuestsScreen({ navigation }) {
  const [fontsLoaded] = useFonts({ Jua_400Regular });
  const [progress, setProgress] = useState({});

  const loadQuests = useCallback(async () => {
    const quests = await getTodayQuests();
    setProgress(quests.progress || {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      (async () => {
        const quests = await getTodayQuests();
        if (isActive) setProgress(quests.progress || {});
      })();
      return () => {
        isActive = false;
      };
    }, [])
  );

  const onClaim = async (questId) => {
    const reward = await claimQuest(questId);
    if (reward !== null) {
      await loadQuests();
    }
  };

  if (!fontsLoaded) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Daily Quests</Text>

      <ScrollView style={styles.listWrap} contentContainerStyle={styles.list}>
        {QUEST_DEFS.map((quest) => {
          const entry = progress[quest.id] ?? { progress: 0, claimed: false };
          const percent = Math.min(100, Math.round((entry.progress / quest.goal) * 100));
          const isComplete = entry.progress >= quest.goal;

          return (
            <View key={quest.id} style={styles.card}>
              <Text style={styles.questLabel}>{quest.label}</Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${percent}%` }]} />
              </View>
              <View style={styles.rowBetween}>
                <Text style={styles.progressText}>{entry.progress} / {quest.goal}</Text>
                <Pressable
                  style={[
                    styles.claimButton,
                    (!isComplete || entry.claimed) && styles.claimButtonDisabled,
                  ]}
                  disabled={!isComplete || entry.claimed}
                  onPress={() => onClaim(quest.id)}
                >
                  <Text style={styles.claimText}>
                    {entry.claimed ? 'Claimed' : `+${quest.reward} coins`}
                  </Text>
                </Pressable>
              </View>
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
  title: { fontFamily: 'Jua_400Regular', fontSize: 32, color: '#5D0000', marginBottom: 16 },
  listWrap: { flex: 1 },
  list: { gap: 12, paddingBottom: 20 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, gap: 10 },
  questLabel: { fontFamily: 'Jua_400Regular', fontSize: 18, color: '#2B2B2B' },
  track: { height: 12, borderRadius: 9999, backgroundColor: '#EFEFEF', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: '#4CE20A', borderRadius: 9999 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressText: { fontFamily: 'Jua_400Regular', fontSize: 14, color: '#6b6b6b' },
  claimButton: { backgroundColor: '#DFFFD6', borderRadius: 9999, paddingHorizontal: 16, paddingVertical: 8 },
  claimButtonDisabled: { opacity: 0.4 },
  claimText: { fontFamily: 'Jua_400Regular', fontSize: 14, color: '#0F5D00' },
  back: {
    alignSelf: 'center',
    backgroundColor: '#DFFFD6',
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 9999,
    marginVertical: 20,
  },
  backText: { fontSize: 16, fontWeight: '700', color: '#000' },
});
