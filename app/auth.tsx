import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Animated,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Mail, Lock, Eye, EyeOff } from 'lucide-react-native';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/utils/supabase';

export default function AuthScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { bill_id } = useLocalSearchParams<{ bill_id?: string }>();
  const { signIn, signUp } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [generalError, setGeneralError] = useState('');

  const passwordRef = useRef<TextInput>(null);
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const shake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 8, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 6, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -6, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start();
  };

  const validateEmail = (val: string) => {
    if (!val) return 'Email is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return 'Enter a valid email address';
    return '';
  };

  const validatePassword = (val: string) => {
    if (!val) return 'Password is required';
    if (val.length < 6) return 'Password must be at least 6 characters';
    return '';
  };

  const handleEmailBlur = () => setEmailError(validateEmail(email));
  const handlePasswordBlur = () => setPasswordError(validatePassword(password));

  const handleToggleMode = () => {
    const newMode = mode === 'signin' ? 'signup' : 'signin';
    console.log('[Auth] Toggle mode to:', newMode);
    setMode(newMode);
    setEmailError('');
    setPasswordError('');
    setGeneralError('');
  };

  const handleClose = () => {
    console.log('[Auth] Close button pressed');
    router.back();
  };

  const handleSkip = () => {
    console.log('[Auth] Skip for now pressed');
    router.back();
  };

  const handleSubmit = async () => {
    console.log('[Auth] Submit pressed, mode:', mode, 'email:', email);
    const eErr = validateEmail(email);
    const pErr = validatePassword(password);
    setEmailError(eErr);
    setPasswordError(pErr);
    if (eErr || pErr) {
      shake();
      return;
    }

    setLoading(true);
    setGeneralError('');

    try {
      const { error } = mode === 'signup'
        ? await signUp(email, password)
        : await signIn(email, password);

      if (error) {
        console.error('[Auth] Auth error:', error.message);
        setGeneralError(error.message);
        shake();
        return;
      }

      console.log('[Auth] Auth success');

      // If bill_id exists, link it to the new user
      if (bill_id) {
        console.log('[Auth] Linking bill to user, bill_id:', bill_id);
        const { data: sessionData } = await supabase.auth.getSession();
        const userId = sessionData?.session?.user?.id;
        if (userId) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const { error: updateError } = await (supabase as any)
            .from('bills')
            .update({ user_id: userId })
            .eq('id', bill_id);
          if (updateError) {
            console.error('[Auth] Failed to link bill:', updateError.message);
          } else {
            console.log('[Auth] Bill linked to user successfully');
          }
        }
        router.replace(`/result/${bill_id}`);
      } else {
        router.replace('/(tabs)/history');
      }
    } finally {
      setLoading(false);
    }
  };

  const modeTitle = mode === 'signup' ? 'Create account' : 'Welcome back';
  const modeSubtitle = mode === 'signup'
    ? 'Save your bills and track overpayments over time.'
    : 'Sign in to access your saved bills.';
  const submitLabel = mode === 'signup' ? 'Create account' : 'Sign in';
  const toggleLabel = mode === 'signup'
    ? 'Already have an account? Sign in'
    : "Don't have an account? Sign up";

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <AnimatedPressable onPress={handleClose} style={styles.closeButton} accessibilityLabel="Close">
            <X size={20} color={COLORS.text} strokeWidth={2} />
          </AnimatedPressable>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo */}
          <View style={styles.logoWrap}>
            <View style={styles.logoInner}>
              <Text style={styles.logoText}>B</Text>
            </View>
          </View>

          <Text style={styles.title}>{modeTitle}</Text>
          <Text style={styles.subtitle}>{modeSubtitle}</Text>

          {/* Form */}
          <Animated.View style={[styles.form, { transform: [{ translateX: shakeAnim }] }]}>
            {/* Email */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Email</Text>
              <View style={[styles.inputWrap, emailError ? styles.inputWrapError : null]}>
                <Mail size={18} color={COLORS.textTertiary} strokeWidth={2} />
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={(v) => {
                    setEmail(v);
                    if (emailError) setEmailError(validateEmail(v));
                  }}
                  onBlur={handleEmailBlur}
                  placeholder="you@example.com"
                  placeholderTextColor={COLORS.textTertiary}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                />
              </View>
              {emailError ? <Text style={styles.fieldError}>{emailError}</Text> : null}
            </View>

            {/* Password */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Password</Text>
              <View style={[styles.inputWrap, passwordError ? styles.inputWrapError : null]}>
                <Lock size={18} color={COLORS.textTertiary} strokeWidth={2} />
                <TextInput
                  ref={passwordRef}
                  style={styles.input}
                  value={password}
                  onChangeText={(v) => {
                    setPassword(v);
                    if (passwordError) setPasswordError(validatePassword(v));
                  }}
                  onBlur={handlePasswordBlur}
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
                  placeholderTextColor={COLORS.textTertiary}
                  secureTextEntry={!showPassword}
                  returnKeyType="done"
                  onSubmitEditing={handleSubmit}
                />
                <AnimatedPressable
                  onPress={() => {
                    console.log('[Auth] Toggle password visibility');
                    setShowPassword(!showPassword);
                  }}
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword
                    ? <EyeOff size={18} color={COLORS.textTertiary} strokeWidth={2} />
                    : <Eye size={18} color={COLORS.textTertiary} strokeWidth={2} />
                  }
                </AnimatedPressable>
              </View>
              {passwordError ? <Text style={styles.fieldError}>{passwordError}</Text> : null}
            </View>

            {/* General error */}
            {generalError ? (
              <View style={styles.generalErrorWrap}>
                <Text style={styles.generalErrorText}>{generalError}</Text>
              </View>
            ) : null}

            {/* Submit */}
            <AnimatedPressable
              onPress={handleSubmit}
              disabled={loading}
              style={[styles.submitButton, loading && { opacity: 0.7 }]}
            >
              <Text style={styles.submitButtonText}>
                {loading ? 'Please wait…' : submitLabel}
              </Text>
            </AnimatedPressable>
          </Animated.View>

          {/* Toggle mode */}
          <AnimatedPressable onPress={handleToggleMode} style={styles.toggleButton}>
            <Text style={styles.toggleText}>{toggleLabel}</Text>
          </AnimatedPressable>

          {/* Skip */}
          <AnimatedPressable onPress={handleSkip} style={styles.skipButton}>
            <Text style={styles.skipText}>Skip for now</Text>
          </AnimatedPressable>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 16,
    alignItems: 'center',
    gap: 8,
  },
  logoWrap: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: COLORS.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  logoInner: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'DMSans-Bold',
  },
  title: {
    fontSize: 26,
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
    maxWidth: 280,
    marginBottom: 16,
  },
  form: {
    alignSelf: 'stretch',
    gap: 16,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    fontFamily: 'DMSans-Medium',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  inputWrapError: {
    borderColor: COLORS.danger,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    fontFamily: 'DMSans-Regular',
  },
  fieldError: {
    fontSize: 12,
    color: COLORS.danger,
    fontFamily: 'DMSans-Regular',
  },
  generalErrorWrap: {
    backgroundColor: 'rgba(239,68,68,0.08)',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.2)',
  },
  generalErrorText: {
    fontSize: 14,
    color: COLORS.danger,
    fontFamily: 'DMSans-Regular',
    textAlign: 'center',
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4,
    boxShadow: '0 4px 16px rgba(27, 43, 75, 0.2)',
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'DMSans-Bold',
  },
  toggleButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginTop: 8,
  },
  toggleText: {
    fontSize: 14,
    color: COLORS.accent,
    fontFamily: 'DMSans-Medium',
    fontWeight: '600',
    textAlign: 'center',
  },
  skipButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  skipText: {
    fontSize: 14,
    color: COLORS.textTertiary,
    fontFamily: 'DMSans-Regular',
    textAlign: 'center',
  },
});
