// หน้าที่ไฟล์: หน้าหลักของเกมโฟกัส จัดการเวลาโฟกัส ค่าสัตว์เลี้ยง และปุ่มนำทางหลัก
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Image, Modal, Pressable, StyleSheet, Switch, Text, View, Vibration, useWindowDimensions } from 'react-native';
import Slider from '@react-native-community/slider';
import { useFonts, Jua_400Regular } from '@expo-google-fonts/jua';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { bumpQuestMetric } from '../utils/quests';
import { getFocusStreak, recordStats } from '../utils/stats';
import { cancelHungerReminder, scheduleHungerReminder } from '../utils/notifications';
import { DEFAULT_STATE, readState, writeState } from '../utils/storage';
import { clampPercent } from '../utils/merge';
import Petbase from '../assets/Petbase.png';
import Star from '../assets/Star.png';
import WhiteDogNormal from '../assets/WhiteDog1.gif';
import WhiteDogHappy from '../assets/WhiteDog2.gif';
import WhiteDogSad from '../assets/WhiteDog3.gif';
import WhiteDogHungry from '../assets/WhiteDog5.gif';
import WhiteDogVeryHappy from '../assets/WhiteDogVeryHappy.png';
import WhiteDogSleepy from '../assets/WhiteDogSleepy.png';
import WhiteDogExhausted from '../assets/WhiteDogExhausted.png';
import WhiteDogStressed from '../assets/WhiteDogStressed.png';
import WhiteDogStarving from '../assets/WhiteDogStarving.png';
import Gold from '../assets/Gold.png';
import Shop from '../assets/Shop.png';
import Catalog from '../assets/Catalog.png';
import Happy from '../assets/Happy.png';
import Pizza from '../assets/pizza.webp';
import Sleep from '../assets/Sleep.png';


// ===== ค่าปรับสมดุลการเล่น =====
const HAPPINESS_GAIN_PER_SECOND = 2 / 60;
const HAPPINESS_GAIN_WHEN_STARVING_MULTIPLIER = 0.5;
const HAPPINESS_PENALTY_WHEN_LEAVING_APP = 12;
const HAPPINESS_PENALTY_WHEN_BREAKING_DEEP_FOCUS = 25;
const DEEP_FOCUS_BREAK_COOLDOWN_SECONDS = 60;
const SLEEP_LOSS_PER_SECOND = 100 / (60 * 60);
const SLEEP_RECOVERY_PER_SECOND = 100 / (60 * 90);
const COINS_PER_SECOND = 40 / (60 * 60);
const HUNGER_DRAIN_PER_TICK = 1;
const HUNGER_TICK_SECONDS = 30;
const INITIAL_PET_STATS = DEFAULT_STATE.petStats;
const DEEP_FOCUS_KEEP_AWAKE_TAG = 'myapp-deep-focus';
const RESPONSIVE_BASE_WIDTH = 1920;
const RESPONSIVE_BASE_HEIGHT = 1080;
const SIMULATOR_REFERENCE_WIDTH = 430;
const SIMULATOR_REFERENCE_HEIGHT = 932;

