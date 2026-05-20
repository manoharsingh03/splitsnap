import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withTiming, withSequence } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Radius, Typography } from '../src/constants/theme';
import { ocrApi, billsApi } from '../src/services/api';
import { useBillStore } from '../src/store';

export default function ScanScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [flash, setFlash] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [processingMsg, setProcessingMsg] = useState('');
  const cameraRef = useRef<CameraView>(null);
  const setBill = useBillStore((s) => s.setBill);
  const scanLineY = useSharedValue(0);

  useEffect(() => {
    if (mode === 'gallery') pickFromGallery();
    else if (!permission?.granted) requestPermission();
  }, [mode]);

  useEffect(() => {
    scanLineY.value = withRepeat(withTiming(1, { duration: 2000 }), -1, true);
  }, []);

  const scanLineStyle = useAnimatedStyle(() => ({
    top: `${scanLineY.value * 80 + 10}%`,
  }));

  const processImage = async (uri: string) => {
    setProcessing(true);
    setProcessingMsg('Reading your bill…');
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      // Optimize image
      setProcessingMsg('Enhancing image…');
      const optimized = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: 1600 } }],
        { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG }
      );

      setProcessingMsg('Extracting items…');
      const formData = new FormData();
      formData.append('bill', {
        uri: optimized.uri,
        name: 'bill.jpg',
        type: 'image/jpeg',
      } as any);

      const res: any = await ocrApi.processImage(formData);
      const ocr = res.ocr_result;

      setProcessingMsg('Building your bill…');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      setBill({
        merchant_name: ocr.merchant_name || '',
        subtotal: ocr.subtotal || 0,
        tax: ocr.tax || 0,
        service_charge: ocr.service_charge || 0,
        discount: ocr.discount || 0,
        total: ocr.total || 0,
        image_url: res.image_url,
        items: ocr.items || [],
        ocr_confidence: ocr.confidence || 0,
      });

      router.replace('/bill-review');
    } catch (err: any) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Scan Failed', err.message || 'Could not read bill. Please try again or enter manually.');
      setProcessing(false);
    }
  };

  const takePicture = async () => {
    if (!cameraRef.current) return;
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.9 });
      if (photo?.uri) processImage(photo.uri);
    } catch (err) {
      Alert.alert('Error', 'Failed to capture photo');
    }
  };

  const pickFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
      allowsEditing: true,
    });
    if (!result.canceled && result.assets[0]) {
      processImage(result.assets[0].uri);
    } else if (mode === 'gallery') {
      router.back();
    }
  };

  if (processing) {
    return (
      <View style={styles.processingScreen}>
        <Animated.View entering={FadeIn} style={styles.processingCard}>
          <View style={styles.aiIconWrap}>
            <LinearGradient colors={[Colors.blue, '#1D4ED8']} style={styles.aiIcon}>
              <Text style={{ fontSize: 36 }}>⚡</Text>
            </LinearGradient>
          </View>
          <Text style={[Typography.h2, { marginTop: Spacing.xl, textAlign: 'center' }]}>{processingMsg}</Text>
          <Text style={[Typography.caption, { marginTop: Spacing.sm, textAlign: 'center' }]}>AI-powered OCR at work</Text>
          <View style={styles.dotsRow}>
            {[0, 1, 2].map(i => <LoadingDot key={i} delay={i * 200} />)}
          </View>
        </Animated.View>
      </View>
    );
  }

  if (!permission?.granted) {
    return (
      <SafeAreaView style={styles.permScreen}>
        <Ionicons name="camera-outline" size={64} color={Colors.blue} />
        <Text style={[Typography.h2, { marginTop: Spacing.xl, textAlign: 'center' }]}>Camera Access Needed</Text>
        <Text style={[Typography.caption, { textAlign: 'center', marginTop: Spacing.sm, marginBottom: Spacing.xl }]}>
          SplitSnap needs camera to scan bills
        </Text>
        <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
          <Text style={{ fontFamily: 'SpaceGrotesk_700Bold', color: '#fff', fontSize: 16 }}>Grant Permission</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: Spacing.lg }}>
          <Text style={{ color: Colors.textSecondary }}>Go back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView ref={cameraRef} style={{ flex: 1 }} flash={flash ? 'on' : 'off'}>
        {/* Top bar */}
        <SafeAreaView>
          <View style={styles.topBar}>
            <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={[Typography.bodyBold, { color: '#fff' }]}>Scan Bill</Text>
            <TouchableOpacity onPress={() => setFlash(f => !f)} style={styles.iconBtn}>
              <Ionicons name={flash ? 'flash' : 'flash-off'} size={24} color={flash ? Colors.amber : '#fff'} />
            </TouchableOpacity>
          </View>
        </SafeAreaView>

        {/* Scan frame */}
        <View style={styles.scanFrame}>
          <View style={styles.frameCorner} />
          <View style={[styles.frameCorner, { right: 0, borderLeftWidth: 3, borderRightWidth: 0 }]} />
          <View style={[styles.frameCorner, { bottom: 0, borderTopWidth: 0, borderBottomWidth: 3 }]} />
          <View style={[styles.frameCorner, { bottom: 0, right: 0, borderTopWidth: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderRightWidth: 0 }]} />
          <Animated.View style={[styles.scanLine, scanLineStyle]} />
        </View>

        <Text style={styles.hint}>Align bill within frame · Keep steady</Text>

        {/* Bottom controls */}
        <View style={styles.bottomBar}>
          <TouchableOpacity style={styles.galleryBtn} onPress={pickFromGallery}>
            <Ionicons name="image-outline" size={26} color="#fff" />
            <Text style={{ color: '#fff', fontSize: 11, marginTop: 4 }}>Gallery</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.captureBtn} onPress={takePicture}>
            <LinearGradient colors={[Colors.blue, '#1D4ED8']} style={styles.captureBtnInner}>
              <Ionicons name="camera" size={32} color="#fff" />
            </LinearGradient>
          </TouchableOpacity>

          <View style={{ width: 64 }} />
        </View>
      </CameraView>
    </View>
  );
}

