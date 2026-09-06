// หน้าที่ไฟล์: อ่าน/เขียน state รวมของทั้งแอปผ่าน AsyncStorage
import AsyncStorage from '@react-native-async-storage/async-storage';
import { mergeDeep } from './merge';

const STORAGE_KEY = '@mydog/app-state';

export const DEFAULT_STATE = {
  minutes: 1,
  deepFocus: false,
  focusSeconds: 0,
  coinFraction: 0,
  coinBalance: 0,
  onboardingDone: false,
  petStats: { hunger: 70, happiness: 70, sleep: 70 },
  ownedItems: [],
  quests: { day: '', progress: {} },
  settings: {
    vibrationEnabled: true,
    notificationsEnabled: true,
    soundEnabled: true,
  },
  history: {
    days: {},
    lifetimeFocusSeconds: 0,
    lifetimeCoins: 0,
  },
};

// อ่าน state ทั้งหมด แล้วรวมกับค่าเริ่มต้นเผื่อมีฟิลด์ใหม่ที่ยังไม่เคยบันทึก
export const readState = async () => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);
    return mergeDeep(DEFAULT_STATE, parsed);
  } catch {
    return DEFAULT_STATE;
  }
};

// เขียน patch บางส่วนโดยไม่ลบทิ้งข้อมูลเดิมที่ไม่เกี่ยวข้อง
// ต่อคิวการเขียนทีละครั้งกันไม่ให้ readState/writeState ของสองคำสั่งที่ยิงพร้อมกันชนกัน (race condition)
// จนข้อมูลที่เขียนไปก่อนหายไปเพราะถูกคำสั่งหลังเขียนทับด้วยข้อมูลเก่าที่มันอ่านไว้ก่อนหน้า
let writeQueue = Promise.resolve();

export const writeState = (patch) => {
  const result = writeQueue.then(async () => {
    const current = await readState();
    const next = mergeDeep(current, patch);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  });
  writeQueue = result.catch(() => {});
  return result;
};
