import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Animated,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Clock,
  Camera,
  Zap,
  Phone,
  Heart,
  AlertCircle,
} from 'lucide-react-native';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useAuth } from '@/contexts/AuthContext';
import { callEdgeFunction } from '@/utils/api';

interface Bill {
  id: string;
  bill_type: string;
  provider_name: string | null;
  total_amount: number | null;
  overpay_estimate: number | null;
  status: string;
  created_at: string;
  bill_line_items?: Array<{ tag: string }>;
}

function formatRelativeDate(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return `${Math.floor(diffDays / 30)} months ago`;
}

function BillTypeIcon({ type }: { type: string }) {
  const size = 20;
  const color = COLORS.primary;
  if (type === 'utility') return <Zap size={size} color={color} strokeWidth={2} />;
  if (type === 'phone') return <Phone size={size} color={color} strokeWidth={2} />;
  if (type === 'medical') return <Heart size={size} color={color} strokeWidth={2} />;
  return <Clock size={size} color={color} strokeWidth={2} />;
}

function SkeletonCard() {
  const opacity = useRef(new Animated.Value(0.3)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.7, duration: 800, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.3, duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  return (
    <Animated.View style={[styles.skeletonCard, { opacity }]}>
      <View style={styles.skeletonIcon} />
      <View style={{ flex: 1, gap: 8 }}>
        <View style={[styles.skeletonLine, { width: '60%' }]} />
        <View style={[styles.skeletonLine, { width: '40%', height: 12 }]} />
      </View>
      <View style={[styles.skeletonLine, { width: 56, height: 20 }]} />
    </Animated.View>
  );
}

function AnimatedBillCard({ bill, index, onPress }: { bill: Bill; index: number; onPress: () => void }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 350,
        delay: index * 60,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 350,
        delay: index * 60,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const tags = bill.bill_line_items ?? [];
  const highCount = tags.filter((t) => t.tag === 'high').length;
  const feeCount = tags.filter((t) => t.tag === 'fee').length;
  const newCount = tags.filter((t) => t.tag === 'new_charge').length;

  const providerName = bill.provider_name ?? 'Unknown Provider';
  const dateLabel = formatRelativeDate(bill.created_at);
  const overpayLabel = bill.overpay_estimate != null ? `~$${Number(bill.overpay_estimate).toFixed(0)}/mo` : null;

  const tagBadges: string[] = [];
  if (highCount > 0) tagBadges.push(`${highCount} high`);
  if (feeCount > 0) tagBadges.push(`${feeCount} fee`);
  if (newCount > 0) tagBadges.push(`${newCount} new`);
  const tagBadgeText = tagBadges.join(' • ');

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      <AnimatedPressable onPress={onPress} style={styles.billCard}>
        <View style={styles.billIconWrap}>
          <BillTypeIcon type={bill.bill_type} />
        </View>
        <View style={styles.billInfo}>
          <Text style={styles.billProvider} numberOfLines={1}>
            {providerName}
          </Text>
          <View style={styles.billMeta}>
            <Text style={styles.billDate}>{dateLabel}</Text>
            {tagBadgeText.length > 0 && (
              <>
                <Text style={styles.billMetaDot}>·</Text>
                <Text style={styles.billTags}>{tagBadgeText}</Text>
              </>
            )}
          </View>
        </View>
        {overpayLabel && (
          <View style={styles.overpayBadge}>
            <Text style={styles.overpayText}>{overpayLabel}</Text>
          </View>
        )}
      </AnimatedPressable>
    </Animated.View>
  );
}

