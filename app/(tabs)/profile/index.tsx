import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  StyleSheet,
  Animated,
  ActivityIndicator,
  Image,
  ImageSourcePropType,
  Alert,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { User, Camera, Lock, LogOut, AlertCircle, Zap, ChevronRight, Trash2 } from 'lucide-react-native';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useAuth } from '@/contexts/AuthContext';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { supabase } from '@/utils/supabase';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

// ─── helpers ────────────────────────────────────────────────────────────────

function resolveImageSource(
  source: string | number | ImageSourcePropType | undefined
): ImageSourcePropType {
  if (!source) return { uri: '' };
  if (typeof source === 'string') return { uri: source };
  return source as ImageSourcePropType;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let bufferLength = base64.length * 0.75;
  if (base64[base64.length - 1] === '=') bufferLength--;
  if (base64[base64.length - 2] === '=') bufferLength--;
  const arraybuffer = new ArrayBuffer(bufferLength);
  const bytes = new Uint8Array(arraybuffer);
  let p = 0;
  for (let i = 0; i < base64.length; i += 4) {
    const encoded1 = chars.indexOf(base64[i]);
    const encoded2 = chars.indexOf(base64[i + 1]);
    const encoded3 = chars.indexOf(base64[i + 2]);
    const encoded4 = chars.indexOf(base64[i + 3]);
    bytes[p++] = (encoded1 << 2) | (encoded2 >> 4);
    bytes[p++] = ((encoded2 & 15) << 4) | (encoded3 >> 2);
    bytes[p++] = ((encoded3 & 3) << 6) | (encoded4 & 63);
  }
  return bytes;
}

