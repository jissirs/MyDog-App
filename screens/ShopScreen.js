import React, { useCallback, useMemo, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFonts, Jua_400Regular } from '@expo-google-fonts/jua';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Gold from '../assets/Gold.png';
import Water from '../assets/water.png';
import Snack1 from '../assets/snack1.png';
import Bread from '../assets/Bread.png';
import Pizza from '../assets/pizza.png';
import Chicken from '../assets/Chicken.png';
import Buffet from '../assets/Buffet.png';
import Milk from '../assets/Milk.png';
import Bone from '../assets/Bone.png';
import Steak from '../assets/Steak.png';

const PET_STORAGE_KEY = 'pet_storage_v1';
// Item prices map directly to grid slots (index-based).
const SHOP_PRICES = [5, 5, 5, 10, 15, 20, 20, 20, 30];
const SHOP_ITEMS = [Water, Snack1, Bread, Milk, Bone, Steak, Buffet, Chicken, Pizza];
const ITEM_COUNT = SHOP_PRICES.length;

// Normalize numeric inputs from storage/UI.
const toSafeInt = (value, fallback = 0) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(0, Math.floor(numeric));
};

const normalizeOwnedItems = (owned) =>
  SHOP_PRICES.map((_, idx) => {
    const count = Number(owned?.[idx] ?? 0);
    return Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  });

