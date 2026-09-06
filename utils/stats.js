// หน้าที่ไฟล์: บันทึกและดึงสถิติรายวัน/สะสม เช่น เวลาโฟกัส เหรียญที่ได้ และจำนวนครั้งที่ให้อาหาร
import { readState, writeState } from './storage';
import { daysAgo, toDateKey } from './date';

const emptyDay = () => ({ focusSeconds: 0, coinsEarned: 0, feeds: 0 });

export const recordStats = async (patch) => {
  const state = await readState();
  const day = toDateKey();
  const existing = state.history?.days?.[day] ?? emptyDay();
  const nextDay = {
    focusSeconds: existing.focusSeconds + (patch.focusSeconds || 0),
    coinsEarned: existing.coinsEarned + (patch.coinsEarned || 0),
    feeds: existing.feeds + (patch.feeds || 0),
  };
  const history = {
    days: { ...(state.history?.days ?? {}), [day]: nextDay },
    lifetimeFocusSeconds: (state.history?.lifetimeFocusSeconds || 0) + (patch.focusSeconds || 0),
    lifetimeCoins: (state.history?.lifetimeCoins || 0) + (patch.coinsEarned || 0),
  };
  await writeState({ history });
  return history;
};

export const getLastNDays = async (n = 7) => {
  const state = await readState();
  const days = state.history?.days ?? {};
  const out = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = daysAgo(i, now);
    const key = toDateKey(d);
    out.push({ date: key, ...(days[key] ?? emptyDay()) });
  }
  return out;
};

// นับจำนวนวันติดต่อกันที่โฟกัสสำเร็จอย่างน้อย 1 ครั้ง โดยนับย้อนจากวันนี้
// ถ้าวันนี้ยังไม่ได้โฟกัสเลยจะเริ่มนับจากเมื่อวานแทน (ไม่ตัดสตรีคจนกว่าจะขึ้นวันใหม่โดยไม่ได้ทำ)
export const getFocusStreak = async () => {
  const state = await readState();
  const days = state.history?.days ?? {};
  const now = new Date();

  const hasFocus = (offset) => (days[toDateKey(daysAgo(offset, now))]?.focusSeconds ?? 0) > 0;

  let cursor = hasFocus(0) ? 0 : 1;
  let streak = 0;
  while (hasFocus(cursor)) {
    streak += 1;
    cursor += 1;
  }
  return streak;
};
