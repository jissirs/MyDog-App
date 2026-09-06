// หน้าที่ไฟล์: จุดเริ่มต้นของแอปสำหรับ Expo/React Native
import { registerRootComponent } from 'expo';

import App from './App';

// ฟังก์ชัน `registerRootComponent` จะผูก `App` เข้ากับระบบเริ่มต้นของแอป
// ทำให้ทั้ง Expo Go และ native build ตั้งค่าสภาพแวดล้อมได้ถูกต้อง
registerRootComponent(App);
