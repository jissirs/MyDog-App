import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Image, Modal, Pressable, StyleSheet, Switch, Text, View, Vibration, useWindowDimensions } from 'react-native';
import Slider from '@react-native-community/slider';
import { useFonts, Jua_400Regular } from '@expo-google-fonts/jua';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Petbase from '../assets/Petbase.png';
import Star from '../assets/Star.png';
import WhiteDogNormal from '../assets/WhiteDog1.gif';
import WhiteDogHappy from '../assets/WhiteDog2.gif';
import WhiteDogSad from '../assets/WhiteDog3.gif';
import WhiteDogHungry from '../assets/WhiteDog5.gif';
import Gold from '../assets/Gold.png';
import Shop from '../assets/Shop.png';
import Catalog from '../assets/Catalog.png';
import Happy from '../assets/Happy.png';
import Pizza from '../assets/pizza.png';
import Sleep from '../assets/Sleep.png';


// ===== Gameplay tuning constants =====
const HAPPINESS_GAIN_PER_SECOND = 100 / (60 * 60);
const HAPPINESS_GAIN_WHEN_STARVING_MULTIPLIER = 0.5;
const HAPPINESS_PENALTY_WHEN_LEAVING_APP = 12;
const SLEEP_LOSS_PER_SECOND = 100 / (60 * 60);
const SLEEP_RECOVERY_PER_SECOND = 100 / (60 * 90);
const COINS_PER_SECOND = 40 / (60 * 60);
const HUNGER_DRAIN_PER_TICK = 1;
const HUNGER_TICK_SECONDS = 30;
const INITIAL_PET_STATS = { hunger: 100, happiness: 10, sleep: 100 };
const PET_STORAGE_KEY = 'pet_storage_v1';

// Clamp any stat to 0..100 for safe UI and storage values.
const clampPercent = (value) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.max(0, Math.min(100, numeric));
};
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
// Format utilities used by the focus timer.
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
// Decide dog mood from current stats.
const getDogMood = ({ hunger, happiness, sleep }) => {
  // Critical states first
  if (hunger <= 10) return 'starving';
  if (sleep <= 10) return 'exhausted';

  // Positive states
  if (hunger >= 70 && happiness >= 75 && sleep >= 65) return 'veryHappy';
  if (hunger >= 45 && happiness >= 65 && sleep >= 40) return 'happy';

  // Negative states from mixed low stats
  const lowStatCount = [hunger, happiness, sleep].filter((value) => value <= 30).length;
  if (lowStatCount >= 2) return 'stressed';
  if (happiness <= 25) return 'sad';
  if (sleep <= 25) return 'sleepy';
  if (hunger <= 25) return 'hungry';

  return 'normal';
};
// Build result message shown when focus session completes.
const buildFocusSummary = (sessionSeconds) => {
  const earnedCoins = Math.floor(sessionSeconds * COINS_PER_SECOND);
  const happinessGain = sessionSeconds * HAPPINESS_GAIN_PER_SECOND;
  const sleepLoss = sessionSeconds * SLEEP_LOSS_PER_SECOND;
  const hungerLoss = Math.floor(sessionSeconds / HUNGER_TICK_SECONDS) * HUNGER_DRAIN_PER_TICK;

  return `Focus time: ${formatDuration(sessionSeconds)}\n\nRewards:\n+ ${earnedCoins} coins\n+ ${happinessGain.toFixed(1)} happiness\n\nStats used:\n- ${sleepLoss.toFixed(1)} sleep\n- ${hungerLoss} energy`;
};

