import React, { useCallback, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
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
// Catalog slots and prices share the same index as shop items.
const ITEM_SLOT_COUNT = 9;
const ITEM_PRICES = [5, 5, 5, 10, 15, 20, 20, 20, 30];
const ENERGY_GAIN_PER_COIN = 2;
const INITIAL_PET_STATS = { hunger: 100, happiness: 10, sleep: 100 };
const CATALOG_ITEMS = [
  { name: 'Water', image: Water },
  { name: 'Snack 1', image: Snack1 },
  { name: 'Bread', image: Bread },
  { name: 'Milk', image: Milk },
  { name: 'Bone', image: Bone },
  { name: 'Steak', image: Steak },
  { name: 'Buffet', image: Buffet },
  { name: 'Chicken', image: Chicken },
  { name: 'Pizza', image: Pizza },
];

// Normalize numeric values loaded from storage.
const toSafeInt = (value, fallback = 0) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(0, Math.floor(numeric));
};

const clampPercent = (value) => Math.max(0, Math.min(100, value));

const normalizeOwnedItems = (owned) =>
  Array.from({ length: ITEM_SLOT_COUNT }, (_, idx) => {
    const count = Number(owned?.[idx] ?? 0);
    return Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  });

export default function CatalogScreen({ navigation, route }) {
  // ===== Screen state =====
  const catalogFrom = route.params?.from === 'Home' ? 'Home' : 'Shop';
  const backLabel = catalogFrom === 'Home' ? 'Back Home' : 'Back Shop';
  const [fontsLoaded] = useFonts({ Jua_400Regular });
  const [coinBalance, setCoinBalance] = useState(0);
  const [ownedItems, setOwnedItems] = useState(Array(ITEM_SLOT_COUNT).fill(0));
  const [selectedFeedIndex, setSelectedFeedIndex] = useState(null);

  // Load latest coin/inventory whenever catalog is focused.
  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const loadCatalogState = async () => {
        try {
          const raw = await AsyncStorage.getItem(PET_STORAGE_KEY);
          if (!raw || !isActive) return;
          const saved = JSON.parse(raw);
          setCoinBalance(toSafeInt(saved?.coinBalance));
          setOwnedItems(normalizeOwnedItems(saved?.ownedItems));
        } catch {
          if (isActive) {
            setCoinBalance(0);
            setOwnedItems(Array(ITEM_SLOT_COUNT).fill(0));
          }
        }
      };

      loadCatalogState();
      return () => {
        isActive = false;
      };
    }, [])
  );

  // Build purchased-item list for rendering inventory cards.
  const purchasedItems = ownedItems
    .map((count, index) => ({ count, index }))
    .filter((entry) => entry.count > 0);
  const selectedPrice = selectedFeedIndex === null ? 0 : ITEM_PRICES[selectedFeedIndex] ?? 0;
  const selectedEnergyGain = selectedPrice * ENERGY_GAIN_PER_COIN;

  // Consume one selected item and increase pet energy (hunger stat).
  const onFeedPress = async () => {
    if (selectedFeedIndex === null) return;
    const selectedCount = ownedItems[selectedFeedIndex] ?? 0;
    if (selectedCount <= 0) {
      setSelectedFeedIndex(null);
      return;
    }

    try {
      const raw = await AsyncStorage.getItem(PET_STORAGE_KEY);
      const base = raw ? JSON.parse(raw) : {};
      const normalizedOwned = normalizeOwnedItems(base?.ownedItems);
      if ((normalizedOwned[selectedFeedIndex] ?? 0) <= 0) {
        setOwnedItems(normalizedOwned);
        setSelectedFeedIndex(null);
        return;
      }

      normalizedOwned[selectedFeedIndex] -= 1;
      const currentPetStats = base?.petStats ?? INITIAL_PET_STATS;
      const currentHunger = Number(currentPetStats?.hunger);
      const safeHunger = Number.isFinite(currentHunger) ? clampPercent(currentHunger) : 100;
      const nextHunger = Math.min(100, safeHunger + selectedEnergyGain);

      await AsyncStorage.setItem(
        PET_STORAGE_KEY,
        JSON.stringify({
          ...base,
          ownedItems: normalizedOwned,
          petStats: {
            hunger: nextHunger,
            happiness: toSafeInt(currentPetStats?.happiness, INITIAL_PET_STATS.happiness),
            sleep: toSafeInt(currentPetStats?.sleep, INITIAL_PET_STATS.sleep),
          },
        })
      );

      setOwnedItems(normalizedOwned);
      if (normalizedOwned[selectedFeedIndex] <= 0) {
        setSelectedFeedIndex(null);
      }
    } catch {
      // Keep UI usable if storage write fails.
    }
  };

  // Avoid rendering content until custom font is loaded.
  if (!fontsLoaded) return null;

  return (
    <View style={styles.container}>
      <View style={styles.square} />
      <View style={styles.headerRow}>
        <Text style={styles.title}>CATALOG</Text>
        <View style={[styles.coinBadge, styles.coinBadgeHeader]}>
          <Text style={styles.coinText}>{coinBalance}</Text>
          <Image source={Gold} style={styles.coinIcon} />
        </View>
      </View>

      <View style={styles.inventoryWrap}>
        {purchasedItems.length === 0 ? (
          <Text style={styles.emptyText}>No items purchased yet.</Text>
        ) : (
          purchasedItems.map(({ index, count }) => (
            <Pressable
              key={`catalog-item-${index}`}
              style={[
                styles.inventoryCard,
                selectedFeedIndex === index && styles.inventoryCardSelected,
              ]}
              onPress={() => setSelectedFeedIndex(index)}
            >
              <View style={styles.itemSquare}>
                {CATALOG_ITEMS[index]?.image ? (
                  <Image source={CATALOG_ITEMS[index].image} style={styles.itemImage} />
                ) : (
                  <Text style={styles.itemFallback}>{index + 1}</Text>
                )}
              </View>
              <View style={styles.itemInfo}>
                <Text style={styles.itemName}>{CATALOG_ITEMS[index]?.name ?? `Item ${index + 1}`}</Text>
                <Text style={styles.itemOwned}>x{count}</Text>
              </View>
            </Pressable>
          ))
        )}
      </View>

      {selectedFeedIndex !== null ? (
        <View style={styles.feedWrap}>
          <Pressable style={styles.feedButton} onPress={onFeedPress}>
            <Text style={styles.feedButtonText}>Feed +{selectedEnergyGain} EN</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.footer}>
        <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>{backLabel}</Text>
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
    fontSize: 34,
    color: '#1a237e',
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
    backgroundColor: '#5677fc',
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
  inventoryWrap: {
    position: 'absolute',
    top: 130,
    width: '100%',
    maxWidth: 350,
    maxHeight: '56%',
    gap: 10,
    paddingHorizontal: 10,
  },
  inventoryCard: {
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
  inventoryCardSelected: {
    borderWidth: 2,
    borderColor: '#1a237e',
  },
  itemSquare: {
    width: 56,
    height: 56,
    backgroundColor: '#F6F6F6',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemOwned: {
    fontFamily: 'Jua_400Regular',
    color: '#5D0000',
    fontSize: 26,
    lineHeight: 28,
  },
  itemImage: {
    width: '74%',
    height: '74%',
    resizeMode: 'contain',
  },
  itemFallback: {
    fontFamily: 'Jua_400Regular',
    color: '#909090',
    fontSize: 24,
  },
  itemInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemName: {
    fontFamily: 'Jua_400Regular',
    fontSize: 24,
    color: '#000000',
  },
  emptyText: {
    textAlign: 'center',
    fontFamily: 'Jua_400Regular',
    fontSize: 26,
    color: '#FFFFFF',
    marginTop: 18,
  },
  feedWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 132,
    alignItems: 'center',
    zIndex: 1,
  },
  feedButton: {
    backgroundColor: '#DFFFD6',
    borderRadius: 9999,
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  feedButtonText: {
    fontFamily: 'Jua_400Regular',
    fontSize: 22,
    color: '#0F5D00',
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 66,
    alignItems: 'center',
    gap: 12,
    zIndex: 1,
  },
});
