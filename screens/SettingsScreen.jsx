// หน้าที่ไฟล์: หน้าตั้งค่าและรีเซ็ตข้อมูลทั้งหมดของแอป
import React, { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useFonts, Jua_400Regular } from '@expo-google-fonts/jua';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_STATE, readState, writeState } from '../utils/storage';
import { cancelHungerReminder } from '../utils/notifications';

export default function SettingsScreen({ navigation }) {
  const [fontsLoaded] = useFonts({ Jua_400Regular });
  const [settings, setSettings] = useState(DEFAULT_STATE.settings);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      (async () => {
        const state = await readState();
        if (isActive) setSettings(state.settings ?? DEFAULT_STATE.settings);
      })();
      return () => {
        isActive = false;
      };
    }, [])
  );

  const onToggle = async (key, value) => {
    const nextSettings = { ...settings, [key]: value };
    setSettings(nextSettings);
    await writeState({ settings: nextSettings });
    if (key === 'notificationsEnabled' && !value) {
      await cancelHungerReminder();
    }
  };

  const doReset = async () => {
    await AsyncStorage.clear();
    await cancelHungerReminder();
    navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
  };

  // Alert.alert ไม่แสดงผลจริงบนเว็บ (react-native-web ไม่รองรับ) จึงต้องใช้ window.confirm แทนบนเว็บ
  const onReset = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('This will erase all your progress. Continue?')) {
        doReset();
      }
      return;
    }

    Alert.alert('Reset data', 'This will erase all your progress. Continue?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: doReset },
    ]);
  };

  if (!fontsLoaded) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Settings</Text>

      <View style={styles.row}>
        <Text style={styles.label}>Vibration</Text>
        <Switch
          value={settings.vibrationEnabled}
          onValueChange={(value) => onToggle('vibrationEnabled', value)}
        />
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Notifications</Text>
        <Switch
          value={settings.notificationsEnabled}
          onValueChange={(value) => onToggle('notificationsEnabled', value)}
        />
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Sound</Text>
        <Switch
          value={settings.soundEnabled}
          onValueChange={(value) => onToggle('soundEnabled', value)}
        />
      </View>

      <Pressable style={styles.resetButton} onPress={onReset}>
        <Text style={styles.resetText}>Reset all data</Text>
      </Pressable>

      <Pressable style={styles.back} onPress={() => navigation.goBack()}>
        <Text style={styles.backText}>Back</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF2D7', paddingTop: 64, paddingHorizontal: 28 },
  title: { fontFamily: 'Jua_400Regular', fontSize: 32, color: '#5D0000', marginBottom: 24 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
  },
  label: { fontFamily: 'Jua_400Regular', fontSize: 18, color: '#2B2B2B' },
  resetButton: { marginTop: 20, backgroundColor: '#FFD6D6', borderRadius: 9999, paddingVertical: 14, alignItems: 'center' },
  resetText: { fontFamily: 'Jua_400Regular', fontSize: 18, color: '#8A0000' },
  back: {
    alignSelf: 'center',
    backgroundColor: '#DFFFD6',
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 9999,
    marginTop: 30,
  },
  backText: { fontSize: 16, fontWeight: '700', color: '#000' },
});