function getInitials(email: string): string {
  const parts = email.split('@')[0].split(/[._-]/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return email.slice(0, 2).toUpperCase();
}

// ─── skeleton ───────────────────────────────────────────────────────────────

function SkeletonProfile() {
  const opacity = useRef(new Animated.Value(0.3)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.7, duration: 800, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.3, duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, [opacity]);

  return (
    <Animated.View style={{ opacity, paddingHorizontal: 20, gap: 20 }}>
      <View style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
        <View style={styles.skeletonAvatar} />
        <View style={[styles.skeletonLine, { width: 140, height: 16 }]} />
      </View>
      <View style={[styles.card, { gap: 16 }]}>
        <View style={[styles.skeletonLine, { width: '40%', height: 12 }]} />
        <View style={[styles.skeletonLine, { width: '100%', height: 44, borderRadius: 12 }]} />
        <View style={[styles.skeletonLine, { width: '100%', height: 48, borderRadius: 14 }]} />
      </View>
      <View style={[styles.card, { gap: 16 }]}>
        <View style={[styles.skeletonLine, { width: '100%', height: 44, borderRadius: 12 }]} />
        <View style={[styles.skeletonLine, { width: '100%', height: 44, borderRadius: 12 }]} />
      </View>
    </Animated.View>
  );
}

// ─── main screen ────────────────────────────────────────────────────────────

interface Profile {
  display_name: string | null;
  avatar_path: string | null;
}

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const { isSubscribed } = useSubscription();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [nameSuccess, setNameSuccess] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarSuccess, setAvatarSuccess] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [displayNameFocused, setDisplayNameFocused] = useState(false);

  // ── fetch profile on mount ──────────────────────────────────────────────

  const fetchProfile = useCallback(async () => {
    if (!user) return;
    console.log('[Profile] Fetching profile for user:', user.id);
    try {
      const { data, error } = await db
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('[Profile] Error fetching profile:', error.message);
      }

      const p: Profile = {
        display_name: data?.display_name ?? null,
        avatar_path: data?.avatar_path ?? null,
      };
      setProfile(p);
      setDisplayName(p.display_name ?? '');
      console.log('[Profile] Profile loaded:', p);

      if (p.avatar_path) {
        console.log('[Profile] Generating signed URL for avatar:', p.avatar_path);
        const { data: urlData, error: urlError } = await supabase.storage
          .from('avatars')
          .createSignedUrl(p.avatar_path, 3600);
        if (urlError) {
          console.error('[Profile] Error generating signed URL:', urlError.message);
        } else {
          console.log('[Profile] Signed URL generated');
          setAvatarUrl(urlData.signedUrl);
        }
      }
    } catch (e) {
      console.error('[Profile] Unexpected error fetching profile:', e);
    } finally {
      setProfileLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      fetchProfile();
    } else {
      setProfileLoading(false);
    }
  }, [user, fetchProfile]);

  // ── avatar upload ───────────────────────────────────────────────────────

  const handleAvatarPress = async () => {
    if (!user) return;
    console.log('[Profile] Avatar pressed — opening image picker');
    setAvatarError(null);
    setAvatarSuccess(false);

    const permResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permResult.granted) {
      console.log('[Profile] Media library permission denied');
      setAvatarError('Permission to access photos is required.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (result.canceled) {
      console.log('[Profile] Image picker cancelled');
      return;
    }

    const uri = result.assets[0].uri;
    console.log('[Profile] Image selected, uri:', uri);
    setUploadingAvatar(true);

    try {
      console.log('[Profile] Reading file as base64');
      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const uint8Array = base64ToUint8Array(base64);
      const storagePath = `${user.id}/avatar.jpg`;

      console.log('[Profile] Uploading to Supabase Storage, path:', storagePath);
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(storagePath, uint8Array, {
          contentType: 'image/jpeg',
          upsert: true,
        });

      if (uploadError) {
        console.error('[Profile] Upload error:', uploadError.message);
        setAvatarError('Failed to upload avatar. Please try again.');
        return;
      }
      console.log('[Profile] Upload successful');

      const { data: urlData, error: urlError } = await supabase.storage
        .from('avatars')
        .createSignedUrl(storagePath, 3600);

      if (urlError) {
        console.error('[Profile] Signed URL error:', urlError.message);
      } else {
        setAvatarUrl(urlData.signedUrl);
        console.log('[Profile] New signed URL set');
      }

      console.log('[Profile] Upserting avatar_path to profiles table');
      const { error: upsertError } = await db.from('profiles').upsert({
        id: user.id,
        avatar_path: storagePath,
        updated_at: new Date().toISOString(),
      });

      if (upsertError) {
        console.error('[Profile] Upsert error:', upsertError.message);
        setAvatarError('Avatar uploaded but profile update failed.');
        return;
      }

      setProfile((prev) => prev ? { ...prev, avatar_path: storagePath } : prev);
      setAvatarSuccess(true);
      console.log('[Profile] Avatar upload complete');
      setTimeout(() => setAvatarSuccess(false), 3000);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      console.error('[Profile] Avatar upload exception:', msg);
      setAvatarError('Something went wrong. Please try again.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  // ── save display name ───────────────────────────────────────────────────

  const handleSaveName = async () => {
    if (!user) return;
    console.log('[Profile] Save display name pressed:', displayName);
    setSavingName(true);
    setNameError(null);
    setNameSuccess(false);

    try {
      const { error } = await db.from('profiles').upsert({
        id: user.id,
        display_name: displayName.trim() || null,
        updated_at: new Date().toISOString(),
      });

      if (error) {
        console.error('[Profile] Save name error:', error.message);
        setNameError('Failed to save. Please try again.');
      } else {
        console.log('[Profile] Display name saved successfully');
        setNameSuccess(true);
        setTimeout(() => setNameSuccess(false), 3000);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      console.error('[Profile] Save name exception:', msg);
      setNameError('Something went wrong.');
    } finally {
      setSavingName(false);
    }
  };

  // ── go pro ─────────────────────────────────────────────────────────────

  const handleGoPro = () => {
    console.log('[Profile] Go Pro pressed');
    router.push('/paywall');
  };

  // ── sign out ────────────────────────────────────────────────────────────

  const handleSignOut = async () => {
    console.log('[Profile] Sign out pressed');
    await signOut();
    router.replace('/(tabs)/(home)');
  };

  // ── delete account ──────────────────────────────────────────────────────

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'To permanently delete your account and all associated data, please contact our support team. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Contact Support',
          style: 'destructive',
          onPress: () => Linking.openURL('mailto:support@billsnap.app?subject=Account%20Deletion%20Request'),
        },
      ]
    );
  };

  // ── unauthenticated state ───────────────────────────────────────────────

  const handleGoToAuth = () => {
    console.log('[Profile] Navigate to auth pressed');
    router.push('/auth');
  };

  if (!user) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Profile</Text>
        </View>
        <View style={styles.emptyState}>
          <View style={styles.emptyIconWrap}>
            <User size={32} color={COLORS.accent} strokeWidth={1.5} />
          </View>
          <Text style={styles.emptyTitle}>Sign in to manage your profile</Text>
          <Text style={styles.emptySubtitle}>
            Create a free account to save your avatar, display name, and bill history.
          </Text>
          <AnimatedPressable onPress={handleGoToAuth} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Create free account</Text>
          </AnimatedPressable>
          <AnimatedPressable onPress={handleGoToAuth} style={styles.linkButton}>
            <Text style={styles.linkButtonText}>Sign in</Text>
          </AnimatedPressable>
        </View>
      </View>
    );
  }

  // ── loading skeleton ────────────────────────────────────────────────────

  if (profileLoading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Profile</Text>
        </View>
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
          showsVerticalScrollIndicator={false}
        >
          <SkeletonProfile />
        </ScrollView>
      </View>
    );
  }

  // ── authenticated profile ───────────────────────────────────────────────

  const userEmail = user.email ?? '';
  const initials = getInitials(userEmail);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Avatar section ── */}
        <View style={styles.avatarSection}>
          <AnimatedPressable onPress={handleAvatarPress} style={styles.avatarWrap}>
            {avatarUrl ? (
              <Image
                source={resolveImageSource(avatarUrl)}
                style={styles.avatarImage}
              />
            ) : (
              <View style={styles.avatarInitials}>
                <Text style={styles.avatarInitialsText}>{initials}</Text>
              </View>
            )}
            <View style={styles.avatarBadge}>
              {uploadingAvatar ? (
                <ActivityIndicator size={12} color="#FFFFFF" />
              ) : (
                <Camera size={12} color="#FFFFFF" strokeWidth={2.5} />
              )}
            </View>
          </AnimatedPressable>

          {avatarSuccess && (
            <Text style={styles.successText}>Avatar updated!</Text>
          )}
          {avatarError && (
            <View style={styles.inlineError}>
              <AlertCircle size={14} color={COLORS.danger} strokeWidth={2} />
              <Text style={styles.errorText}>{avatarError}</Text>
            </View>
          )}
        </View>

        {/* ── Display name card ── */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>DISPLAY NAME</Text>
          <TextInput
            style={[
              styles.textInput,
              displayNameFocused && styles.textInputFocused,
            ]}
            value={displayName}
            onChangeText={(v) => {
              setDisplayName(v);
              setNameSuccess(false);
              setNameError(null);
            }}
            onFocus={() => {
              console.log('[Profile] Display name input focused');
              setDisplayNameFocused(true);
            }}
            onBlur={() => setDisplayNameFocused(false)}
            placeholder="Enter your display name"
            placeholderTextColor={COLORS.textTertiary}
            returnKeyType="done"
            onSubmitEditing={handleSaveName}
          />

          {nameSuccess && (
            <Text style={styles.successText}>Changes saved!</Text>
          )}
          {nameError && (
            <View style={styles.inlineError}>
              <AlertCircle size={14} color={COLORS.danger} strokeWidth={2} />
              <Text style={styles.errorText}>{nameError}</Text>
            </View>
          )}

          <AnimatedPressable
            onPress={handleSaveName}
            disabled={savingName}
            style={styles.saveButton}
          >
            {savingName ? (
              <ActivityIndicator size={18} color="#FFFFFF" />
            ) : (
              <Text style={styles.saveButtonText}>Save changes</Text>
            )}
          </AnimatedPressable>
        </View>

        {/* ── Account card ── */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>ACCOUNT</Text>

          {/* Email row */}
          <View style={styles.accountRow}>
            <View style={styles.accountRowIcon}>
              <Lock size={16} color={COLORS.textSecondary} strokeWidth={2} />
            </View>
            <View style={styles.accountRowContent}>
              <Text style={styles.accountRowLabel}>Email</Text>
              <Text style={styles.accountRowValue} numberOfLines={1}>
                {userEmail}
              </Text>
            </View>
          </View>

          {!isSubscribed && (
            <>
              <View style={styles.divider} />
              {/* Go Pro row */}
              <AnimatedPressable onPress={handleGoPro} style={styles.accountRow}>
                <View style={[styles.accountRowIcon, styles.accountRowIconPro]}>
                  <Zap size={16} color={COLORS.accent} strokeWidth={2} />
                </View>
                <View style={styles.accountRowContent}>
                  <Text style={styles.goProText}>Go Pro</Text>
                  <Text style={styles.accountRowLabel}>Unlock unlimited scans</Text>
                </View>
                <ChevronRight size={16} color={COLORS.accent} strokeWidth={2} />
              </AnimatedPressable>
            </>
          )}

          <View style={styles.divider} />

          {/* Sign out row */}
          <AnimatedPressable onPress={handleSignOut} style={styles.accountRow}>
            <View style={[styles.accountRowIcon, styles.accountRowIconDanger]}>
              <LogOut size={16} color={COLORS.danger} strokeWidth={2} />
            </View>
            <View style={styles.accountRowContent}>
              <Text style={styles.signOutText}>Sign out</Text>
            </View>
          </AnimatedPressable>

          <View style={styles.divider} />

          {/* Delete account row */}
          <AnimatedPressable onPress={handleDeleteAccount} style={styles.accountRow}>
            <View style={[styles.accountRowIcon, styles.accountRowIconDanger]}>
              <Trash2 size={16} color={COLORS.danger} strokeWidth={2} />
            </View>
            <View style={styles.accountRowContent}>
              <Text style={styles.deleteAccountText}>Delete account</Text>
              <Text style={styles.accountRowLabel}>Permanently remove your data</Text>
            </View>
          </AnimatedPressable>
        </View>
      </ScrollView>
    </View>
  );
}