// จำกัดค่าสเตตัสให้อยู่ในช่วง 0..100 เพื่อความปลอดภัยของ UI และข้อมูลที่บันทึก
const normalizeStat = (value, fallback) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return clampPercent(numeric);
};
const normalizePetStats = (stats) => ({
  hunger: normalizeStat(stats?.hunger, INITIAL_PET_STATS.hunger),
  happiness: normalizeStat(stats?.happiness, INITIAL_PET_STATS.happiness),
  sleep: normalizeStat(stats?.sleep, INITIAL_PET_STATS.sleep),
});
// ฟังก์ชันจัดรูปแบบที่ใช้กับตัวจับเวลาโฟกัส
const formatTwoDigits = (value) => String(value).padStart(2, '0');
const formatDuration = (seconds) => {
  const minutes = Math.floor(seconds / 60);
  const secondsOnly = seconds % 60;
  return `${formatTwoDigits(minutes)}:${formatTwoDigits(secondsOnly)}`;
};
const getEnergyColor = (percent) => {
  if (percent > 70) return '#4CE20A';
  if (percent > 30) return '#E8DB00';
  return '#E53131';
};
// ตัดสินอารมณ์ของน้องหมาจากค่าสเตตัสปัจจุบัน
const getDogMood = ({ hunger, happiness, sleep }) => {
  // ตรวจสถานะวิกฤตก่อน
  if (hunger <= 10) return 'starving';
  if (sleep <= 10) return 'exhausted';

  // ตรวจสถานะเชิงบวก
  if (hunger >= 70 && happiness >= 75 && sleep >= 65) return 'veryHappy';
  if (hunger >= 45 && happiness >= 65 && sleep >= 40) return 'happy';

  // ตรวจสถานะเชิงลบจากหลายค่าสเตตัสที่ต่ำพร้อมกัน
  const lowStatCount = [hunger, happiness, sleep].filter((value) => value <= 30).length;
  if (lowStatCount >= 2) return 'stressed';
  if (happiness <= 25) return 'sad';
  if (sleep <= 25) return 'sleepy';
  if (hunger <= 25) return 'hungry';

  return 'normal';
};
// ภาพประจำแต่ละอารมณ์ ให้ตรงกับสถานะที่ getDogMood() คืนค่าได้ครบทุกแบบ
const DOG_MOOD_IMAGES = {
  veryHappy: WhiteDogVeryHappy,
  happy: WhiteDogHappy,
  normal: WhiteDogNormal,
  sad: WhiteDogSad,
  sleepy: WhiteDogSleepy,
  exhausted: WhiteDogExhausted,
  stressed: WhiteDogStressed,
  hungry: WhiteDogHungry,
  starving: WhiteDogStarving,
};
// อ่านข้อมูลสัตว์เลี้ยงที่บันทึกไว้จาก local storage
const loadPetStorage = async () => readState();

// รวมและบันทึกสถานะหน้าจอปัจจุบันลง storage
const savePetStorage = async (data) => {
  try {
    await writeState(data);
  } catch {
    // เมื่อล้มเหลวให้ข้ามไป เพื่อให้แอปยังทำงานต่อได้
  }
};

