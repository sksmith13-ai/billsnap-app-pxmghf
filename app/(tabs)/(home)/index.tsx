import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  Animated,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, ArrowRight, ShieldCheck } from 'lucide-react-native';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useAuth } from '@/contexts/AuthContext';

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

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Background gradient tint */}
      <View style={styles.bgGradient} pointerEvents="none" />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Logo / Wordmark */}
        <Animated.View
          style={[
            styles.logoRow,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
          ]}
        >
          <View style={styles.logoIconWrap}>
            <Camera size={20} color={COLORS.accent} strokeWidth={2.5} />
          </View>
          <Text style={styles.wordmark}>BillSnap</Text>
        </Animated.View>

        {/* Hero */}
        <Animated.View
          style={[
            styles.hero,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
          ]}
        >
          <Text style={styles.headline}>Take a picture{'\n'}of your bill.</Text>
          <Text style={styles.subtitle}>
            We'll tell you where you're wasting money.
          </Text>
        </Animated.View>

        {/* CTA */}
        <Animated.View style={{ transform: [{ scale: ctaScale }] }}>
          <AnimatedPressable onPress={handleScanPress} style={styles.ctaButton}>
            <Camera size={22} color="#FFFFFF" strokeWidth={2} />
            <Text style={styles.ctaText}>Scan a bill</Text>
          </AnimatedPressable>
        </Animated.View>

        <Animated.View style={{ opacity: fadeAnim, alignItems: 'center' }}>
          <Text style={styles.noAccountText}>
            No account needed to scan your first bill
          </Text>
          <View style={styles.privacyRow}>
            <ShieldCheck size={13} color={COLORS.textTertiary} strokeWidth={2} />
            <Text style={styles.privacyText}>
              We scan your bill to find savings — then delete the photo. We never sell your data.
            </Text>
          </View>
        </Animated.View>

        {/* Feature pills */}
        <Animated.View
          style={[
            styles.pillsRow,
            { opacity: fadeAnim },
          ]}
        >
          {pills.map((pill, i) => (
            <View key={i} style={styles.pill}>
              <Text style={styles.pillIcon}>{pill.icon}</Text>
              <Text style={styles.pillLabel}>{pill.label}</Text>
            </View>
          ))}
        </Animated.View>

        {/* History link if signed in */}
        {user && (
          <Animated.View style={{ opacity: fadeAnim, alignItems: 'center' }}>
            <AnimatedPressable onPress={handleHistoryPress} style={styles.historyLink}>
              <Text style={styles.historyLinkText}>View your history</Text>
              <ArrowRight size={14} color={COLORS.accent} strokeWidth={2.5} />
            </AnimatedPressable>
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  bgGradient: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.background,
    // Subtle teal tint at bottom via overlay
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 32,
    alignItems: 'center',
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 56,
    alignSelf: 'flex-start',
  },
  logoIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.accent,
    fontFamily: 'DMSans-Bold',
    letterSpacing: -0.3,
  },
  hero: {
    alignSelf: 'stretch',
    marginBottom: 40,
  },
  headline: {
    fontSize: 38,
    fontWeight: '700',
    color: COLORS.primary,
    fontFamily: 'DMSans-Bold',
    letterSpacing: -0.8,
    lineHeight: 46,
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 17,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans-Regular',
    lineHeight: 26,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.primary,
    paddingVertical: 18,
    paddingHorizontal: 40,
    borderRadius: 16,
    marginBottom: 12,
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
    marginBottom: 8,
    textAlign: 'center',
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 300,
    marginBottom: 48,
  },
  privacyText: {
    fontSize: 12,
    color: COLORS.textTertiary,
    fontFamily: 'DMSans-Regular',
    textAlign: 'center',
    flex: 1,
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 32,
    alignSelf: 'stretch',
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
    boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
  },
  pillIcon: {
    fontSize: 14,
  },
  pillLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    fontFamily: 'DMSans-Medium',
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
