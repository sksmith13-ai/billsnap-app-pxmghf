import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Animated,
  StyleSheet,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, AlertCircle } from 'lucide-react-native';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { callEdgeFunction } from '@/utils/api';

const STEPS = [
  'Reading your bill…',
  'Identifying line items…',
  'Comparing to typical rates…',
];

const STEP_DURATION = 1500;
const POLL_INTERVAL = 2000;
const TIMEOUT_MS = 60000;

export default function ProcessingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { bill_id } = useLocalSearchParams<{ bill_id: string }>();

  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [timedOut, setTimedOut] = useState(false);
  const [hasError, setHasError] = useState(false);

  const stepAnims = useRef(STEPS.map(() => new Animated.Value(0))).current;
  const pulseAnims = useRef(STEPS.map(() => new Animated.Value(1))).current;
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startTimeRef = useRef(Date.now());

  // Animate steps in sequence
  useEffect(() => {
    STEPS.forEach((_, i) => {
      Animated.timing(stepAnims[i], {
        toValue: 1,
        duration: 350,
        delay: i * STEP_DURATION,
        useNativeDriver: true,
      }).start();
    });

    const stepTimers = STEPS.map((_, i) =>
      setTimeout(() => {
        setCurrentStep(i);
        // Pulse the current step
        Animated.loop(
          Animated.sequence([
            Animated.timing(pulseAnims[i], { toValue: 1.04, duration: 600, useNativeDriver: true }),
            Animated.timing(pulseAnims[i], { toValue: 1, duration: 600, useNativeDriver: true }),
          ])
        ).start();
      }, i * STEP_DURATION)
    );

    return () => stepTimers.forEach(clearTimeout);
  }, []);

  // Poll for bill status
  useEffect(() => {
    if (!bill_id) return;

    console.log('[Processing] Starting poll for bill_id:', bill_id);

    const poll = async () => {
      try {
        const elapsed = Date.now() - startTimeRef.current;
        if (elapsed > TIMEOUT_MS) {
          console.warn('[Processing] Polling timed out after 60s');
          clearInterval(pollRef.current!);
          setTimedOut(true);
          return;
        }

        console.log('[Processing] Polling bill status:', bill_id);
        const data = await callEdgeFunction('get-bill', {
          params: { bill_id },
        });

        const status = data?.status ?? data?.bill?.status;
        console.log('[Processing] Bill status:', status);

        if (status === 'done') {
          clearInterval(pollRef.current!);
          clearTimeout(timeoutRef.current!);
          // Mark all steps complete
          setCompletedSteps([0, 1, 2]);
          setTimeout(() => {
            console.log('[Processing] Navigating to result:', bill_id);
            router.replace(`/result/${bill_id}`);
          }, 600);
        } else if (status === 'error') {
          clearInterval(pollRef.current!);
          clearTimeout(timeoutRef.current!);
          console.error('[Processing] Bill analysis returned error status');
          setHasError(true);
        }
      } catch (e) {
        console.error('[Processing] Poll error:', e);
      }
    };

    poll();
    pollRef.current = setInterval(poll, POLL_INTERVAL);

    timeoutRef.current = setTimeout(() => {
      clearInterval(pollRef.current!);
      setTimedOut(true);
    }, TIMEOUT_MS);

    return () => {
      clearInterval(pollRef.current!);
      clearTimeout(timeoutRef.current!);
    };
  }, [bill_id]);

  // Mark steps complete as time passes
  useEffect(() => {
    const timers = STEPS.map((_, i) =>
      setTimeout(() => {
        setCompletedSteps((prev) => (prev.includes(i) ? prev : [...prev, i]));
        pulseAnims[i].stopAnimation();
        pulseAnims[i].setValue(1);
      }, (i + 1) * STEP_DURATION + 200)
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  const handleTryAgain = () => {
    console.log('[Processing] Try again button pressed');
    router.replace('/camera');
  };

  if (timedOut || hasError) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.errorState}>
          <View style={styles.errorIconWrap}>
            <AlertCircle size={36} color={COLORS.danger} strokeWidth={1.5} />
          </View>
          <Text style={styles.errorTitle}>
            {timedOut ? 'Analysis is taking too long' : 'Analysis failed'}
          </Text>
          <Text style={styles.errorSubtitle}>
            {timedOut
              ? 'The analysis timed out. Please try again with a clearer photo.'
              : 'Something went wrong while analyzing your bill. Please try again.'}
          </Text>
          <AnimatedPressable onPress={handleTryAgain} style={styles.retryButton}>
            <Text style={styles.retryButtonText}>Try again</Text>
          </AnimatedPressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.content}>
        {/* Logo */}
        <View style={styles.logoWrap}>
          <View style={styles.logoInner}>
            <Text style={styles.logoText}>B</Text>
          </View>
        </View>

        <Text style={styles.title}>Analyzing your bill</Text>
        <Text style={styles.subtitle}>
          Our AI is reviewing your bill for potential savings
        </Text>

        {/* Steps */}
        <View style={styles.steps}>
          {STEPS.map((step, i) => {
            const isDone = completedSteps.includes(i);
            const isCurrent = currentStep === i && !isDone;

            return (
              <Animated.View
                key={i}
                style={[
                  styles.stepRow,
                  {
                    opacity: stepAnims[i],
                    transform: [
                      {
                        translateX: stepAnims[i].interpolate({
                          inputRange: [0, 1],
                          outputRange: [-16, 0],
                        }),
                      },
                      { scale: isCurrent ? pulseAnims[i] : new Animated.Value(1) },
                    ],
                  },
                ]}
              >
                <View
                  style={[
                    styles.stepIndicator,
                    isDone && styles.stepIndicatorDone,
                    isCurrent && styles.stepIndicatorCurrent,
                  ]}
                >
                  {isDone ? (
                    <Check size={14} color="#FFFFFF" strokeWidth={2.5} />
                  ) : (
                    <View
                      style={[
                        styles.stepDot,
                        isCurrent && styles.stepDotCurrent,
                      ]}
                    />
                  )}
                </View>
                <Text
                  style={[
                    styles.stepText,
                    isDone && styles.stepTextDone,
                    isCurrent && styles.stepTextCurrent,
                  ]}
                >
                  {step}
                </Text>
              </Animated.View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 16,
  },
  logoWrap: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: COLORS.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  logoInner: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'DMSans-Bold',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.primary,
    fontFamily: 'DMSans-Bold',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans-Regular',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 16,
  },
  steps: {
    alignSelf: 'stretch',
    gap: 16,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  stepIndicator: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  stepIndicatorDone: {
    backgroundColor: COLORS.success,
    borderColor: COLORS.success,
  },
  stepIndicatorCurrent: {
    backgroundColor: COLORS.accentMuted,
    borderColor: COLORS.accent,
  },
  stepDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.textTertiary,
  },
  stepDotCurrent: {
    backgroundColor: COLORS.accent,
  },
  stepText: {
    fontSize: 15,
    color: COLORS.textTertiary,
    fontFamily: 'DMSans-Regular',
  },
  stepTextDone: {
    color: COLORS.textSecondary,
  },
  stepTextCurrent: {
    color: COLORS.text,
    fontWeight: '600',
    fontFamily: 'DMSans-Medium',
  },
  errorState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  errorIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: 'rgba(239,68,68,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    fontFamily: 'DMSans-Bold',
    textAlign: 'center',
  },
  errorSubtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans-Regular',
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 280,
  },
  retryButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 14,
    marginTop: 8,
  },
  retryButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'DMSans-Bold',
  },
});