// Read persisted pet data from local storage.
const loadPetStorage = async () => {
  try {
    const raw = await AsyncStorage.getItem(PET_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

// Merge and persist current screen state into storage.
const savePetStorage = async (data) => {
  try {
    const raw = await AsyncStorage.getItem(PET_STORAGE_KEY);
    const base = raw ? JSON.parse(raw) : {};
    await AsyncStorage.setItem(
      PET_STORAGE_KEY,
      JSON.stringify({
        ...base,
        ...data,
      })
    );
  } catch {
    // Ignore write failures to keep the app running.
  }
};

export default function HomeScreen({ navigation }) {
  // ===== Screen state =====
  const [fontsLoaded] = useFonts({ Jua_400Regular });
  const [minutes, setMinutes] = useState(1);
  const [deepFocus, setDeepFocus] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [wasFinished, setWasFinished] = useState(false);
  const [petStats, setPetStats] = useState(INITIAL_PET_STATS);
  const { height: screenHeight } = useWindowDimensions();
  const [focusSeconds, setFocusSeconds] = useState(0);
  const [coinBalance, setCoinBalance] = useState(0);
  const [sessionFocusSeconds, setSessionFocusSeconds] = useState(0);
  const [showSummary, setShowSummary] = useState(false);
  const [summaryData, setSummaryData] = useState({ coins: 0, happiness: 0, duration: '00:00' });
  const isHomeFocused = useIsFocused();
  const hasHandledStarvingRef = useRef(false);
  const hasHydratedStorageRef = useRef(false);
  const coinFractionRef = useRef(0);
  const isRunningRef = useRef(false);
  const appStateRef = useRef(AppState.currentState);
  // ===== Lifecycle and side effects =====
  // Load persisted pet data once on mount.
  useEffect(() => {
    let isMounted = true;

    const hydrate = async () => {
      const saved = await loadPetStorage();
      if (!isMounted || !saved) {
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

      hasHydratedStorageRef.current = true;
    };

    hydrate();

    return () => {
      isMounted = false;
    };
  }, []);

  // Refresh stats/coin when returning from other screens.
  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      const refreshFromStorage = async () => {
        const saved = await loadPetStorage();
        if (!isActive || !saved) return;

        const nextCoin = Number(saved.coinBalance);
        if (Number.isFinite(nextCoin)) {
          setCoinBalance(Math.max(0, Math.floor(nextCoin)));
        }

        if (saved.petStats) {
          setPetStats(normalizePetStats(saved.petStats));
        }
      };
      refreshFromStorage();
      return () => {
        isActive = false;
      };
    }, [])
  );

  // Persist home-related values while this screen is focused.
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

  // Focus timer tick: countdown, rewards, and stat updates.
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

  // Mirror `isRunning` in ref for AppState callbacks.
  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  // Leaving app during focus: stop session and apply happiness penalty.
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
      setPetStats((prev) => ({
        ...prev,
        happiness: clampPercent(prev.happiness - HAPPINESS_PENALTY_WHEN_LEAVING_APP),
      }));
    });

    return () => {
      subscription.remove();
    };
  }, []);

  // Session finish behavior (vibration + summary modal).
  useEffect(() => {
    if (!isRunning || remainingSeconds > 0) return;

    setIsRunning(false);
    if (wasFinished) {
      setWasFinished(false);
      Vibration.vibrate([0, 350, 180, 350]);

      const earnedCoins = Math.floor(sessionFocusSeconds * COINS_PER_SECOND);
      const happinessGain = sessionFocusSeconds * HAPPINESS_GAIN_PER_SECOND;

      setSummaryData({
        coins: earnedCoins,
        happiness: happinessGain,
        duration: formatDuration(sessionFocusSeconds),
      });
      setShowSummary(true);
      setSessionFocusSeconds(0);
    }
  }, [isRunning, remainingSeconds, sessionFocusSeconds, wasFinished]);

  // Separate hunger drain tick while focusing.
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

  // Recover sleep gradually while not focusing.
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

  // One-time warning when hunger hits zero.
  useEffect(() => {
    if (petStats.hunger > 0) {
      hasHandledStarvingRef.current = false;
      return;
    }

    if (hasHandledStarvingRef.current) return;
    hasHandledStarvingRef.current = true;

    Alert.alert('', 'Your pet is starving! Feed it before focusing again.');
  }, [petStats.hunger]);

  // ===== Derived view values =====
  const mm = isRunning
    ? formatTwoDigits(Math.floor(remainingSeconds / 60))
    : formatTwoDigits(Math.round(minutes));
  const ss = isRunning ? formatTwoDigits(remainingSeconds % 60) : '00';

  const enPercent = petStats.hunger;
  const haPercent = petStats.happiness;
  const slPercent = petStats.sleep;
  const coins = coinBalance;
  const whiteDogTop = screenHeight * 0.25;
  const dogMood = getDogMood({ hunger: enPercent, happiness: haPercent, sleep: slPercent });
  const dogMoodImage =
    dogMood === 'veryHappy' || dogMood === 'happy'
      ? WhiteDogHappy
      : dogMood === 'hungry' || dogMood === 'starving'
        ? WhiteDogHungry
        : dogMood === 'sad' || dogMood === 'sleepy' || dogMood === 'stressed' || dogMood === 'exhausted'
          ? WhiteDogSad
          : WhiteDogNormal;
  const renderEnergyBar = (label, percent) => {
    let iconSource;
    if (label === 'Ha') iconSource = Happy;
    else if (label === 'En') iconSource = Pizza;
    else if (label === 'SL') iconSource = Sleep;

    return (
      <>
        {iconSource ? (
          <Image source={iconSource} style={styles.statIcon} />
        ) : (
          <Text style={styles.energyIcon}>{label}</Text>
        )}
        <View style={styles.energyTrack}>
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

  // ===== User actions =====
  const onFocusPress = () => {
    if (isRunning) {
      setWasFinished(false);
      setIsRunning(false);
      setSessionFocusSeconds(0);
      return;
    }

    const m = Math.max(1, Math.round(minutes));
    setRemainingSeconds(m * 60);
    setWasFinished(false);
    setSessionFocusSeconds(0);
    setIsRunning(true);
  };

  // ===== Loading guard =====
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
      </View>
      <View style={[styles.whiteDogContainer, { top: whiteDogTop }]}>
        <Image source={dogMoodImage} style={styles.whiteDog} />
      </View>


      <View style={styles.main}>
        <View style={styles.headerRow}>
          <View style={styles.energyPanel}>
            <View style={styles.energyRow}>
              {renderEnergyBar('En', enPercent)}
            </View>


            <View style={styles.energyDoubleRow}>
              <View style={styles.energyCell}>
                {renderEnergyBar('Ha', haPercent)}
              </View>


              <View style={styles.energyCell}>
                {renderEnergyBar('SL', slPercent)}
              </View>
            </View>
          </View>
        </View>

        <View style={styles.shopArea}>
          <View style={styles.coinBadge}>
            <Text style={styles.coinText}>{coins}</Text>
            <Image source={Gold} style={styles.coinIcon} />
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.shopNavButton,
              isRunning && styles.navButtonDisabled,
              pressed && !isRunning && styles.navButtonPressed,
            ]}
            disabled={isRunning}
            onPress={() => navigation.navigate('Shop')}
          >
            <Image source={Shop} style={styles.shopIcon} />
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.catalogNavButton,
              isRunning && styles.navButtonDisabled,
              pressed && !isRunning && styles.navButtonPressed,
            ]}
            disabled={isRunning}
            onPress={() => navigation.navigate('Catalog', { from: 'Home' })}
          >
            <Image source={Catalog} style={styles.catalogIcon} />
          </Pressable>
        </View>


        <View style={styles.timerRow}>
          <View style={styles.timerBox}>
            <Text style={styles.timerText}>{mm}</Text>
          </View>
          <View style={styles.timerBox}>
            <Text style={styles.timerText}>{ss}</Text>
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
          <Text style={styles.toggleLabel}>Deep Focus</Text>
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
        <Pressable style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]} onPress={onFocusPress}>
          <Text style={styles.buttonText}>{isRunning ? 'Stop' : 'Focus'}</Text>
        </Pressable>
      </View>

      <Modal transparent visible={showSummary} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Focus Complete!</Text>
            <View style={styles.modalDogBox}>
              <Image source={WhiteDogHappy} style={styles.modalDog} />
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
    alignItems: 'center',
    zIndex: 2,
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
  button: {
    width: '100%',
    maxWidth: 150,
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
  buttonText: {
    fontFamily: 'Jua_400Regular',
    color: 'black',
    fontSize: 38,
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