export default function HomeScreen({ navigation }) {
  // ===== สถานะของหน้าจอ =====
  const [fontsLoaded] = useFonts({ Jua_400Regular });
  const [minutes, setMinutes] = useState(1);
  const [deepFocus, setDeepFocus] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [wasFinished, setWasFinished] = useState(false);
  const [petStats, setPetStats] = useState(INITIAL_PET_STATS);
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [focusSeconds, setFocusSeconds] = useState(0);
  const [coinBalance, setCoinBalance] = useState(0);
  const [vibrationEnabled, setVibrationEnabled] = useState(true);
  const [sessionFocusSeconds, setSessionFocusSeconds] = useState(0);
  const [deepFocusCooldownUntil, setDeepFocusCooldownUntil] = useState(0);
  const [cooldownLeftSeconds, setCooldownLeftSeconds] = useState(0);
  const [showSummary, setShowSummary] = useState(false);
  const [summaryData, setSummaryData] = useState({ coins: 0, happiness: 0, duration: '00:00' });
  const [streak, setStreak] = useState(0);
  const isHomeFocused = useIsFocused();
  const hasHandledStarvingRef = useRef(false);
  const hasHydratedStorageRef = useRef(false);
  const coinFractionRef = useRef(0);
  const isRunningRef = useRef(false);
  const deepFocusRef = useRef(false);
  const appStateRef = useRef(AppState.currentState);
  // ===== วงจรชีวิตและ side effects =====
  // โหลดข้อมูลที่เคยบันทึกไว้ครั้งเดียวตอน mount
  useEffect(() => {
    let isMounted = true;

    const hydrate = async () => {
      const saved = await loadPetStorage();
      if (!isMounted) {
        hasHydratedStorageRef.current = true;
        return;
      }

      if (typeof saved.minutes === 'number') setMinutes(Math.max(1, Math.round(saved.minutes)));
      if (typeof saved.deepFocus === 'boolean') setDeepFocus(saved.deepFocus);
      if (typeof saved.focusSeconds === 'number') {
        setFocusSeconds(Math.max(0, Math.floor(saved.focusSeconds)));
      }
      if (typeof saved.coinBalance === 'number') {
        setCoinBalance(Math.max(0, Math.floor(saved.coinBalance)));
      } else if (typeof saved.focusSeconds === 'number') {
        const restoredFocusSeconds = Math.max(0, Math.floor(saved.focusSeconds));
        setCoinBalance(Math.floor(restoredFocusSeconds * COINS_PER_SECOND));
      }
      if (typeof saved.coinFraction === 'number' && Number.isFinite(saved.coinFraction)) {
        coinFractionRef.current = Math.max(0, saved.coinFraction);
      }
      if (saved.petStats) {
        setPetStats(normalizePetStats(saved.petStats));
      }
      setVibrationEnabled(saved.settings?.vibrationEnabled ?? true);

      hasHydratedStorageRef.current = true;
    };

    hydrate();

    return () => {
      isMounted = false;
    };
  }, []);

  // รีเฟรชสเตตัส/เหรียญเมื่อกลับมาจากหน้าอื่น
  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      const refreshFromStorage = async () => {
        const saved = await loadPetStorage();
        if (!isActive) return;

        const nextCoin = Number(saved.coinBalance);
        if (Number.isFinite(nextCoin)) {
          setCoinBalance(Math.max(0, Math.floor(nextCoin)));
        }

        if (saved.petStats) {
          setPetStats(normalizePetStats(saved.petStats));
        }
        setVibrationEnabled(saved.settings?.vibrationEnabled ?? true);

        const currentStreak = await getFocusStreak();
        if (!isActive) return;
        setStreak(currentStreak);
      };
      refreshFromStorage();
      return () => {
        isActive = false;
      };
    }, [])
  );

  // บันทึกค่าที่เกี่ยวกับหน้า Home ขณะหน้านี้ถูกโฟกัส
  useEffect(() => {
    if (!hasHydratedStorageRef.current) return;
    if (!isHomeFocused) return;

    savePetStorage({
      minutes,
      deepFocus,
      focusSeconds,
      coinBalance,
      coinFraction: coinFractionRef.current,
      petStats,
    });
  }, [minutes, deepFocus, focusSeconds, coinBalance, petStats, isHomeFocused]);

  // ทุกวินาทีระหว่างโฟกัส: นับถอยหลัง ให้รางวัล และอัปเดตสเตตัส
  useEffect(() => {
    if (!isRunning) return;

    const id = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 0) return 0;
        if (prev === 1) {
          setWasFinished(true);
          return 0;
        }
        return prev - 1;
      });

      setPetStats((prev) => ({
        ...prev,
        happiness: clampPercent(
          prev.happiness +
          HAPPINESS_GAIN_PER_SECOND *
          (prev.hunger <= 0 ? HAPPINESS_GAIN_WHEN_STARVING_MULTIPLIER : 1)
        ),
        sleep: clampPercent(prev.sleep - SLEEP_LOSS_PER_SECOND),
      }));
      coinFractionRef.current += COINS_PER_SECOND;
      const gainedCoins = Math.floor(coinFractionRef.current);
      if (gainedCoins > 0) {
        setCoinBalance((prev) => prev + gainedCoins);
        coinFractionRef.current -= gainedCoins;
      }
      setFocusSeconds((prev) => prev + 1);
      setSessionFocusSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(id);
  }, [isRunning]);

  // เก็บค่า `isRunning` ลง ref เพื่อใช้งานใน callback ของ AppState
  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  useEffect(() => {
    deepFocusRef.current = deepFocus;
  }, [deepFocus]);

  // ตัวจับเวลาคูลดาวน์เมื่อ Deep Focus ถูกขัดจังหวะ
  useEffect(() => {
    if (!deepFocusCooldownUntil) {
      setCooldownLeftSeconds(0);
      return;
    }
    const updateCooldown = () => {
      const left = Math.max(0, Math.ceil((deepFocusCooldownUntil - Date.now()) / 1000));
      setCooldownLeftSeconds(left);
      if (left === 0) {
        setDeepFocusCooldownUntil(0);
      }
    };
    updateCooldown();
    const id = setInterval(updateCooldown, 1000);
    return () => clearInterval(id);
  }, [deepFocusCooldownUntil]);

  // โหมด Deep Focus จะกันหน้าจอดับระหว่างช่วงโฟกัสที่กำลังทำงาน
  useEffect(() => {
    let active = true;
    const syncKeepAwake = async () => {
      try {
        if (deepFocus && isRunning) {
          await activateKeepAwakeAsync(DEEP_FOCUS_KEEP_AWAKE_TAG);
        } else {
          await deactivateKeepAwake(DEEP_FOCUS_KEEP_AWAKE_TAG);
        }
      } catch {
        // ไม่ต้องทำอะไรเพิ่ม
      }
    };
    syncKeepAwake();
    return () => {
      if (!active) return;
      active = false;
      deactivateKeepAwake(DEEP_FOCUS_KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [deepFocus, isRunning]);

  // หากออกจากแอประหว่างโฟกัส: หยุด session และหักค่าความสุข
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      const prevAppState = appStateRef.current;
      appStateRef.current = nextAppState;
      const leavingApp =
        prevAppState === 'active' && (nextAppState === 'inactive' || nextAppState === 'background');
      if (!leavingApp || !isRunningRef.current) return;

      setIsRunning(false);
      setWasFinished(false);
      setSessionFocusSeconds(0);
      const isDeepFocusActive = deepFocusRef.current;
      const penalty = isDeepFocusActive
        ? HAPPINESS_PENALTY_WHEN_BREAKING_DEEP_FOCUS
        : HAPPINESS_PENALTY_WHEN_LEAVING_APP;
      setPetStats((prev) => ({
        ...prev,
        happiness: clampPercent(prev.happiness - penalty),
      }));
      if (isDeepFocusActive) {
        setDeepFocusCooldownUntil(Date.now() + DEEP_FOCUS_BREAK_COOLDOWN_SECONDS * 1000);
        Alert.alert('', 'Deep Focus failed because you left the app.');
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  // พฤติกรรมเมื่อจบ session (สั่น + แสดงสรุปผล)
  useEffect(() => {
    if (!isRunning || remainingSeconds > 0) return;

    setIsRunning(false);
    if (wasFinished) {
      setWasFinished(false);
      if (vibrationEnabled) {
        Vibration.vibrate([0, 350, 180, 350]);
      }

      const earnedCoins = Math.floor(sessionFocusSeconds * COINS_PER_SECOND);
      const happinessGain = sessionFocusSeconds * HAPPINESS_GAIN_PER_SECOND;

      setSummaryData({
        coins: earnedCoins,
        happiness: happinessGain,
        duration: formatDuration(sessionFocusSeconds),
      });
      setShowSummary(true);

      recordStats({ focusSeconds: sessionFocusSeconds, coinsEarned: earnedCoins }).then(() =>
        getFocusStreak().then(setStreak)
      );
      bumpQuestMetric('focusSeconds', sessionFocusSeconds);
      bumpQuestMetric('coinsEarned', earnedCoins);

      setSessionFocusSeconds(0);
    }
  }, [isRunning, remainingSeconds, sessionFocusSeconds, vibrationEnabled, wasFinished]);

  // ลดค่า hunger ตามรอบเวลาแยกต่างหากระหว่างโฟกัส
  useEffect(() => {
    if (!isRunning) return;

    const statTick = setInterval(() => {
      setPetStats((prev) => ({
        ...prev,
        hunger: clampPercent(prev.hunger - HUNGER_DRAIN_PER_TICK),
      }));
    }, HUNGER_TICK_SECONDS * 1000);

    return () => clearInterval(statTick);
  }, [isRunning]);

  // ฟื้นค่า sleep ทีละน้อยเมื่อไม่ได้โฟกัส
  useEffect(() => {
    if (isRunning) return;

    const recoverId = setInterval(() => {
      setPetStats((prev) => ({
        ...prev,
        sleep: clampPercent(prev.sleep + SLEEP_RECOVERY_PER_SECOND),
      }));
    }, 1000);

    return () => clearInterval(recoverId);
  }, [isRunning]);

  // เตือนครั้งเดียวเมื่อ hunger ลดถึงศูนย์
  useEffect(() => {
    if (petStats.hunger > 0) {
      hasHandledStarvingRef.current = false;
      return;
    }

    if (hasHandledStarvingRef.current) return;
    hasHandledStarvingRef.current = true;

    Alert.alert('', 'Your pet is starving! Feed it before focusing again.');
  }, [petStats.hunger]);

  // ตั้งเวลา/ยกเลิกการแจ้งเตือนความหิวตามสถานะปัจจุบัน
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const state = await readState();
      if (cancelled) return;
      const notifOn = state.settings?.notificationsEnabled;
      if (!notifOn) return;

      if (petStats.hunger < 30) {
        scheduleHungerReminder(30 * 60);
      } else if (petStats.hunger > 60) {
        cancelHungerReminder();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [petStats.hunger]);

  // ===== ค่าที่คำนวณเพื่อใช้แสดงผล =====
  const mm = isRunning
    ? formatTwoDigits(Math.floor(remainingSeconds / 60))
    : formatTwoDigits(Math.round(minutes));
  const ss = isRunning ? formatTwoDigits(remainingSeconds % 60) : '00';

  const enPercent = petStats.hunger;
  const haPercent = petStats.happiness;
  const slPercent = petStats.sleep;
  const coins = coinBalance;
  const baseScale = Math.min(
    screenWidth / RESPONSIVE_BASE_WIDTH,
    screenHeight / RESPONSIVE_BASE_HEIGHT
  );
  const simulatorReferenceScale = Math.min(
    SIMULATOR_REFERENCE_WIDTH / RESPONSIVE_BASE_WIDTH,
    SIMULATOR_REFERENCE_HEIGHT / RESPONSIVE_BASE_HEIGHT
  );
  // สเกลที่ normalize แล้วช่วยให้ 430x932 ได้ layout ตามที่อนุมัติไว้
  const uiScale = Math.min(1.35, Math.max(0.9, baseScale / simulatorReferenceScale));
  const isScaledDisplay = true;
  const quickMenuTop = 140 * uiScale;
  const focusButtonLabel = isRunning
    ? 'Stop'
    : cooldownLeftSeconds > 0
      ? `Cooldown ${formatDuration(cooldownLeftSeconds)}`
      : 'Focus';
  const focusButtonFontSize = focusButtonLabel.length > 8 ? 24 : 38;
  const dogMood = getDogMood({ hunger: enPercent, happiness: haPercent, sleep: slPercent });
  const dogMoodImage = DOG_MOOD_IMAGES[dogMood] ?? WhiteDogNormal;
  const renderEnergyBar = (statName, percent) => {
    let iconSource;
    if (statName === 'Happiness') iconSource = Happy;
    else if (statName === 'Hunger') iconSource = Pizza;
    else if (statName === 'Sleep') iconSource = Sleep;

    return (
      <>
        {iconSource ? (
          <Image
            source={iconSource}
            style={[styles.statIcon, isScaledDisplay && { width: 30 * uiScale, height: 30 * uiScale }]}
          />
        ) : (
          <Text style={styles.energyIcon}>{statName}</Text>
        )}
        <View style={[styles.energyTrack, isScaledDisplay && { height: 14 * uiScale }]}>
          <View
            style={[
              styles.energyFill,
              { width: `${percent}%`, backgroundColor: getEnergyColor(percent) },
            ]}
          />
        </View>
      </>
    );
  };

  // ===== การกระทำจากผู้ใช้ =====
  const onFocusPress = () => {
    if (isRunning) {
      setWasFinished(false);
      setIsRunning(false);
      setSessionFocusSeconds(0);
      return;
    }

    if (cooldownLeftSeconds > 0) {
      Alert.alert('', `Deep Focus cooldown: ${formatDuration(cooldownLeftSeconds)}`);
      return;
    }

    const m = Math.max(1, Math.round(minutes));
    setRemainingSeconds(m * 60);
    setWasFinished(false);
    setSessionFocusSeconds(0);
    setIsRunning(true);
  };

  // ===== เงื่อนไขรอโหลด =====
  if (!fontsLoaded) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color="#5D0000" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.square} />
      <View style={styles.starContainer}>
        <Image source={Star} style={styles.star} />
      </View>
      <View style={styles.petbaseContainer}>
        <Image source={Petbase} style={styles.petbase} />
        <View style={styles.whiteDogContainer}>
          <Image
            source={dogMoodImage}
            style={[styles.whiteDog, isScaledDisplay && { width: 250 * uiScale, height: 250 * uiScale }]}
          />
        </View>
      </View>


      <View style={styles.main}>
        <View style={[styles.headerRow, isScaledDisplay && { top: 54 * uiScale, left: 28 * uiScale, right: 28 * uiScale }]}>
          <View style={[styles.energyPanel, isScaledDisplay && { width: 190 * uiScale }]}>
            <View style={styles.energyRow}>
              {renderEnergyBar('Hunger', enPercent)}
            </View>


            <View style={styles.energyDoubleRow}>
              <View style={styles.energyCell}>
                {renderEnergyBar('Happiness', haPercent)}
              </View>


              <View style={styles.energyCell}>
                {renderEnergyBar('Sleep', slPercent)}
              </View>
            </View>
          </View>
        </View>

        <View style={[styles.shopArea, isScaledDisplay && { top: 54 * uiScale, right: 28 * uiScale, gap: 8 * uiScale }]}>
          {streak > 0 ? (
            <View style={[styles.streakBadge, isScaledDisplay && { minWidth: 82 * uiScale, height: 30 * uiScale }]}>
              <Text style={[styles.streakText, isScaledDisplay && { fontSize: 16 * uiScale }]}>
                🔥 {streak}
              </Text>
            </View>
          ) : null}
          <View style={[styles.coinBadge, isScaledDisplay && { minWidth: 82 * uiScale, height: 34 * uiScale }]}>
            <Text style={[styles.coinText, isScaledDisplay && { fontSize: 24 * uiScale, lineHeight: 26 * uiScale }]}>
              {coins}
            </Text>
            <Image
              source={Gold}
              style={[styles.coinIcon, isScaledDisplay && { width: 30 * uiScale, height: 30 * uiScale }]}
            />
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.shopNavButton,
              isScaledDisplay && { paddingVertical: 5 * uiScale, paddingHorizontal: 17 * uiScale },
              isRunning && styles.navButtonDisabled,
              pressed && !isRunning && styles.navButtonPressed,
            ]}
            disabled={isRunning}
            onPress={() => navigation.navigate('Shop')}
          >
            <Image source={Shop} style={[styles.shopIcon, isScaledDisplay && { width: 35 * uiScale, height: 40 * uiScale }]} />
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.catalogNavButton,
              isScaledDisplay && { paddingVertical: 5 * uiScale, paddingHorizontal: 17 * uiScale },
              isRunning && styles.navButtonDisabled,
              pressed && !isRunning && styles.navButtonPressed,
            ]}
            disabled={isRunning}
            onPress={() => navigation.navigate('Catalog', { from: 'Home' })}
          >
            <Image
              source={Catalog}
              style={[styles.catalogIcon, isScaledDisplay && { width: 35 * uiScale, height: 40 * uiScale }]}
            />
          </Pressable>
        </View>

        <View
          style={[styles.quickMenu, { top: quickMenuTop }, isScaledDisplay && { left: 28 * uiScale, gap: 6 * uiScale }]}
          pointerEvents={isRunning ? 'none' : 'auto'}
        >
          <Pressable
            style={[
              styles.quickBtn,
              isScaledDisplay && { minWidth: 98 * uiScale, paddingHorizontal: 12 * uiScale, paddingVertical: 6 * uiScale },
              isRunning && styles.quickBtnDisabled,
            ]}
            disabled={isRunning}
            onPress={() => navigation.navigate('Quests')}
          >
            <Text style={[styles.quickBtnText, isScaledDisplay && { fontSize: 14 * uiScale }]}>Quests</Text>
          </Pressable>
          <Pressable
            style={[
              styles.quickBtn,
              isScaledDisplay && { minWidth: 98 * uiScale, paddingHorizontal: 12 * uiScale, paddingVertical: 6 * uiScale },
              isRunning && styles.quickBtnDisabled,
            ]}
            disabled={isRunning}
            onPress={() => navigation.navigate('History')}
          >
            <Text style={[styles.quickBtnText, isScaledDisplay && { fontSize: 14 * uiScale }]}>History</Text>
          </Pressable>
          <Pressable
            style={[
              styles.quickBtn,
              isScaledDisplay && { minWidth: 98 * uiScale, paddingHorizontal: 12 * uiScale, paddingVertical: 6 * uiScale },
              isRunning && styles.quickBtnDisabled,
            ]}
            disabled={isRunning}
            onPress={() => navigation.navigate('Settings')}
          >
            <Text style={[styles.quickBtnText, isScaledDisplay && { fontSize: 14 * uiScale }]}>Settings</Text>
          </Pressable>
        </View>


        <View style={styles.timerRow}>
          <View style={[styles.timerBox, isScaledDisplay && { width: 90 * uiScale, height: 90 * uiScale }]}>
            <Text style={[styles.timerText, isScaledDisplay && { fontSize: 60 * uiScale }]}>{mm}</Text>
          </View>
          <View style={[styles.timerBox, isScaledDisplay && { width: 90 * uiScale, height: 90 * uiScale }]}>
            <Text style={[styles.timerText, isScaledDisplay && { fontSize: 60 * uiScale }]}>{ss}</Text>
          </View>
        </View>


        <View style={styles.sliderWrap}>
          <Slider
            style={styles.slider}
            minimumValue={1}
            maximumValue={60}
            step={1}
            value={minutes}
            onValueChange={setMinutes}
            disabled={isRunning}
            minimumTrackTintColor="#FFFFFF"
            maximumTrackTintColor="#FFFFFF"
            thumbTintColor="#5D0000"
          />
        </View>

        <View style={styles.toggleRow}>
          <Text style={[styles.toggleLabel, isScaledDisplay && { fontSize: 22 * uiScale }]}>Deep Focus</Text>
          <Switch
            value={deepFocus}
            onValueChange={setDeepFocus}
            disabled={isRunning}
            trackColor={{ false: '#FFFFFF', true: '#FFFFFF' }}
            thumbColor="#5D0000"
            ios_backgroundColor="#FFFFFF"
          />
        </View>
      </View>

      <View style={styles.footer}>
        <Pressable
          style={({ pressed }) => [
            styles.button,
            isScaledDisplay && {
              minWidth: 170 * uiScale,
              maxWidth: 260 * uiScale,
              paddingVertical: 5 * uiScale,
              paddingHorizontal: 28 * uiScale,
            },
            cooldownLeftSeconds > 0 && !isRunning && styles.buttonDisabled,
            pressed && styles.buttonPressed,
          ]}
          disabled={cooldownLeftSeconds > 0 && !isRunning}
          onPress={onFocusPress}
        >
          <Text numberOfLines={1} style={[styles.buttonText, isScaledDisplay && { fontSize: focusButtonFontSize * uiScale }]}>
            {focusButtonLabel}
          </Text>
        </Pressable>
      </View>

      <Modal transparent visible={showSummary} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Focus Complete!</Text>
            <View style={styles.modalDogBox}>
              <Image source={WhiteDogVeryHappy} style={styles.modalDog} />
            </View>
            <Text style={styles.modalDuration}>Time: {summaryData.duration}</Text>

            <View style={styles.modalRewards}>
              <View style={styles.modalRewardRow}>
                <Image source={Gold} style={styles.modalRewardIcon} />
                <Text style={styles.modalRewardText}>+ {summaryData.coins} coins</Text>
              </View>
              <View style={styles.modalRewardRow}>
                <Image source={Happy} style={styles.modalRewardIcon} />
                <Text style={styles.modalRewardText}>+ {summaryData.happiness.toFixed(1)} happiness</Text>
              </View>
            </View>

            <Pressable
              style={({ pressed }) => [styles.modalButton, pressed && styles.modalButtonPressed]}
              onPress={() => setShowSummary(false)}
            >
              <Text style={styles.modalButtonText}>Collect</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF2D7',
  },
  container: {
    flex: 1,
    backgroundColor: '#FFF2D7',
    overflow: 'hidden',
  },
  square: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '54%',
    backgroundColor: '#AE5CB9',
  },
  starContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '50%',
    alignItems: 'center',
  },
  star: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },

  petbaseContainer: {
    position: 'absolute',
    top: '45%',
    left: 0,
    right: 0,
    width: '100%',
    alignItems: 'center',
  },
  petbase: {
    width: '100%',
    maxWidth: 620,
    aspectRatio: 430 / 180,
    resizeMode: 'contain',
  },
  whiteDogContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: '22%',
    alignItems: 'center',
    zIndex: 2,
    pointerEvents: 'none',
  },
  whiteDog: {
    width: 250,
    height: 250,
    resizeMode: 'contain',
  },
  main: {
    flex: 1,
    paddingHorizontal: 28,
    paddingTop: 24,
    justifyContent: 'flex-end',
    zIndex: 1,
  },
  headerRow: {
    position: 'absolute',
    top: 54,
    left: 28,
    right: 28,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  energyPanel: {
    width: 190,
    gap: 6,
  },
  energyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  energyDoubleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  energyCell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  energyIcon: {
    width: 20,
    textAlign: 'center',
    fontSize: 14,
  },
  statIcon: {
    width: 30,
    height: 30,
    resizeMode: 'contain',
  },
  energyTrack: {
    flex: 1,
    height: 14,
    borderRadius: 9999,
    backgroundColor: '#EFEFEF',
    overflow: 'hidden',
  },
  energyFill: {
    height: '100%',
    borderRadius: 9999,
  },
  shopArea: {
    position: 'absolute',
    top: 54,
    right: 28,
    alignItems: 'center',
    gap: 8,
  },
  streakBadge: {
    minWidth: 82,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFE1A6',
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakText: {
    fontFamily: 'Jua_400Regular',
    color: '#8A4B00',
    fontSize: 16,
  },
  coinBadge: {
    minWidth: 82,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#D9D9D9',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  coinText: {
    fontFamily: 'Jua_400Regular',
    color: '#000000',
    fontSize: 24,
    lineHeight: 26,
    marginLeft: 10,
  },
  coinIcon: {
    width: 30,
    height: 30,
    resizeMode: 'contain',

  },
  shopNavButton: {
    backgroundColor: '#FFDCA6',
    borderRadius: 30,
    paddingVertical: 5,
    paddingHorizontal: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopIcon: {
    width: 35,
    height: 40,
    resizeMode: 'contain',
  },
  catalogNavButton: {
    backgroundColor: '#FFDCA6',
    borderRadius: 30,
    paddingVertical: 5,
    paddingHorizontal: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navButtonDisabled: {
    opacity: 0.5,
  },
  navButtonPressed: {
    opacity: 0.85,
  },
  catalogIcon: {
    width: 35,
    height: 40,
    resizeMode: 'contain',
  },
  timerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 10,
  },
  timerBox: {
    width: 90,
    height: 90,
    borderRadius: 28,
    backgroundColor: '#D9D9D9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerText: {
    fontFamily: 'Jua_400Regular',
    color: '#000000',
    fontSize: 60,
  },
  sliderWrap: {
    marginBottom: 36,
    paddingHorizontal: 4,
  },
  slider: {
    width: '100%',
    height: 44,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 70,
    paddingVertical: 15,
  },
  toggleLabel: {
    fontFamily: 'Jua_400Regular',
    color: '#000000',
    fontSize: 22,
  },
  footer: {
    paddingHorizontal: 28,
    paddingBottom: 40,
    alignItems: 'center',
  },
  quickMenu: {
    position: 'absolute',
    top: 140,
    left: 20,
    alignItems: 'flex-start',
    gap: 6,
    zIndex: 1,
  },
  quickBtn: {
    backgroundColor: 'rgba(255,255,255,0.85)',
    minWidth: 98,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9999,
    alignItems: 'center',
  },
  quickBtnDisabled: {
    opacity: 0.5,
  },
  quickBtnText: {
    fontFamily: 'Jua_400Regular',
    color: '#2B2B2B',
    fontSize: 14,
  },
  button: {
    width: '100%',
    maxWidth: 170,
    paddingVertical: 5,
    paddingHorizontal: 28,
    backgroundColor: '#DFFFD6',
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPressed: {
    opacity: 0.88,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontFamily: 'Jua_400Regular',
    color: 'black',
    fontSize: 38,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCard: {
    width: '85%',
    backgroundColor: '#FFFFFF',
    borderRadius: 30,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 15,
    elevation: 10,
  },
  modalTitle: {
    fontFamily: 'Jua_400Regular',
    fontSize: 32,
    color: '#1a237e',
    marginBottom: 10,
  },
  modalDogBox: {
    width: 130,
    height: 130,
    marginBottom: 5,
  },
  modalDog: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  modalDuration: {
    fontFamily: 'Jua_400Regular',
    fontSize: 20,
    color: '#666',
    marginBottom: 20,
  },
  modalRewards: {
    width: '100%',
    gap: 12,
    marginBottom: 25,
  },
  modalRewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F7F7FD',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 16,
    gap: 12,
  },
  modalRewardIcon: {
    width: 32,
    height: 32,
    resizeMode: 'contain',
  },
  modalRewardText: {
    fontFamily: 'Jua_400Regular',
    fontSize: 24,
    color: '#333',
  },
  modalButton: {
    width: '100%',
    backgroundColor: '#DFFFD6',
    borderRadius: 20,
    paddingVertical: 14,
    alignItems: 'center',
  },
  modalButtonPressed: {
    opacity: 0.8,
  },
  modalButtonText: {
    fontFamily: 'Jua_400Regular',
    fontSize: 32,
    color: '#0F5D00',
  },
});