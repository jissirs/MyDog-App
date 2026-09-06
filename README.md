# MyDog 🐕

แอปจับเวลาโฟกัส (Pomodoro-style) ที่ผูกกับการดูแลสัตว์เลี้ยงเสมือน สร้างด้วย **React Native + Expo**

ยิ่งโฟกัสนาน สัตว์เลี้ยงยิ่งมีความสุข ได้เหรียญไปซื้อของกิน และรักษาสตรีคการโฟกัสรายวันไว้ได้

## ฟีเจอร์

- ⏱️ **Focus Timer** ปรับเวลาได้ 1–60 นาที พร้อมโหมด Deep Focus (กันหน้าจอดับ + ลงโทษถ้าออกจากแอปกลางคัน)
- 🐾 **สถานะสัตว์เลี้ยง** Hunger / Happiness / Sleep เปลี่ยนแบบเรียลไทม์ พร้อมอารมณ์ 9 แบบ (ปกติ, มีความสุข, มีความสุขมาก, เศร้า, ง่วง, หมดแรง, เครียด, หิว, หิวจัด) แต่ละแบบมีภาพเป็นของตัวเอง
- 🛍️ **Shop & Catalog** ใช้เหรียญที่ได้จากการโฟกัสซื้อของกินให้สัตว์เลี้ยง
- 🎯 **Daily Quests** เควสต์รายวันที่รีเซ็ตตามเวลาท้องถิ่น พร้อมรางวัลเหรียญ
- 🔥 **Focus Streak** นับจำนวนวันติดต่อกันที่โฟกัสสำเร็จ แสดงทั้งหน้า Home และ History
- 📊 **History** กราฟสรุปเวลาโฟกัสย้อนหลัง 7 วัน และสถิติสะสมตลอดกาล
- 🔔 **Notifications** เตือนเมื่อสัตว์เลี้ยงเริ่มหิว (เปิด/ปิดได้ในหน้า Settings)
- 💾 บันทึกข้อมูลทั้งหมดลงเครื่องด้วย AsyncStorage ปิดแอปแล้วเปิดใหม่ข้อมูลยังอยู่

## เทคโนโลยีที่ใช้

- [Expo](https://expo.dev) (SDK 54) + React Native 0.81
- React Navigation (native-stack)
- AsyncStorage สำหรับ persistence
- expo-notifications, expo-keep-awake, expo-font

## เริ่มต้นใช้งาน

ต้องมี Node.js (LTS) และ npm ติดตั้งไว้ก่อน

```bash
npm install
npx expo start
```

จากนั้นเปิดด้วย Expo Go บนมือถือ, กด `a` สำหรับ Android emulator, `i` สำหรับ iOS simulator, หรือ `w` สำหรับเปิดในเว็บเบราว์เซอร์

## โครงสร้างโปรเจกต์

```
App.jsx                 ตั้งค่า navigation หลัก
index.jsx               จุดเริ่มต้นของแอป
screens/                หน้าจอทั้งหมด (Welcome, Onboarding, Home, Shop, Catalog, Quests, History, Settings)
utils/
  storage.js             อ่าน/เขียน state รวมของแอปผ่าน AsyncStorage
  items.js               แคตตาล็อกไอเท็มในเกม
  quests.js              ระบบเควสต์รายวัน
  stats.js               สถิติรายวัน/สะสม และ focus streak
  notifications.js       ระบบแจ้งเตือนความหิว
  merge.js / date.js     helper ทั่วไป
```

รายละเอียดเชิงลึกสำหรับผู้เริ่มต้น (แผนการเรียนรายบท, แบบฝึกหัด, คู่มือ debug) ดูได้ที่ [`README.txt`](README.txt)

## License

0BSD
