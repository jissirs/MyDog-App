// หน้าที่ไฟล์: ระบบแจ้งเตือนความหิวของสัตว์เลี้ยง
import * as Notifications from 'expo-notifications';

let scheduledId = null;

// ตั้งค่าวิธีแสดงผล notification ตอนแอปเปิดอยู่ เรียกครั้งเดียวตอนแอปเริ่ม
export const configureHandler = async () => {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
};

export const ensurePermission = async () => {
  const { status } = await Notifications.getPermissionsAsync();
  if (status === 'granted') return true;
  const { status: requested } = await Notifications.requestPermissionsAsync();
  return requested === 'granted';
};

// ตั้งเตือนเมื่อครบ `seconds` วินาที ถ้ามีตัวเก่าค้างอยู่จะยกเลิกก่อนเสมอ
export const scheduleHungerReminder = async (seconds) => {
  const granted = await ensurePermission();
  if (!granted) return null;

  await cancelHungerReminder();
  scheduledId = await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Your dog is hungry!',
      body: 'Go feed your dog before it gets too hungry.',
    },
    trigger: { seconds, repeats: false },
  });
  return scheduledId;
};

export const cancelHungerReminder = async () => {
  if (!scheduledId) return;
  await Notifications.cancelScheduledNotificationAsync(scheduledId).catch(() => {});
  scheduledId = null;
};
