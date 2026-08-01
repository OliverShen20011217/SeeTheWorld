import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Image,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Target = {
  id: number;
  name: string;
  chinese: string;
  scientific: string;
  confidence: number;
  box: { left: `${number}%`; top: `${number}%`; width: `${number}%`; height: `${number}%` };
  color: string;
};

const TARGETS: Target[] = [
  {
    id: 1,
    name: 'Asian Lady Beetle',
    chinese: '异色瓢虫',
    scientific: 'Harmonia axyridis',
    confidence: 94,
    box: { left: '28%', top: '29%', width: '35%', height: '18%' },
    color: '#62E789',
  },
  {
    id: 2,
    name: 'Seven-spotted Lady Beetle',
    chinese: '七星瓢虫',
    scientific: 'Coccinella septempunctata',
    confidence: 78,
    box: { left: '64%', top: '19%', width: '22%', height: '13%' },
    color: '#FFD45A',
  },
  {
    id: 3,
    name: 'Small Moth',
    chinese: '小型蛾类',
    scientific: 'Lepidoptera',
    confidence: 52,
    box: { left: '12%', top: '53%', width: '21%', height: '15%' },
    color: '#FF7777',
  },
];

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const COLLAPSED = 196;
const HALF = Math.round(SCREEN_HEIGHT * 0.46);
const FULL = Math.round(SCREEN_HEIGHT * 0.82);

function confidenceLabel(confidence: number) {
  if (confidence >= 90) return 'High confidence';
  if (confidence >= 60) return 'Possible match';
  return 'Low confidence';
}

function IconButton({ name, label, onPress }: { name: keyof typeof Ionicons.glyphMap; label: string; onPress?: () => void }) {
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
      <Ionicons name={name} size={21} color="#FFFFFF" />
    </Pressable>
  );
}

