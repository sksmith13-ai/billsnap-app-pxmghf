import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Camera, Image as ImageIcon, X } from 'lucide-react-native';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/utils/api';

type BillType = 'utility' | 'phone' | 'medical';

const BILL_TYPES: { key: BillType; label: string }[] = [
  { key: 'utility', label: 'Utility' },
  { key: 'phone', label: 'Phone' },
  { key: 'medical', label: 'Medical' },
];

export default function CameraScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [billType, setBillType] = useState<BillType>('utility');
  const [analyzing, setAnalyzing] = useState(false);
  const [statusText, setStatusText] = useState('');

  const handleClose = () => {
    console.log('[Camera] Close button pressed');
    router.back();
  };

  const handleBillTypeSelect = (type: BillType) => {
    console.log('[Camera] Bill type selected:', type);
    setBillType(type);
  };

  const processImage = async (uri: string) => {
    setAnalyzing(true);
    setStatusText('Reading your bill…');

    try {
      // Convert to base64
      console.log('[Camera] Converting image to base64');
      const base64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // Step 1: Get upload URL
      setStatusText('Uploading image…');
      console.log('[Camera] Requesting upload URL, bill_type:', billType);
      const uploadRes = await fetch(`${SUPABASE_URL}/functions/v1/get-upload-url`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ bill_type: billType, file_extension: 'jpg' }),
      });

      if (!uploadRes.ok) {
        const errText = await uploadRes.text();
        console.error('[Camera] get-upload-url failed:', uploadRes.status, errText);
        throw new Error(`Upload URL request failed: ${uploadRes.status}`);
      }

      const uploadData = await uploadRes.json();
      console.log('[Camera] Got upload URL response:', { bill_id: uploadData.bill_id });
      const { bill_id, upload_url } = uploadData;

      // Step 2: Upload image to signed URL
      setStatusText('Uploading image…');
      console.log('[Camera] Uploading image to signed URL');
      const imageBlob = await fetch(`data:image/jpeg;base64,${base64}`).then((r) => r.blob());
      const putRes = await fetch(upload_url, {
        method: 'PUT',
        headers: { 'Content-Type': 'image/jpeg' },
        body: imageBlob,
      });

      if (!putRes.ok) {
        const errText = await putRes.text();
        console.error('[Camera] Image upload PUT failed:', putRes.status, errText);
        throw new Error(`Image upload failed: ${putRes.status}`);
      }
      console.log('[Camera] Image uploaded successfully');

      // Step 3: Analyze bill
      setStatusText('Analyzing your bill…');
      console.log('[Camera] Calling analyze-bill, bill_id:', bill_id);
      const analyzeRes = await fetch(`${SUPABASE_URL}/functions/v1/analyze-bill`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ bill_id, image_base64: base64, bill_type: billType }),
      });

      if (!analyzeRes.ok) {
        const errText = await analyzeRes.text();
        console.error('[Camera] analyze-bill failed:', analyzeRes.status, errText);
        throw new Error(`Analysis failed: ${analyzeRes.status}`);
      }

      const analyzeData = await analyzeRes.json();
      console.log('[Camera] Analysis started:', analyzeData);

      // Navigate to processing
      router.replace(`/processing?bill_id=${bill_id}`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Something went wrong';
      console.error('[Camera] processImage error:', msg);
      setAnalyzing(false);
      setStatusText('');
      Alert.alert('Error', `Couldn't analyze your bill. ${msg}\n\nPlease try again.`);
    }
  };

  const handleTakePhoto = async () => {
    console.log('[Camera] Take photo button pressed');
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Camera permission needed',
        'Please allow camera access in Settings to take a photo of your bill.'
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsEditing: false,
    });
    if (!result.canceled && result.assets[0]) {
      console.log('[Camera] Photo taken:', result.assets[0].uri);
      await processImage(result.assets[0].uri);
    } else {
      console.log('[Camera] Photo capture cancelled');
    }
  };

  const handleUploadFromGallery = async () => {
    console.log('[Camera] Upload from gallery button pressed');
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Photo library permission needed',
        'Please allow photo library access in Settings to upload a bill.'
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsEditing: false,
    });
    if (!result.canceled && result.assets[0]) {
      console.log('[Camera] Gallery image selected:', result.assets[0].uri);
      await processImage(result.assets[0].uri);
    } else {
      console.log('[Camera] Gallery selection cancelled');
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <AnimatedPressable onPress={handleClose} style={styles.closeButton} accessibilityLabel="Close">
          <X size={22} color={COLORS.text} strokeWidth={2} />
        </AnimatedPressable>
        <Text style={styles.headerTitle}>Scan a Bill</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Bill type selector */}
      <View style={styles.typeSection}>
        <Text style={styles.typeLabel}>Bill type</Text>
        <View style={styles.typePills}>
          {BILL_TYPES.map((bt) => {
            const isSelected = billType === bt.key;
            return (
              <AnimatedPressable
                key={bt.key}
                onPress={() => handleBillTypeSelect(bt.key)}
                style={[styles.typePill, isSelected && styles.typePillSelected]}
              >
                <Text style={[styles.typePillText, isSelected && styles.typePillTextSelected]}>
                  {bt.label}
                </Text>
              </AnimatedPressable>
            );
          })}
        </View>
      </View>

      {/* Main content */}
      {analyzing ? (
        <View style={styles.analyzingContainer}>
          <View style={styles.analyzingCard}>
            <ActivityIndicator size="large" color={COLORS.accent} />
            <Text style={styles.analyzingText}>{statusText}</Text>
            <Text style={styles.analyzingSubtext}>
              This usually takes 10–20 seconds
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.actionsContainer}>
          <View style={styles.illustrationWrap}>
            <View style={styles.billIllustration}>
              <View style={styles.billLine} />
              <View style={[styles.billLine, { width: '70%' }]} />
              <View style={[styles.billLine, { width: '85%' }]} />
              <View style={[styles.billLine, { width: '50%' }]} />
              <View style={styles.billDivider} />
              <View style={[styles.billLine, { width: '60%' }]} />
            </View>
            <View style={styles.scanOverlay}>
              <View style={styles.scanCornerTL} />
              <View style={styles.scanCornerTR} />
              <View style={styles.scanCornerBL} />
              <View style={styles.scanCornerBR} />
            </View>
          </View>

          <Text style={styles.instructionText}>
            Take a clear photo of your bill or upload one from your gallery
          </Text>

          <View style={styles.buttons}>
            <AnimatedPressable onPress={handleTakePhoto} style={styles.primaryButton}>
              <Camera size={22} color="#FFFFFF" strokeWidth={2} />
              <Text style={styles.primaryButtonText}>Take Photo</Text>
            </AnimatedPressable>

            <AnimatedPressable onPress={handleUploadFromGallery} style={styles.secondaryButton}>
              <ImageIcon size={22} color={COLORS.primary} strokeWidth={2} />
              <Text style={styles.secondaryButtonText}>Upload from Gallery</Text>
            </AnimatedPressable>
          </View>
        </View>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  closeButton: {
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
  typeSection: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
    gap: 10,
  },
  typeLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    fontFamily: 'DMSans-Medium',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  typePills: {
    flexDirection: 'row',
    gap: 8,
  },
  typePill: {
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  typePillSelected: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  typePillText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    fontFamily: 'DMSans-Medium',
  },
  typePillTextSelected: {
    color: '#FFFFFF',
  },
  actionsContainer: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 32,
    alignItems: 'center',
    gap: 24,
  },
  illustrationWrap: {
    position: 'relative',
    marginBottom: 8,
  },
  billIllustration: {
    width: 200,
    height: 240,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
    justifyContent: 'center',
  },
  billLine: {
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.surfaceSecondary,
    width: '100%',
  },
  billDivider: {
    height: 1,
    backgroundColor: COLORS.divider,
    marginVertical: 4,
  },
  scanOverlay: {
    ...StyleSheet.absoluteFillObject,
    margin: -4,
  },
  scanCornerTL: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 24,
    height: 24,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderColor: COLORS.accent,
    borderTopLeftRadius: 4,
  },
  scanCornerTR: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 24,
    height: 24,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderColor: COLORS.accent,
    borderTopRightRadius: 4,
  },
  scanCornerBL: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: 24,
    height: 24,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderColor: COLORS.accent,
    borderBottomLeftRadius: 4,
  },
  scanCornerBR: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderColor: COLORS.accent,
    borderBottomRightRadius: 4,
  },
  instructionText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans-Regular',
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 280,
  },
  buttons: {
    alignSelf: 'stretch',
    gap: 12,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 14,
    boxShadow: '0 4px 16px rgba(27, 43, 75, 0.2)',
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'DMSans-Bold',
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    paddingVertical: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
    fontFamily: 'DMSans-Medium',
  },
  analyzingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  analyzingCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    gap: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
    alignSelf: 'stretch',
  },
  analyzingText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    fontFamily: 'DMSans-Bold',
    textAlign: 'center',
  },
  analyzingSubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans-Regular',
    textAlign: 'center',
  },
});
