// หน้าที่ไฟล์: แคตตาล็อกไอเท็มในเกม + helper สำหรับใช้/ตรวจสอบไอเท็ม
import { clampPercent } from './merge';
import Bone from '../assets/Bone.png';
import Bread from '../assets/Bread.png';
import Chicken from '../assets/Chicken.png';
import Milk from '../assets/Milk.png';
import Steak from '../assets/Steak.png';
import Snack from '../assets/snack1.png';
import Water from '../assets/water.png';
import Buffet from '../assets/Buffet.jpg';
import Pizza from '../assets/pizza.webp';

export const ITEM_CATALOG = [
  { name: 'Water', image: Water, price: 5, effects: { sleep: 5 } },
  { name: 'Snack', image: Snack, price: 8, effects: { happiness: 8 } },
  { name: 'Bone', image: Bone, price: 10, effects: { hunger: 10 } },
  { name: 'Milk', image: Milk, price: 12, effects: { happiness: 10 } },
  { name: 'Bread', image: Bread, price: 15, effects: { hunger: 15 } },
  { name: 'Pizza', image: Pizza, price: 30, effects: { hunger: 30, happiness: 15 } },
  { name: 'Chicken', image: Chicken, price: 25, effects: { hunger: 25, happiness: 5 } },
  { name: 'Steak', image: Steak, price: 40, effects: { hunger: 35, happiness: 10 } },
  { name: 'Buffet', image: Buffet, price: 60, effects: { hunger: 50, happiness: 20, sleep: 10 } },
];

export const ITEM_COUNT = ITEM_CATALOG.length;

// แปลงค่าใด ๆ ให้เป็นจำนวนเต็มไม่ติดลบเสมอ ป้องกันข้อมูลเพี้ยนจาก storage
export const toSafeInt = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
};

// ปรับ array ของที่ครอบครองให้มีความยาวตรงกับแคตตาล็อกปัจจุบันเสมอ
export const normalizeOwnedItems = (owned) => {
  const source = Array.isArray(owned) ? owned : [];
  return Array.from({ length: ITEM_COUNT }, (_, index) => toSafeInt(source[index]));
};

export const getItem = (index) => ITEM_CATALOG[index] ?? null;

export const describeEffect = (effects) => {
  if (!effects) return '';
  const parts = [];
  if (effects.hunger) parts.push(`+${effects.hunger} Hunger`);
  if (effects.happiness) parts.push(`+${effects.happiness} Happiness`);
  if (effects.sleep) parts.push(`+${effects.sleep} Sleep`);
  return parts.join(' ');
};

export const applyItemEffects = (stats, effects) => ({
  hunger: clampPercent((stats?.hunger ?? 0) + (effects?.hunger || 0)),
  happiness: clampPercent((stats?.happiness ?? 0) + (effects?.happiness || 0)),
  sleep: clampPercent((stats?.sleep ?? 0) + (effects?.sleep || 0)),
});