function LoadingDot({ delay }: { delay: number }) {
  const opacity = useSharedValue(0.3);
  useEffect(() => {
    opacity.value = withRepeat(withSequence(
      withTiming(1, { duration: 400 }),
      withTiming(0.3, { duration: 400 }),
    ), -1);
  }, []);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[styles.dot, style, { animationDelay: `${delay}ms` }]} />;
}

const styles = StyleSheet.create({
  processingScreen: { flex: 1, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  processingCard: { alignItems: 'center', maxWidth: 300 },
  aiIconWrap: { width: 100, height: 100, borderRadius: 28, overflow: 'hidden' },
  aiIcon: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dotsRow: { flexDirection: 'row', gap: 8, marginTop: Spacing.xl },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.blue },
  permScreen: { flex: 1, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  permBtn: { backgroundColor: Colors.blue, borderRadius: Radius.xl, paddingHorizontal: 32, paddingVertical: 16 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  scanFrame: {
    marginHorizontal: 40, height: 300, marginTop: 40,
    position: 'relative', alignSelf: 'stretch',
  },
  frameCorner: {
    position: 'absolute', width: 30, height: 30,
    borderColor: Colors.blue, borderWidth: 0,
    borderTopWidth: 3, borderRightWidth: 3,
  },
  scanLine: {
    position: 'absolute', left: 0, right: 0, height: 2,
    backgroundColor: Colors.blue, opacity: 0.8,
    shadowColor: Colors.blue, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 1, shadowRadius: 8,
  },
  hint: { color: 'rgba(255,255,255,0.6)', textAlign: 'center', marginTop: Spacing.xl, fontSize: 13 },
  bottomBar: {
    position: 'absolute', bottom: 50, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 48,
  },
  galleryBtn: { alignItems: 'center', gap: 4 },
  captureBtn: { width: 76, height: 76, borderRadius: 38, padding: 3, backgroundColor: 'rgba(255,255,255,0.2)' },
  captureBtnInner: { flex: 1, borderRadius: 35, alignItems: 'center', justifyContent: 'center' },
});
