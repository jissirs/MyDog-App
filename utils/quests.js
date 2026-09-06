// หน้าที่ไฟล์: ระบบเควสต์รายวัน อัปเดตความคืบหน้าและแจกรางวัลเมื่อครบเป้า
import { readState, writeState } from './storage';
import { toDateKey } from './date';

export const QUEST_DEFS = [
  { id: 'focus_10m', metric: 'focusSeconds', goal: 600, reward: 20, label: 'Focus for 10 minutes' },
  { id: 'earn_50_coins', metric: 'coinsEarned', goal: 50, reward: 15, label: 'Earn 50 coins' },
  { id: 'feed_3', metric: 'feeds', goal: 3, reward: 10, label: 'Feed your dog 3 times' },
];

// ใช้วันที่ตามเวลาท้องถิ่นเดียวกับ utils/date.js เพื่อไม่ให้เควสต์รีเซ็ตคนละเวลากับกราฟ History
// (ของเดิมใช้ toISOString() ซึ่งเป็นเวลา UTC ทำให้ในโซนเวลา UTC+7 เควสต์ของ "วันนี้" กลายเป็นของเมื่อวานตอนช่วงเที่ยงคืนถึงตี 7)
const todayKey = () => toDateKey();

const emptyProgress = () =>
  QUEST_DEFS.reduce((acc, quest) => {
    acc[quest.id] = { progress: 0, claimed: false };
    return acc;
  }, {});

// คืนสถานะเควสต์ของ "วันนี้" ถ้าข้อมูลเก่าเป็นของวันอื่นให้เริ่มใหม่
export const getTodayQuests = async () => {
  const state = await readState();
  const day = todayKey();
  const quests = state.quests;
  if (!quests || quests.day !== day) {
    return { day, progress: emptyProgress() };
  }
  return quests;
};

// บวกความคืบหน้าให้ทุกเควสต์ที่ตรงกับ metric ที่ระบุ
export const bumpQuestMetric = async (metric, amount) => {
  if (!amount) return null;
  const current = await getTodayQuests();
  const nextProgress = { ...current.progress };

  QUEST_DEFS.forEach((quest) => {
    if (quest.metric !== metric) return;
    const entry = nextProgress[quest.id] ?? { progress: 0, claimed: false };
    nextProgress[quest.id] = {
      ...entry,
      progress: Math.min(quest.goal, entry.progress + amount),
    };
  });

  const next = { day: current.day, progress: nextProgress };
  await writeState({ quests: next });
  return next;
};

// รับรางวัลเควสต์ที่ครบเป้าแล้วและยังไม่เคยเคลม
export const claimQuest = async (questId) => {
  const questDef = QUEST_DEFS.find((quest) => quest.id === questId);
  if (!questDef) return null;

  const current = await getTodayQuests();
  const entry = current.progress[questId];
  if (!entry || entry.claimed || entry.progress < questDef.goal) return null;

  const nextProgress = { ...current.progress, [questId]: { ...entry, claimed: true } };
  const state = await readState();
  await writeState({
    quests: { day: current.day, progress: nextProgress },
    coinBalance: (state.coinBalance || 0) + questDef.reward,
  });

  return questDef.reward;
};
