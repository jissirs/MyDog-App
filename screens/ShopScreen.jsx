// หน้าที่ไฟล์: หน้าซื้อไอเท็มด้วยเหรียญที่สะสมได้จากการโฟกัส
import React, { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFonts, Jua_400Regular } from '@expo-google-fonts/jua';
import { useFocusEffect } from '@react-navigation/native';
import Gold from '../assets/Gold.png';
import { ITEM_CATALOG, ITEM_COUNT, normalizeOwnedItems, toSafeInt } from '../utils/items';
import { readState, writeState } from '../utils/storage';

export default function ShopScreen({ navigation }) {
  const [fontsLoaded] = useFonts({ Jua_400Regular });
  const [coinBalance, setCoinBalance] = useState(0);
  const [ownedItems, setOwnedItems] = useState(Array(ITEM_COUNT).fill(0));

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      (async () => {
        const saved = await readState();
        if (!isActive) return;
        setCoinBalance(toSafeInt(saved?.coinBalance));
        setOwnedItems(normalizeOwnedItems(saved?.ownedItems));
      })();
      return () => {
        isActive = false;
      };
    }, [])
  );

  const onBuyPress = async (index) => {
    const item = ITEM_CATALOG[index];
    if (!item) return;

    const base = await readState();
    const currentCoins = toSafeInt(base?.coinBalance);
    if (currentCoins < item.price) return;

    const nextOwned = normalizeOwnedItems(base?.ownedItems);
    nextOwned[index] += 1;
    const nextCoins = currentCoins - item.price;

    await writeState({ coinBalance: nextCoins, ownedItems: nextOwned });
    setCoinBalance(nextCoins);
    setOwnedItems(nextOwned);
  };

  if (!fontsLoaded) return null;

  return (
    <View style={styles.container}>
      <View style={styles.square} />
      <View style={styles.headerRow}>
        <Text style={styles.title}>SHOP</Text>
        <View style={styles.coinBadge}>
          <Text style={styles.coinText}>{coinBalance}</Text>
          <Image source={Gold} style={styles.coinIcon} />
        </View>
      </View>

      <ScrollView style={styles.listWrap} contentContainerStyle={styles.list}>
        {ITEM_CATALOG.map((item, index) => (
          <View key={item.name} style={styles.card}>
            <View style={styles.itemSquare}>
              <Image source={item.image} style={styles.itemImage} />
            </View>
            <View style={styles.itemInfo}>
              <Text style={styles.itemName}>{item.name}</Text>
              <Text style={styles.itemOwned}>Owned: {ownedItems[index] ?? 0}</Text>
            </View>
            <Pressable
              style={({ pressed }) => [
                styles.buyButton,
                coinBalance < item.price && styles.buyButtonDisabled,
                pressed && styles.buyButtonPressed,
              ]}
              disabled={coinBalance < item.price}
              onPress={() => onBuyPress(index)}
            >
              <Text style={styles.buyText}>{item.price}</Text>
              <Image source={Gold} style={styles.buyIcon} />
            </Pressable>
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>Back Home</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF2D7', overflow: 'hidden', alignItems: 'center' },
  square: { position: 'absolute', top: 0, left: 0, right: 0, height: '74%', backgroundColor: '#5677fc' },
  headerRow: {
    position: 'absolute',
    top: 54,
    left: 28,
    right: 28,
    zIndex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: { fontFamily: 'Jua_400Regular', fontSize: 34, color: '#1a237e' },
  coinBadge: {
    position: 'absolute',
    right: 0,
    minWidth: 82,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#D9D9D9',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  coinText: { fontFamily: 'Jua_400Regular', color: '#000000', fontSize: 24, lineHeight: 26, marginLeft: 10 },
  coinIcon: { width: 30, height: 30, resizeMode: 'contain' },
  listWrap: { position: 'absolute', top: 130, width: '100%', maxWidth: 350, maxHeight: '56%' },
  list: { gap: 10, paddingHorizontal: 10, paddingBottom: 10 },
  card: {
    width: '100%',
    minHeight: 78,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  itemSquare: { width: 56, height: 56, backgroundColor: '#F6F6F6', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  itemImage: { width: '74%', height: '74%', resizeMode: 'contain' },
  itemInfo: { flex: 1 },
  itemName: { fontFamily: 'Jua_400Regular', fontSize: 22, color: '#000000' },
  itemOwned: { fontFamily: 'Jua_400Regular', fontSize: 14, color: '#6b6b6b' },
  buyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFDCA6',
    borderRadius: 9999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 4,
  },
  buyButtonDisabled: { opacity: 0.4 },
  buyButtonPressed: { opacity: 0.85 },
  buyText: { fontFamily: 'Jua_400Regular', fontSize: 18, color: '#000000' },
  buyIcon: { width: 20, height: 20, resizeMode: 'contain' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 66, alignItems: 'center' },
  backButton: { backgroundColor: '#DFFFD6', borderRadius: 9999, paddingHorizontal: 24, paddingVertical: 12 },
  backText: { fontFamily: 'Jua_400Regular', fontSize: 22, color: '#000000' },
});
