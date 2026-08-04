import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Animated,
  StyleSheet,
  Share,
  Alert,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  X,
  Share2,
  ChevronDown,
  ChevronUp,
  AlertCircle,
} from 'lucide-react-native';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useAuth } from '@/contexts/AuthContext';
import { callEdgeFunction } from '@/utils/api';

interface LineItem {
  id: string;
  name: string;
  amount: number | null;
  tag: string;
  explanation: string | null;
}

interface Bill {
  id: string;
  bill_type: string;
  provider_name: string | null;
  total_amount: number | null;
  overpay_estimate: number | null;
  summary: string | null;
  action_items: string[] | null;
  status: string;
  bill_line_items?: LineItem[];
}

function tagColor(tag: string): string {
  switch (tag) {
    case 'high': return COLORS.tagHigh;
    case 'fee': return COLORS.tagFee;
    case 'new_charge': return COLORS.tagNewCharge;
    default: return COLORS.tagNormal;
  }
}

function tagBg(tag: string): string {
  switch (tag) {
    case 'high': return 'rgba(249,115,22,0.1)';
    case 'fee': return 'rgba(239,68,68,0.1)';
    case 'new_charge': return 'rgba(139,92,246,0.1)';
    default: return 'rgba(107,114,128,0.1)';
  }
}

function tagLabel(tag: string): string {
  switch (tag) {
    case 'high': return 'Worth asking about';
    case 'fee': return 'Optional fee';
    case 'new_charge': return 'New charge';
    default: return 'Standard';
  }
}

function SkeletonBlock({ width, height }: { width: number | `${number}%`; height: number }) {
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
    <Animated.View
      style={[
        {
          height,
          borderRadius: height / 2,
          backgroundColor: COLORS.surfaceSecondary,
        },
        { width } as { width: number | `${number}%` },
        { opacity },
      ]}
    />
  );
}

function LineItemRow({ item, index }: { item: LineItem; index: number }) {
  const [expanded, setExpanded] = useState(false);
  const expandAnim = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 300, delay: index * 50, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 300, delay: index * 50, useNativeDriver: true }),
    ]).start();
  }, []);

  const toggleExpand = () => {
    const toValue = expanded ? 0 : 1;
    console.log('[Result] Line item toggled:', item.name, expanded ? 'collapse' : 'expand');
    setExpanded(!expanded);
    Animated.timing(expandAnim, {
      toValue,
      duration: 200,
      useNativeDriver: false,
    }).start();
  };

  const amountDisplay = item.amount != null ? `$${Number(item.amount).toFixed(2)}` : '—';
  const color = tagColor(item.tag);
  const bg = tagBg(item.tag);
  const label = tagLabel(item.tag);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      <AnimatedPressable onPress={toggleExpand} style={styles.lineItemRow}>
        <View style={styles.lineItemMain}>
          <View style={styles.lineItemLeft}>
            <Text style={styles.lineItemName} numberOfLines={1}>{item.name}</Text>
            <View style={[styles.tagBadge, { backgroundColor: bg }]}>
              <Text style={[styles.tagText, { color }]}>{label}</Text>
            </View>
          </View>
          <View style={styles.lineItemRight}>
            <Text style={styles.lineItemAmount}>{amountDisplay}</Text>
            {expanded
              ? <ChevronUp size={16} color={COLORS.textTertiary} strokeWidth={2} />
              : <ChevronDown size={16} color={COLORS.textTertiary} strokeWidth={2} />
            }
          </View>
        </View>
        {expanded && item.explanation && (
          <View style={styles.lineItemExplanation}>
            <Text style={styles.lineItemExplanationText}>
              {(item.tag === 'high' || item.tag === 'fee') && (
                <Text style={styles.lineItemExplanationPrefix}>{'Worth asking about — '}</Text>
              )}
              {item.explanation}
            </Text>
          </View>
        )}
      </AnimatedPressable>
    </Animated.View>
  );
}

