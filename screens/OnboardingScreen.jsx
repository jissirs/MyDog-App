// หน้าที่ไฟล์: หน้าแนะนำการใช้งานทีละขั้น ก่อนเข้าสู่หน้า Home ครั้งแรก
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFonts, Jua_400Regular } from '@expo-google-fonts/jua';
import { writeState } from '../utils/storage';
import WhiteDogHappy from '../assets/WhiteDog2.gif';

const STEPS = [
  { title: 'Meet your dog', body: 'Take care of your dog while you focus on your tasks.' },
  { title: 'Stay focused', body: 'Start a focus session to earn coins and make your dog happy.' },
  { title: 'Feed & play', body: 'Buy items in the Shop and feed your dog from the Catalog.' },
];

export default function OnboardingScreen({ navigation }) {
  const [fontsLoaded] = useFonts({ Jua_400Regular });
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);

  const isLastStep = step === STEPS.length - 1;

  const onNext = async () => {
    if (busy) return;

    if (!isLastStep) {
      setStep((prev) => prev + 1);
      return;
    }

    setBusy(true);
    try {
      await writeState({ onboardingDone: true });
      navigation.replace('Home');
    } finally {
      setBusy(false);
    }
  };

  if (!fontsLoaded) return null;

  const current = STEPS[step];

  return (
    <View style={styles.container}>
      <Image source={WhiteDogHappy} style={styles.dog} />
      <Text style={styles.title}>{current.title}</Text>
      <Text style={styles.body}>{current.body}</Text>

      <View style={styles.dots}>
        {STEPS.map((_, index) => (
          <View key={index} style={[styles.dot, index === step && styles.dotActive]} />
        ))}
      </View>

      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
        onPress={onNext}
        disabled={busy}
      >
        <Text style={styles.buttonText}>{isLastStep ? 'Get Started' : 'Next'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF2D7',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  dog: { width: 160, height: 160, resizeMode: 'contain', marginBottom: 24 },
  title: { fontFamily: 'Jua_400Regular', fontSize: 28, color: '#5D0000', marginBottom: 12, textAlign: 'center' },
  body: { fontFamily: 'Jua_400Regular', fontSize: 16, color: '#6b6b6b', textAlign: 'center', marginBottom: 30 },
  dots: { flexDirection: 'row', gap: 8, marginBottom: 30 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#E0D2AC' },
  dotActive: { backgroundColor: '#5D0000' },
  button: { backgroundColor: '#DFFFD6', borderRadius: 9999, paddingHorizontal: 40, paddingVertical: 14 },
  buttonPressed: { opacity: 0.85 },
  buttonText: { fontFamily: 'Jua_400Regular', fontSize: 22, color: '#0F5D00' },
});