// ─── styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.primary,
    fontFamily: 'DMSans-Bold',
    letterSpacing: -0.5,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 24,
    gap: 16,
  },

  // ── avatar ──
  avatarSection: {
    alignItems: 'center',
    gap: 10,
    paddingBottom: 8,
  },
  avatarWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    position: 'relative',
  },
  avatarImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.surfaceSecondary,
  },
  avatarInitials: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitialsText: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'DMSans-Bold',
    letterSpacing: 1,
  },
  avatarBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.background,
  },

  // ── card ──
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textTertiary,
    fontFamily: 'DMSans-SemiBold',
    letterSpacing: 0.8,
  },

  // ── text input ──
  textInput: {
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.text,
    fontFamily: 'DMSans-Regular',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  textInputFocused: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.surface,
  },

  // ── save button ──
  saveButton: {
    backgroundColor: COLORS.accent,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  saveButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'DMSans-Bold',
  },

  // ── account rows ──
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  accountRowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountRowIconDanger: {
    backgroundColor: 'rgba(239,68,68,0.08)',
  },
  accountRowIconPro: {
    backgroundColor: COLORS.accentMuted,
  },
  goProText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.accent,
    fontFamily: 'DMSans-Bold',
  },
  accountRowContent: {
    flex: 1,
    gap: 2,
  },
  accountRowLabel: {
    fontSize: 12,
    color: COLORS.textTertiary,
    fontFamily: 'DMSans-Regular',
  },
  accountRowValue: {
    fontSize: 14,
    color: COLORS.text,
    fontFamily: 'DMSans-Medium',
    fontWeight: '500',
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.danger,
    fontFamily: 'DMSans-SemiBold',
  },
  deleteAccountText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.danger,
    fontFamily: 'DMSans-SemiBold',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.divider,
    marginVertical: 2,
  },

  // ── feedback ──
  successText: {
    fontSize: 13,
    color: COLORS.success,
    fontFamily: 'DMSans-Medium',
    fontWeight: '500',
  },
  inlineError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  errorText: {
    fontSize: 13,
    color: COLORS.danger,
    fontFamily: 'DMSans-Regular',
    flex: 1,
  },

  // ── empty state ──
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: COLORS.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    fontFamily: 'DMSans-Bold',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans-Regular',
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 280,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 14,
    marginTop: 8,
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'DMSans-Bold',
  },
  linkButton: {
    paddingVertical: 10,
    paddingHorizontal: 24,
  },
  linkButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.primary,
    fontFamily: 'DMSans-SemiBold',
  },

  // ── skeleton ──
  skeletonAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.surfaceSecondary,
  },
  skeletonLine: {
    height: 14,
    borderRadius: 7,
    backgroundColor: COLORS.surfaceSecondary,
  },
});
