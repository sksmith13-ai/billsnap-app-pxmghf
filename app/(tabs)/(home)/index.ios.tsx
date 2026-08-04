import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  Animated,
  StyleSheet,
  ImageSourcePropType,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, ArrowRight, ShieldCheck } from 'lucide-react-native';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useAuth } from '@/contexts/AuthContext';

function resolveImageSource(source: string | number | ImageSourcePropType | undefined): ImageSourcePropType {
  if (!source) return { uri: '' };
  if (typeof source === 'string') return { uri: source };
  return source as ImageSourcePropType;
}

const LOGO_URI = 'https://i.imgur.com/S48kZDo.png';

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(24)).current;
  const ctaScale = useRef(new Animated.Value(0.92)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }),
    ]).start(() => {
      Animated.spring(ctaScale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 8,
        bounciness: 6,
      }).start();
    });
  }, []);

  const handleScanPress = () => {
    console.log('[Home] Scan a bill button pressed');
    router.push('/camera');
  };

  const handleHistoryPress = () => {
    console.log('[Home] View history link pressed');
    router.push('/(tabs)/history');
  };

  const pills = [
    { icon: '📸', label: 'Snap' },
    { icon: '🤖', label: 'AI Analysis' },
    { icon: '💰', label: 'Save Money' },
  ];

  const bottomPaddingValue = insets.bottom + 90;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Backdrop logo */}
      <Image
        source={{ uri: LOGO_URI }}
        style={styles.backdropLogo}
        resizeMode="contain"
        pointerEvents="none"
      />

      {/* TOP section — logo row */}
      <Animated.View style={[styles.topSection, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
        <View style={styles.logoRow}>
          <Image source={resolveImageSource(LOGO_URI)} style={styles.logoImage} resizeMode="contain" />
          <Text style={styles.wordmark}>BillSnap</Text>
        </View>
      </Animated.View>

      {/* MIDDLE section — hero text, grows to fill remaining space */}
      <Animated.View style={[styles.middleSection, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
        <Text style={styles.headline}>Take a picture{'\n'}of your bill.</Text>
        <Text style={styles.subtitle}>
          We'll analyze your bills, tell you where your money is really going, and let you know where there's potential to save.
        </Text>
        {/* Privacy row */}
        <View style={styles.privacyRow}>
          <ShieldCheck size={13} color={COLORS.textTertiary} strokeWidth={2} />
          <Text style={styles.privacyText}>
            We scan your bill to find savings — then delete the photo. We never sell your data.
          </Text>
        </View>
      </Animated.View>

      {/* BOTTOM section — pills + CTA + footer, pinned to bottom */}
      <View style={[styles.bottomSection, { paddingBottom: bottomPaddingValue }]}>
        {/* Feature pills */}
        <Animated.View style={[styles.pillsRow, { opacity: fadeAnim }]}>
          {pills.map((pill, i) => (
            <View key={i} style={styles.pill}>
              <Text style={styles.pillIcon}>{pill.icon}</Text>
              <Text style={styles.pillLabel}>{pill.label}</Text>
            </View>
          ))}
        </Animated.View>

        {/* CTA button */}
        <Animated.View style={[{ transform: [{ scale: ctaScale }] }, styles.ctaWrap]}>
          <AnimatedPressable onPress={handleScanPress} style={styles.ctaButton}>
            <Camera size={22} color="#FFFFFF" strokeWidth={2} />
            <Text style={styles.ctaText}>Scan a bill</Text>
          </AnimatedPressable>
        </Animated.View>

        <Animated.View style={{ opacity: fadeAnim, alignItems: 'center' }}>
          <Text style={styles.noAccountText}>No account needed to scan your first bill</Text>
        </Animated.View>

        {user && (
          <Animated.View style={{ opacity: fadeAnim, alignItems: 'center' }}>
            <AnimatedPressable onPress={handleHistoryPress} style={styles.historyLink}>
              <Text style={styles.historyLinkText}>View your history</Text>
              <ArrowRight size={14} color={COLORS.accent} strokeWidth={2.5} />
            </AnimatedPressable>
          </Animated.View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'space-between',
  },
  backdropLogo: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
    opacity: 0.06,
    transform: [{ scale: 1.1 }],
  },
  topSection: {
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoImage: {
    width: 48,
    height: 48,
  },
  wordmark: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.accent,
    fontFamily: 'DMSans-Bold',
    letterSpacing: -0.3,
  },
  middleSection: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 12,
  },
  headline: {
    fontSize: 34,
    fontWeight: '700',
    color: COLORS.primary,
    fontFamily: 'DMSans-Bold',
    letterSpacing: -0.8,
    lineHeight: 42,
  },
  subtitle: {
    fontSize: 17,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans-Regular',
    lineHeight: 26,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 4,
  },
  privacyText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textTertiary,
    fontFamily: 'DMSans-Regular',
    lineHeight: 17,
  },
  bottomSection: {
    paddingHorizontal: 24,
    gap: 12,
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pillIcon: { fontSize: 14 },
  pillLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    fontFamily: 'DMSans-Medium',
  },
  ctaWrap: {
    alignSelf: 'stretch',
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.primary,
    paddingVertical: 18,
    borderRadius: 16,
    boxShadow: '0 4px 20px rgba(27, 43, 75, 0.25)',
  },
  ctaText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'DMSans-Bold',
    letterSpacing: -0.2,
  },
  noAccountText: {
    fontSize: 13,
    color: COLORS.textTertiary,
    fontFamily: 'DMSans-Regular',
    textAlign: 'center',
  },
  historyLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  historyLinkText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.accent,
    fontFamily: 'DMSans-Medium',
  },
});