export default function ShopScreen({ navigation }) {
  // ===== Screen state =====
  const [fontsLoaded] = useFonts({ Jua_400Regular });
  const [coinBalance, setCoinBalance] = useState(0);
  const [ownedItems, setOwnedItems] = useState(Array(ITEM_COUNT).fill(0));
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedAmount, setSelectedAmount] = useState(1);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const selectedPrice = useMemo(() => SHOP_PRICES[selectedIndex], [selectedIndex]);

  // Load latest coin/inventory whenever this screen gains focus.
  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const loadShopState = async () => {
        try {
          const raw = await AsyncStorage.getItem(PET_STORAGE_KEY);
          if (!raw || !isActive) return;
          const saved = JSON.parse(raw);
          setCoinBalance(toSafeInt(saved?.coinBalance));
          setOwnedItems(normalizeOwnedItems(saved?.ownedItems));
        } catch {
          if (isActive) {
            setCoinBalance(0);
            setOwnedItems(Array(ITEM_COUNT).fill(0));
          }
        }
      };

      loadShopState();
      return () => {
        isActive = false;
      };
    }, [])
  );

  // Persist purchase result while preserving unrelated fields.
  const saveShopState = async (nextCoinBalance, nextOwnedItems) => {
    try {
      const raw = await AsyncStorage.getItem(PET_STORAGE_KEY);
      const base = raw ? JSON.parse(raw) : {};
      await AsyncStorage.setItem(
        PET_STORAGE_KEY,
        JSON.stringify({
          ...base,
          coinBalance: toSafeInt(nextCoinBalance),
          ownedItems: nextOwnedItems,
        })
      );
    } catch {
      // Keep UI responsive even if persisting fails.
    }
  };

  // Buy selected item amount if enough coins are available.
  const onBuyItem = async (index, price, amount) => {
    if (isPurchasing) return;
    setIsPurchasing(true);
    const safeAmount = Math.max(1, Math.floor(amount));
    const totalCost = price * safeAmount;
    try {
      const raw = await AsyncStorage.getItem(PET_STORAGE_KEY);
      const base = raw ? JSON.parse(raw) : {};
      const normalizedCoin = toSafeInt(base?.coinBalance);
      if (normalizedCoin < totalCost) {
        Alert.alert('', `Need ${totalCost} coins (you have ${normalizedCoin}).`);
        setCoinBalance(normalizedCoin);
        return;
      }

      const nextOwnedItems = normalizeOwnedItems(base?.ownedItems);
      nextOwnedItems[index] += safeAmount;

      const nextCoinBalance = normalizedCoin - totalCost;
      setCoinBalance(nextCoinBalance);
      setOwnedItems(nextOwnedItems);
      await saveShopState(nextCoinBalance, nextOwnedItems);
    } catch {
      Alert.alert('', 'Purchase failed. Please try again.');
    } finally {
      setIsPurchasing(false);
    }
  };

  // Avoid rendering content until custom font is loaded.
  if (!fontsLoaded) return null;

  return (
    <View style={styles.container}>
      <View style={styles.square} pointerEvents="none" />
      <View style={styles.headerRow}>
        <Text style={styles.title}>SHOP</Text>
        <View style={[styles.coinBadge, styles.coinBadgeHeader]}>
          <Text style={styles.coinText}>{coinBalance}</Text>
          <Image source={Gold} style={styles.coinIcon} />
        </View>
      </View>


      <View style={styles.gridWrap}>
        {SHOP_PRICES.map((price, index) => (
          <View key={`shop-item-${index}`} style={styles.itemCell}>
            <Pressable
              style={({ pressed }) => [
                styles.itemSquare,
                index === selectedIndex && styles.itemSquareSelected,
                pressed && styles.itemSquarePressed,
              ]}
              onPress={() => setSelectedIndex(index)}
            >
              {SHOP_ITEMS[index] ? <Image source={SHOP_ITEMS[index]} style={styles.itemImage} /> : null}
              {ownedItems[index] > 0 ? <Text style={styles.itemOwned}>{ownedItems[index]}</Text> : null}
            </Pressable>
            <Text style={styles.itemPrice}>{price}</Text>
          </View>
        ))}
      </View>

      <View style={styles.footer}>
        <View style={styles.buyControlRow}>
          <Pressable
            style={styles.adjustButton}
            onPress={() => setSelectedAmount((prev) => Math.max(1, prev - 1))}
          >
            <Text style={styles.adjustButtonText}>-</Text>
          </Pressable>
          <Text style={styles.amountText}>x{selectedAmount}</Text>
          <Pressable style={styles.adjustButton} onPress={() => setSelectedAmount((prev) => prev + 1)}>
            <Text style={styles.adjustButtonText}>+</Text>
          </Pressable>
          <Pressable
            style={styles.buyButton}
            disabled={isPurchasing}
            onPress={() => onBuyItem(selectedIndex, selectedPrice, selectedAmount)}
          >
            <Text style={styles.buyButtonText}>
              {isPurchasing ? 'Buying...' : `Buy ${selectedPrice * selectedAmount}`}
            </Text>
          </Pressable>
        </View>

        <Pressable
          style={styles.catalogButton}
          disabled={isPurchasing}
          onPress={() => navigation.navigate('Catalog', { from: 'Shop' })}
        >
          <Text style={styles.catalogButtonText}>Catalog</Text>
        </Pressable>

        <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>Back Home</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#FFF2D7',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'Jua_400Regular',
    fontSize: 44,
    color: '#5D0000',
  },
  subtitle: {
    fontFamily: 'Jua_400Regular',
    fontSize: 22,
    color: '#000000',
    marginBottom: 30,
  },
  backButton: {
    zIndex: 1,
    backgroundColor: '#DFFFD6',
    borderRadius: 9999,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  backText: {
    fontFamily: 'Jua_400Regular',
    fontSize: 22,
    color: '#000000',
  },

  square: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    width: '100%',
    height: '74%',
    backgroundColor: '#FF8787',
    zIndex: 0,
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
  coinBadgeHeader: {
    position: 'absolute',
    right: 0,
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
  gridWrap: {
    position: 'absolute',
    top: 130,
    width: '100%',
    maxWidth: 340,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 16,
    zIndex: 1,
  },
  itemCell: {
    width: '30%',
    alignItems: 'center',
  },
  itemSquare: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#FFFFFF',
    marginBottom: 4,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  itemSquarePressed: {
    opacity: 0.85,
  },
  itemSquareSelected: {
    borderWidth: 3,
    borderColor: '#5D0000',
  },
  itemOwned: {
    position: 'absolute',
    top: 4,
    right: 6,
    fontFamily: 'Jua_400Regular',
    color: '#5D0000',
    fontSize: 24,
  },
  itemImage: {
    width: '68%',
    height: '68%',
    resizeMode: 'contain',
  },
  itemPrice: {
    fontFamily: 'Jua_400Regular',
    color: '#000000',
    fontSize: 34,
    lineHeight: 38,
  },
  catalogButton: {
    zIndex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 9999,
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  catalogButtonText: {
    fontFamily: 'Jua_400Regular',
    fontSize: 22,
    color: '#5D0000',
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 26,
    alignItems: 'center',
    gap: 12,
    zIndex: 1,
  },
  buyControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  adjustButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  adjustButtonText: {
    fontFamily: 'Jua_400Regular',
    fontSize: 24,
    color: '#5D0000',
    lineHeight: 28,
  },
  amountText: {
    fontFamily: 'Jua_400Regular',
    fontSize: 24,
    color: '#000000',
    minWidth: 48,
    textAlign: 'center',
  },
  buyButton: {
    backgroundColor: '#5D0000',
    borderRadius: 9999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  buyButtonText: {
    fontFamily: 'Jua_400Regular',
    fontSize: 20,
    color: '#FFFFFF',
  },
});