export default function ResultScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();

  const [bill, setBill] = useState<Bill | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!id) return;
    console.log('[Result] Fetching bill:', id);
    callEdgeFunction('get-bill', { params: { bill_id: id } })
      .then((data) => {
        const billData: Bill = data?.bill ?? data;
        console.log('[Result] Bill loaded:', billData?.id, 'status:', billData?.status);
        setBill(billData);
        Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
      })
      .catch((e: unknown) => {
        const msg = e instanceof Error ? e.message : 'Failed to load bill';
        console.error('[Result] Error loading bill:', msg);
        setError(msg);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleBack = () => {
    console.log('[Result] Back button pressed');
    router.back();
  };

  const handleShare = async () => {
    if (!bill) return;
    console.log('[Result] Share button pressed');
    const overpay = bill.overpay_estimate != null ? `$${Number(bill.overpay_estimate).toFixed(0)}` : 'some money';
    const actionItem = bill.action_items?.[0] ?? 'Review your bill carefully';
    const billTypeLabel = bill.bill_type.charAt(0).toUpperCase() + bill.bill_type.slice(1);
    const message = `I just scanned my ${billTypeLabel} bill with BillSnap and found I may be overpaying ${overpay}/month! 💡 ${actionItem} — Download BillSnap to analyze your bills.`;
    try {
      await Share.share({ message });
      console.log('[Result] Share dialog opened');
    } catch (e) {
      console.error('[Result] Share error:', e);
    }
  };

  const handleCreateAccount = () => {
    console.log('[Result] Create account button pressed, bill_id:', id);
    router.push(`/auth?bill_id=${id}`);
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <AnimatedPressable onPress={handleBack} style={styles.headerBtn} accessibilityLabel="Close">
            <X size={20} color={COLORS.text} strokeWidth={2} />
          </AnimatedPressable>
          <Text style={styles.headerTitle}>Your Bill Analysis</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}>
          <View style={styles.skeletonHero} />
          <View style={{ gap: 12, paddingHorizontal: 16 }}>
            <SkeletonBlock width="60%" height={20} />
            <SkeletonBlock width="100%" height={80} />
            <SkeletonBlock width="100%" height={80} />
            <SkeletonBlock width="100%" height={80} />
          </View>
        </ScrollView>
      </View>
    );
  }

  if (error || !bill) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <AnimatedPressable onPress={handleBack} style={styles.headerBtn} accessibilityLabel="Close">
            <X size={20} color={COLORS.text} strokeWidth={2} />
          </AnimatedPressable>
          <Text style={styles.headerTitle}>Your Bill Analysis</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.errorState}>
          <View style={styles.errorIconWrap}>
            <AlertCircle size={32} color={COLORS.danger} strokeWidth={1.5} />
          </View>
          <Text style={styles.errorTitle}>Couldn't load your bill</Text>
          <Text style={styles.errorSubtitle}>{error ?? 'The bill could not be found.'}</Text>
          <AnimatedPressable onPress={handleBack} style={styles.retryButton}>
            <Text style={styles.retryButtonText}>Go back</Text>
          </AnimatedPressable>
        </View>
      </View>
    );
  }

  const lineItems = bill.bill_line_items ?? [];
  const overpayDisplay = bill.overpay_estimate != null
    ? `$${Number(bill.overpay_estimate).toFixed(0)}/month`
    : null;
  const providerName = bill.provider_name ?? 'Unknown Provider';
  const billTypeLabel = bill.bill_type.charAt(0).toUpperCase() + bill.bill_type.slice(1);
  const actionItems: string[] = Array.isArray(bill.action_items) ? bill.action_items : [];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <AnimatedPressable onPress={handleBack} style={styles.headerBtn} accessibilityLabel="Close">
          <X size={20} color={COLORS.text} strokeWidth={2} />
        </AnimatedPressable>
        <Text style={styles.headerTitle}>Your Bill Analysis</Text>
        <AnimatedPressable onPress={handleShare} style={styles.headerBtn} accessibilityLabel="Share">
          <Share2 size={20} color={COLORS.text} strokeWidth={2} />
        </AnimatedPressable>
      </View>

      <Animated.ScrollView
        style={{ opacity: fadeAnim }}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero card */}
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>Estimated potential savings</Text>
          {overpayDisplay ? (
            <Text style={styles.heroAmount}>{overpayDisplay}</Text>
          ) : (
            <Text style={styles.heroAmountSmall}>Analysis complete</Text>
          )}
          <Text style={styles.heroDisclaimer}>
            Based on typical rates in your area — not a guarantee. Confirm with your provider.
          </Text>
          <View style={styles.heroMeta}>
            <Text style={styles.heroProvider}>{providerName}</Text>
            <View style={styles.heroBillTypeBadge}>
              <Text style={styles.heroBillTypeText}>{billTypeLabel}</Text>
            </View>
          </View>
        </View>

        {/* Line items */}
        {lineItems.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Bill Breakdown</Text>
            <View style={styles.card}>
              {lineItems.map((item, i) => (
                <React.Fragment key={item.id}>
                  {i > 0 && <View style={styles.divider} />}
                  <LineItemRow item={item} index={i} />
                </React.Fragment>
              ))}
            </View>
          </View>
        )}

        {/* Action items */}
        {actionItems.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>What to do</Text>
            <View style={[styles.card, styles.actionCard]}>
              {actionItems.map((action, i) => (
                <View key={i} style={styles.actionRow}>
                  <View style={styles.actionBullet} />
                  <Text style={styles.actionText}>{action}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Summary */}
        {bill.summary && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Summary</Text>
            <View style={styles.card}>
              <Text style={styles.summaryText}>{bill.summary}</Text>
            </View>
          </View>
        )}

        {/* Share button */}
        <View style={styles.section}>
          <AnimatedPressable onPress={handleShare} style={styles.shareButton}>
            <Share2 size={18} color={COLORS.primary} strokeWidth={2} />
            <Text style={styles.shareButtonText}>Share this result</Text>
          </AnimatedPressable>
        </View>

        {/* Footer disclaimer */}
        <View style={styles.footerDisclaimer}>
          <Text style={styles.footerDisclaimerText}>
            Explain My Bill provides informational estimates only. It is not financial, legal, or medical advice. Always confirm charges directly with your provider before taking action.
          </Text>
        </View>

        {/* Save prompt if not signed in */}
        {!user && (
          <View style={styles.section}>
            <View style={styles.savePromptCard}>
              <Text style={styles.savePromptTitle}>Save this bill</Text>
              <Text style={styles.savePromptSubtitle}>
                Create a free account to save your bills and track overpayments over time.
              </Text>
              <AnimatedPressable onPress={handleCreateAccount} style={styles.createAccountButton}>
                <Text style={styles.createAccountButtonText}>Create free account</Text>
              </AnimatedPressable>
            </View>
          </View>
        )}
      </Animated.ScrollView>
    </View>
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
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
    backgroundColor: COLORS.background,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    fontFamily: 'DMSans-Bold',
  },
  scrollContent: {
    gap: 0,
  },
  heroCard: {
    margin: 16,
    borderRadius: 20,
    padding: 24,
    backgroundColor: COLORS.primary,
    gap: 8,
    boxShadow: '0 4px 24px rgba(27, 43, 75, 0.3)',
  },
  heroLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.7)',
    fontFamily: 'DMSans-Medium',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroDisclaimer: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.6)',
    fontFamily: 'DMSans-Regular',
    lineHeight: 16,
  },
  heroAmount: {
    fontSize: 40,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'DMSans-Bold',
    letterSpacing: -1,
  },
  heroAmountSmall: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'DMSans-Bold',
  },
  heroMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  heroProvider: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.85)',
    fontFamily: 'DMSans-Regular',
  },
  heroBillTypeBadge: {
    backgroundColor: 'rgba(0,201,167,0.25)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  heroBillTypeText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.accent,
    fontFamily: 'DMSans-Medium',
  },
  section: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    fontFamily: 'DMSans-Bold',
    marginBottom: 10,
    letterSpacing: -0.2,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
    overflow: 'hidden',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.divider,
    marginHorizontal: 16,
  },
  lineItemRow: {
    padding: 16,
    gap: 8,
  },
  lineItemMain: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  lineItemLeft: {
    flex: 1,
    gap: 6,
  },
  lineItemName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    fontFamily: 'DMSans-Medium',
  },
  tagBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: 'DMSans-Medium',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  lineItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lineItemAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    fontFamily: 'DMSans-Bold',
  },
  lineItemExplanation: {
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: 10,
    padding: 12,
    marginTop: 4,
  },
  lineItemExplanationText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans-Regular',
    lineHeight: 20,
  },
  lineItemExplanationPrefix: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans-Regular',
    fontStyle: 'italic',
    lineHeight: 20,
  },
  actionCard: {
    borderLeftWidth: 3,
    borderLeftColor: COLORS.accent,
    padding: 16,
    gap: 12,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  actionBullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.accent,
    marginTop: 7,
    flexShrink: 0,
  },
  actionText: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    fontFamily: 'DMSans-Regular',
    lineHeight: 22,
  },
  summaryText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans-Regular',
    lineHeight: 23,
    padding: 16,
  },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  shareButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.primary,
    fontFamily: 'DMSans-Medium',
  },
  savePromptCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
  },
  savePromptTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    fontFamily: 'DMSans-Bold',
  },
  savePromptSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans-Regular',
    lineHeight: 20,
  },
  createAccountButton: {
    backgroundColor: COLORS.accent,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  createAccountButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'DMSans-Bold',
  },
  footerDisclaimer: {
    paddingHorizontal: 24,
    paddingBottom: 8,
  },
  footerDisclaimerText: {
    fontSize: 12,
    color: COLORS.textTertiary,
    fontFamily: 'DMSans-Regular',
    lineHeight: 18,
    textAlign: 'center',
  },
  skeletonHero: {
    margin: 16,
    height: 140,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceSecondary,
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