export default function CameraHome() {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [selected, setSelected] = useState(0);
  const [flash, setFlash] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [autoIdentify, setAutoIdentify] = useState(true);
  const [multiTarget, setMultiTarget] = useState(true);
  const [sheetHeight, setSheetHeight] = useState(COLLAPSED);
  const animatedHeight = useRef(new Animated.Value(COLLAPSED)).current;
  const target = TARGETS[selected];

  useEffect(() => {
    Animated.spring(animatedHeight, { toValue: sheetHeight, useNativeDriver: false, damping: 22 }).start();
  }, [animatedHeight, sheetHeight]);

  const snapSheet = (direction: number) => {
    const stops = [COLLAPSED, HALF, FULL];
    const current = stops.indexOf(sheetHeight);
    setSheetHeight(stops[Math.max(0, Math.min(stops.length - 1, current + direction))]);
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 8,
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dy < -35) snapSheet(1);
          if (gesture.dy > 35) snapSheet(-1);
          if (Math.abs(gesture.dx) > 55 && Math.abs(gesture.dx) > Math.abs(gesture.dy)) {
            const next = gesture.dx < 0 ? selected + 1 : selected - 1;
            setSelected((next + TARGETS.length) % TARGETS.length);
          }
        },
      }),
    [selected, sheetHeight],
  );

  const capture = async () => {
    try {
      const photo = await cameraRef.current?.takePictureAsync({ quality: 1 });
      if (photo?.uri) setCapturedUri(photo.uri);
    } catch {
      Alert.alert('无法拍照', '请确认相机权限后重试。');
    }
  };

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (!result.canceled) setCapturedUri(result.assets[0].uri);
  };

  if (!permission) return <View style={styles.permissionPage} />;

  if (!permission.granted) {
    return (
      <View style={styles.permissionPage}>
        <View style={styles.permissionMark}><Ionicons name="scan" size={42} color="#0E1712" /></View>
        <Text style={styles.permissionTitle}>Open. Point. Identify.</Text>
        <Text style={styles.permissionCopy}>允许访问相机，即可在设备端实时发现和识别昆虫。实时视频默认不会上传。</Text>
        <Pressable style={styles.primaryButton} onPress={requestPermission}><Text style={styles.primaryButtonText}>允许相机访问</Text></Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {capturedUri ? (
        <Image source={{ uri: capturedUri }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
      ) : (
        <CameraView ref={cameraRef} style={StyleSheet.absoluteFillObject} facing="back" enableTorch={flash} />
      )}
      <View style={styles.cameraTint} pointerEvents="none" />

      <SafeAreaView style={styles.topBar} edges={['top']}>
        <View>
          <Text style={styles.brand}>VIEWTHEWORLD</Text>
          <Text style={styles.brandSub}>INSECT CAMERA</Text>
        </View>
        <View style={styles.topActions}>
          <IconButton name="help-circle-outline" label="帮助" onPress={() => Alert.alert('识别提示', '靠近昆虫，保持镜头稳定，并确保光线充足。')} />
          <IconButton name={flash ? 'flash' : 'flash-outline'} label="手电筒" onPress={() => setFlash(!flash)} />
          <IconButton name="menu" label="菜单" onPress={() => setMenuVisible(true)} />
        </View>
      </SafeAreaView>

      {autoIdentify && TARGETS.slice(0, multiTarget ? 3 : 1).map((item, index) => (
        <Pressable
          key={item.id}
          onPress={() => setSelected(index)}
          style={[styles.targetBox, item.box, index === selected ? styles.targetActive : styles.targetSecondary]}
        >
          {index === selected && (
            <View style={[styles.targetLabel, { borderColor: item.color }]}>
              <View style={[styles.statusDot, { backgroundColor: item.color }]} />
              <Text numberOfLines={1} style={[styles.targetName, { color: item.color }]}>{item.name}</Text>
            </View>
          )}
        </Pressable>
      ))}

      {!autoIdentify && <View style={styles.scanHint}><Text style={styles.scanHintText}>Auto identification paused</Text></View>}

      <View style={[styles.cameraActions, { bottom: COLLAPSED + 22 }]}>
        <Pressable style={styles.actionItem} onPress={pickPhoto}>
          <View style={styles.actionCircle}><Ionicons name="images-outline" size={24} color="#fff" /></View>
          <Text style={styles.actionLabel}>Gallery</Text>
        </Pressable>
        <Pressable accessibilityLabel="拍照" style={styles.shutterOuter} onPress={capture}><View style={styles.shutterInner} /></Pressable>
        <Pressable style={styles.actionItem} onPress={() => setMenuVisible(true)}>
          <View style={styles.actionCircle}><Ionicons name="grid-outline" size={24} color="#fff" /></View>
          <Text style={styles.actionLabel}>Menu</Text>
        </Pressable>
      </View>

      <Animated.View style={[styles.sheet, { height: animatedHeight }]} {...panResponder.panHandlers}>
        <Pressable style={styles.handleArea} onPress={() => snapSheet(sheetHeight === COLLAPSED ? 1 : -1)}><View style={styles.handle} /></Pressable>
        <View style={styles.sheetHeader}>
          <View style={styles.thumbnails}>
            {TARGETS.slice(0, multiTarget ? 3 : 1).map((item, index) => (
              <Pressable key={item.id} onPress={() => setSelected(index)} style={[styles.thumbnail, index === selected && { borderColor: item.color }]}>
                <Ionicons name={index === 2 ? 'bug-outline' : 'bug'} size={18} color={index === selected ? item.color : '#829087'} />
              </Pressable>
            ))}
          </View>
          <Text style={styles.counter}>{selected + 1} / {multiTarget ? 3 : 1}</Text>
        </View>
        <Text style={styles.sheetName}>{target.name}</Text>
        <View style={styles.confidenceRow}>
          <View style={[styles.confidencePill, { backgroundColor: `${target.color}22` }]}>
            <Ionicons name={target.confidence >= 60 ? 'checkmark-circle' : 'alert-circle'} size={14} color={target.color} />
            <Text style={[styles.confidenceText, { color: target.color }]}>{target.confidence}% · {confidenceLabel(target.confidence)}</Text>
          </View>
          {sheetHeight === COLLAPSED && <Text style={styles.swipeHint}>Swipe up</Text>}
        </View>

        {sheetHeight > COLLAPSED && (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.detailContent}>
            <View style={styles.divider} />
            <Text style={styles.chineseName}>{target.chinese}</Text>
            <Text style={styles.scientificName}>{target.scientific}</Text>
            <View style={styles.infoGrid}>
              <View style={styles.infoCard}><Ionicons name="location-outline" size={18} color="#88E3AA" /><Text style={styles.infoLabel}>LOCAL STATUS</Text><Text style={styles.infoValue}>Common nearby</Text></View>
              <View style={styles.infoCard}><Ionicons name="shield-checkmark-outline" size={18} color="#88E3AA" /><Text style={styles.infoLabel}>SAFETY</Text><Text style={styles.infoValue}>Usually harmless</Text></View>
            </View>
            <Text style={styles.sectionTitle}>OTHER POSSIBILITIES</Text>
            <Text style={styles.candidate}>01  Seven-spotted Lady Beetle</Text>
            <Text style={styles.candidate}>02  Convergent Lady Beetle</Text>
            <View style={styles.buttonRow}>
              <Pressable style={[styles.saveButton, saved && styles.savedButton]} onPress={() => setSaved(!saved)}><Ionicons name={saved ? 'checkmark' : 'bookmark-outline'} size={18} color={saved ? '#0E1712' : '#fff'} /><Text style={[styles.saveText, saved && { color: '#0E1712' }]}>{saved ? 'Saved' : 'Save'}</Text></Pressable>
              <Pressable style={styles.noteButton} onPress={() => Alert.alert('Add note', 'V0.1 已验证笔记入口；数据持久化将在下一阶段接入。')}><Ionicons name="create-outline" size={18} color="#fff" /><Text style={styles.saveText}>Add Note</Text></Pressable>
            </View>
            {capturedUri && <Pressable style={styles.retake} onPress={() => setCapturedUri(null)}><Text style={styles.retakeText}>Return to live camera</Text></Pressable>}
          </ScrollView>
        )}
      </Animated.View>

      <Modal visible={menuVisible} transparent animationType="fade" onRequestClose={() => setMenuVisible(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setMenuVisible(false)}>
          <Pressable style={styles.menuPanel} onPress={(e) => e.stopPropagation()}>
            <View style={styles.menuTop}><Text style={styles.menuTitle}>Profile & Settings</Text><IconButton name="close" label="关闭" onPress={() => setMenuVisible(false)} /></View>
            <View style={styles.profileCard}><View style={styles.avatar}><Ionicons name="person" size={24} color="#0E1712" /></View><View><Text style={styles.profileName}>Guest explorer</Text><Text style={styles.profileMeta}>Local mode · 0 discoveries</Text></View></View>
            <SettingRow icon="scan-outline" title="Auto identification" value={autoIdentify} onChange={setAutoIdentify} />
            <SettingRow icon="copy-outline" title="Multi-target detection" value={multiTarget} onChange={setMultiTarget} />
            <SettingRow icon="battery-half-outline" title="Battery optimization" value={true} />
            <View style={styles.privacyCard}><Ionicons name="lock-closed-outline" size={20} color="#88E3AA" /><Text style={styles.privacyText}>实时视频仅在设备端分析，不会自动上传。</Text></View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function SettingRow({ icon, title, value, onChange }: { icon: keyof typeof Ionicons.glyphMap; title: string; value: boolean; onChange?: (value: boolean) => void }) {
  return <View style={styles.settingRow}><View style={styles.settingTitle}><Ionicons name={icon} size={20} color="#AAB8AF" /><Text style={styles.settingText}>{title}</Text></View><Switch value={value} onValueChange={onChange} disabled={!onChange} trackColor={{ false: '#303A34', true: '#4E9E69' }} thumbColor="#fff" /></View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0A0E0B' },
  cameraTint: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(4,10,6,0.08)' },
  topBar: { position: 'absolute', left: 20, right: 20, top: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { color: '#fff', fontSize: 15, fontWeight: '800', letterSpacing: 1.8 },
  brandSub: { color: '#9BAD9F', fontSize: 8, fontWeight: '700', letterSpacing: 2.4, marginTop: 3 },
  topActions: { flexDirection: 'row', gap: 8 },
  iconButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(15,24,18,0.68)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6, transform: [{ scale: 0.96 }] },
  targetBox: { position: 'absolute', borderRadius: 16 },
  targetActive: { borderWidth: 2, borderColor: '#F5FFF8', backgroundColor: 'rgba(99,231,137,0.03)' },
  targetSecondary: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.48)' },
  targetLabel: { position: 'absolute', left: -2, top: '100%', marginTop: 8, maxWidth: 220, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, borderWidth: 1, backgroundColor: 'rgba(10,16,12,0.88)' },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  targetName: { fontSize: 13, fontWeight: '700' },
  scanHint: { position: 'absolute', top: '46%', alignSelf: 'center', backgroundColor: 'rgba(8,14,10,.8)', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 18 },
  scanHintText: { color: '#D5DDD7', fontSize: 12 },
  cameraActions: { position: 'absolute', left: 35, right: 35, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actionItem: { alignItems: 'center', width: 70, gap: 5 },
  actionCircle: { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(12,19,14,.68)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,.15)' },
  actionLabel: { color: '#fff', fontSize: 10, fontWeight: '600' },
  shutterOuter: { width: 74, height: 74, borderRadius: 37, borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#111914', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, overflow: 'hidden', borderTopWidth: 1, borderColor: '#2A392F' },
  handleArea: { height: 28, justifyContent: 'center', alignItems: 'center' },
  handle: { width: 42, height: 4, borderRadius: 2, backgroundColor: '#536058' },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  thumbnails: { flexDirection: 'row', gap: 9 },
  thumbnail: { width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: '#39443D', backgroundColor: '#202A23', alignItems: 'center', justifyContent: 'center' },
  counter: { color: '#829087', fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  sheetName: { color: '#F4F8F5', fontSize: 23, fontWeight: '700', marginTop: 12, letterSpacing: -0.5 },
  confidenceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 9 },
  confidencePill: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 9, paddingVertical: 6, borderRadius: 9 },
  confidenceText: { fontSize: 12, fontWeight: '700' },
  swipeHint: { color: '#69766E', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1.2 },
  detailContent: { paddingBottom: 60 },
  divider: { height: 1, backgroundColor: '#273129', marginVertical: 18 },
  chineseName: { color: '#DCE5DE', fontSize: 18, fontWeight: '600' },
  scientificName: { color: '#7E8C83', fontSize: 13, fontStyle: 'italic', marginTop: 5 },
  infoGrid: { flexDirection: 'row', gap: 10, marginTop: 20 },
  infoCard: { flex: 1, minHeight: 92, padding: 13, borderRadius: 15, backgroundColor: '#19231C', borderWidth: 1, borderColor: '#29372E' },
  infoLabel: { color: '#708077', fontSize: 8, fontWeight: '800', letterSpacing: 1.2, marginTop: 8 },
  infoValue: { color: '#E8EEE9', fontSize: 12, fontWeight: '600', marginTop: 3 },
  sectionTitle: { color: '#708077', fontSize: 9, fontWeight: '800', letterSpacing: 1.5, marginTop: 24, marginBottom: 11 },
  candidate: { color: '#C8D2CB', fontSize: 13, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#222C25' },
  buttonRow: { flexDirection: 'row', gap: 10, marginTop: 20 },
  saveButton: { flex: 1, height: 48, borderRadius: 14, borderWidth: 1, borderColor: '#3B4A40', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  savedButton: { backgroundColor: '#88E3AA', borderColor: '#88E3AA' },
  noteButton: { flex: 1, height: 48, borderRadius: 14, backgroundColor: '#26342B', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  retake: { alignItems: 'center', padding: 18 },
  retakeText: { color: '#88E3AA', fontWeight: '700' },
  permissionPage: { flex: 1, backgroundColor: '#0F1712', alignItems: 'center', justifyContent: 'center', padding: 34 },
  permissionMark: { width: 78, height: 78, borderRadius: 24, backgroundColor: '#88E3AA', alignItems: 'center', justifyContent: 'center', marginBottom: 28 },
  permissionTitle: { color: '#fff', fontSize: 28, fontWeight: '800', textAlign: 'center' },
  permissionCopy: { color: '#97A39B', fontSize: 14, lineHeight: 22, textAlign: 'center', marginTop: 13, maxWidth: 340 },
  primaryButton: { backgroundColor: '#88E3AA', borderRadius: 14, paddingHorizontal: 28, paddingVertical: 15, marginTop: 28 },
  primaryButtonText: { color: '#0E1712', fontWeight: '800' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,.62)', justifyContent: 'flex-end' },
  menuPanel: { backgroundColor: '#121A15', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingBottom: 42 },
  menuTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  menuTitle: { color: '#fff', fontSize: 22, fontWeight: '700' },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: '#1B251E', borderRadius: 16, padding: 14, marginVertical: 18 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#88E3AA', alignItems: 'center', justifyContent: 'center' },
  profileName: { color: '#fff', fontSize: 15, fontWeight: '700' },
  profileMeta: { color: '#7E8C83', fontSize: 11, marginTop: 3 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: '#263029' },
  settingTitle: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  settingText: { color: '#DCE5DE', fontSize: 14 },
  privacyCard: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 20, padding: 14, backgroundColor: '#18241C', borderRadius: 14 },
  privacyText: { color: '#9FADA3', fontSize: 12, lineHeight: 18, flex: 1 },
});
