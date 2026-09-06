// หน้าที่ไฟล์: หน้าเข้าแอป พาไปหน้า Onboarding หรือ Home ตามสถานะที่เคยบันทึกไว้
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFonts, Jua_400Regular } from '@expo-google-fonts/jua';
import { readState } from '../utils/storage';
import DogHappy from '../assets/DogHappy.png';

export default function WelcomeScreen({ navigation }) {
  const [fontsLoaded] = useFonts({ Jua_400Regular });
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      await readState();
      if (active) setChecking(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const onStart = async () => {
    const state = await readState();
    navigation.replace(state.onboardingDone ? 'Home' : 'Onboarding');
  };

  if (!fontsLoaded || checking) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color="#5D0000" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Image source={DogHappy} style={styles.logo} />
      <Text style={styles.title}>MyDog</Text>
      <Text style={styles.subtitle}>Focus with your pet</Text>
      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
        onPress={onStart}
      >
        <Text style={styles.buttonText}>Start</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF2D7' },
  container: {
    flex: 1,
    backgroundColor: '#FFF2D7',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  logo: { width: 180, height: 180, resizeMode: 'contain', marginBottom: 24 },
  title: { fontFamily: 'Jua_400Regular', fontSize: 40, color: '#5D0000' },
  subtitle: { fontFamily: 'Jua_400Regular', fontSize: 18, color: '#6b6b6b', marginBottom: 40 },
  button: { backgroundColor: '#DFFFD6', borderRadius: 9999, paddingHorizontal: 48, paddingVertical: 14 },
  buttonPressed: { opacity: 0.85 },
  buttonText: { fontFamily: 'Jua_400Regular', fontSize: 26, color: '#0F5D00' },
});