export default function HistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchBills = useCallback(async () => {
    if (!user) return;
    console.log('[History] Fetching bills for user:', user.id);
    setError(null);
    try {
      const data = await callEdgeFunction('get-bills', {
        params: { user_id: user.id },
      });
      const billList: Bill[] = Array.isArray(data) ? data : (data.bills ?? []);
      console.log('[History] Fetched bills count:', billList.length);
      setBills(billList);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to load bills';
      console.error('[History] Error fetching bills:', msg);
      setError(msg);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      setLoading(true);
      fetchBills().finally(() => setLoading(false));
    }
  }, [user, fetchBills]);

  const handleRefresh = async () => {
    console.log('[History] Pull to refresh');
    setRefreshing(true);
    await fetchBills();
    setRefreshing(false);
  };

  const handleBillPress = (bill: Bill) => {
    console.log('[History] Bill card pressed:', bill.id);
    router.push(`/result/${bill.id}`);
  };

  const handleSignInPress = () => {
    console.log('[History] Sign in button pressed');
    router.push('/auth');
  };

  const handleScanPress = () => {
    console.log('[History] Scan first bill CTA pressed');
    router.push('/camera');
  };

  if (!user) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>History</Text>
        </View>
        <View style={styles.emptyState}>
          <View style={styles.emptyIconWrap}>
            <Clock size={32} color={COLORS.primary} strokeWidth={1.5} />
          </View>
          <Text style={styles.emptyTitle}>Sign in to see your history</Text>
          <Text style={styles.emptySubtitle}>
            Create a free account to save your bills and track overpayments over time.
          </Text>
          <AnimatedPressable onPress={handleSignInPress} style={styles.signInButton}>
            <Text style={styles.signInButtonText}>Sign in</Text>
          </AnimatedPressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>History</Text>
      </View>

      {loading && !refreshing ? (
        <View style={styles.skeletonList}>
          {[0, 1, 2, 3].map((i) => <SkeletonCard key={i} />)}
        </View>
      ) : error ? (
        <View style={styles.emptyState}>
          <View style={[styles.emptyIconWrap, { backgroundColor: 'rgba(239,68,68,0.1)' }]}>
            <AlertCircle size={32} color={COLORS.danger} strokeWidth={1.5} />
          </View>
          <Text style={styles.emptyTitle}>Couldn't load your bills</Text>
          <Text style={styles.emptySubtitle}>Check your connection and try again.</Text>
          <AnimatedPressable onPress={() => { setLoading(true); fetchBills().finally(() => setLoading(false)); }} style={styles.signInButton}>
            <Text style={styles.signInButtonText}>Try again</Text>
          </AnimatedPressable>
        </View>
      ) : (
        <FlatList
          data={bills}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + 120 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={COLORS.accent}
            />
          }
          renderItem={({ item, index }) => (
            <AnimatedBillCard
              bill={item}
              index={index}
              onPress={() => handleBillPress(item)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={styles.emptyIconWrap}>
                <Camera size={32} color={COLORS.primary} strokeWidth={1.5} />
              </View>
              <Text style={styles.emptyTitle}>No bills scanned yet</Text>
              <Text style={styles.emptySubtitle}>
                Scan your first bill to see where you might be overpaying.
              </Text>
              <AnimatedPressable onPress={handleScanPress} style={styles.signInButton}>
                <Text style={styles.signInButtonText}>Scan your first bill</Text>
              </AnimatedPressable>
            </View>
          }
        />
      )}
    </View>
  );
}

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
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
  },
  billCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    boxShadow: '0 1px 4px rgba(0,0,0,0.04), 0 4px 12px rgba(0,0,0,0.03)',
  },
  billIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  billInfo: {
    flex: 1,
    gap: 4,
  },
  billProvider: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    fontFamily: 'DMSans-Medium',
  },
  billMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  billDate: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans-Regular',
  },
  billMetaDot: {
    fontSize: 13,
    color: COLORS.textTertiary,
  },
  billTags: {
    fontSize: 12,
    color: COLORS.textTertiary,
    fontFamily: 'DMSans-Regular',
  },
  overpayBadge: {
    backgroundColor: COLORS.accentMuted,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  overpayText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.accent,
    fontFamily: 'DMSans-Bold',
  },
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
    backgroundColor: COLORS.primaryMuted,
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
  signInButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 14,
    marginTop: 8,
  },
  signInButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'DMSans-Bold',
  },
  skeletonList: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
  },
  skeletonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  skeletonIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceSecondary,
  },
  skeletonLine: {
    height: 14,
    borderRadius: 7,
    backgroundColor: COLORS.surfaceSecondary,
  },
});
