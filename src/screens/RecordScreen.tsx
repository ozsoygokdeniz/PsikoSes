import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Alert,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import RNFS from 'react-native-fs';
import {Audio} from 'expo-av';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {RootStackParamList} from '../types/navigationTypes';

const PRIMARY = '#fd3436';
const BACKGROUND = '#000000';
const TEXT = '#777069';
const SURFACE = '#edebe8';

export type RecordScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'Record'
>;

const RecordScreen: React.FC<RecordScreenProps> = ({navigation}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordTime, setRecordTime] = useState('00:00');
  const [recordSecs, setRecordSecs] = useState(0);
  const lastRecordedPathRef = useRef<string | null>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);

  useEffect(() => {
    // Kayıt süresini manuel sayaçla güncelle
    let interval: NodeJS.Timer | null = null;
    if (isRecording) {
      const startTime = Date.now() - recordSecs;
      interval = setInterval(() => {
        const elapsed = Date.now() - startTime;
        setRecordSecs(elapsed);
        const totalSeconds = Math.floor(elapsed / 1000);
        const minutes = Math.floor(totalSeconds / 60)
          .toString()
          .padStart(2, '0');
        const seconds = (totalSeconds % 60).toString().padStart(2, '0');
        setRecordTime(`${minutes}:${seconds}`);
      }, 500);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [isRecording, recordSecs]);

  const requestPermissions = useCallback(async () => {
    if (Platform.OS !== 'android') {
      return true;
    }

    try {
      const result = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        // Android 13+ medya okuma izni
        PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO,
      ]);

      const recordGranted =
        result[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] ===
        PermissionsAndroid.RESULTS.GRANTED;

      const readGranted =
        result[PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO] ===
          PermissionsAndroid.RESULTS.GRANTED ||
        result[PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO] ===
          PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;

      if (!recordGranted) {
        Alert.alert(
          'İzin gerekli',
          'PsikoSes, kayıt alabilmek için mikrofon iznine ihtiyaç duyuyor.',
        );
        return false;
      }

      // READ_MEDIA_AUDIO isteğe bağlı, reddedilse bile kayda devam edebiliriz
      if (!readGranted) {
        console.log('READ_MEDIA_AUDIO izni verilmedi, dahili klasör kullanılacak.');
      }

      return true;
    } catch (e) {
      console.warn('İzin hatası', e);
      return false;
    }
  }, []);

  const getRecordPath = useCallback(async () => {
    const dir = RNFS.DocumentDirectoryPath;
    const filePath = `${dir}/psikosess_record_${Date.now()}.m4a`;
    return filePath;
  }, []);

  const handleStartRecording = useCallback(async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) {
      return;
    }

    try {
      // Expo AV için ses modu ayarı
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        interruptionModeAndroid: Audio.INTERRUPTION_MODE_ANDROID_DO_NOT_MIX,
        shouldDuckAndroid: true,
      });

      const {recording} = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );

      recordingRef.current = recording;
      setIsRecording(true);
    } catch (error) {
      console.error('Kayıt başlatılamadı', error);
      Alert.alert('Hata', 'Kayıt başlatılırken bir hata oluştu.');
    }
  }, [requestPermissions]);

  const handleStopRecording = useCallback(async () => {
    try {
      if (!recordingRef.current) {
        return;
      }

      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      console.log('Kayıt durduruldu:', uri);

      setIsRecording(false);

      if (uri) {
        // Kaydı uygulama klasörüne kopyala ve TrackPlayer için yolu sakla
        const targetPath = await getRecordPath();
        await RNFS.copyFile(uri.replace('file://', ''), targetPath);
        lastRecordedPathRef.current = targetPath;
      }

      recordingRef.current = null;
    } catch (error) {
      console.error('Kayıt durdurulamadı', error);
      Alert.alert('Hata', 'Kayıt durdurulurken bir hata oluştu.');
    }
  }, [getRecordPath]);

  const handleCancel = useCallback(async () => {
    try {
      if (isRecording && recordingRef.current) {
        await recordingRef.current.stopAndUnloadAsync();
      }
      recordingRef.current = null;
      setIsRecording(false);
      setRecordSecs(0);
      setRecordTime('00:00');

      if (lastRecordedPathRef.current) {
        const path = lastRecordedPathRef.current;
        lastRecordedPathRef.current = null;
        const exists = await RNFS.exists(path);
        if (exists) {
          await RNFS.unlink(path);
        }
      }
    } catch (error) {
      console.error('İptal sırasında hata', error);
    }
  }, [isRecording]);

  const handleGoToLoopScreen = useCallback(() => {
    if (!lastRecordedPathRef.current) {
      Alert.alert('Kayıt yok', 'Önce bir kayıt oluşturmanız gerekiyor.');
      return;
    }

    navigation.navigate('Player', {
      filePath: lastRecordedPathRef.current,
      durationMs: recordSecs,
    });
  }, [navigation, recordSecs]);

  const toggleRecording = useCallback(() => {
    if (isRecording) {
      handleStopRecording();
    } else {
      handleStartRecording();
    }
  }, [handleStartRecording, handleStopRecording, isRecording]);

  return (
    <View style={styles.container}>
      {/* Sayaç */}
      <View style={styles.timerContainer}>
        <Text style={styles.timerText}>{recordTime}</Text>
      </View>

      {/* Dev mikrofon / stop butonu */}
      <View style={styles.centerContainer}>
        <TouchableOpacity
          style={[styles.micButton, isRecording && styles.micButtonActive]}
          onPress={toggleRecording}
          activeOpacity={0.8}>
          <Icon
            name={isRecording ? 'stop' : 'microphone'}
            size={72}
            color={BACKGROUND}
          />
        </TouchableOpacity>
      </View>

      {/* Alt aksiyon butonları */}
      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.secondaryButton} onPress={handleCancel}>
          <Text style={styles.secondaryButtonText}>İptal</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={handleGoToLoopScreen}>
          <Text style={styles.secondaryButtonText}>Liste</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BACKGROUND,
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  timerContainer: {
    alignItems: 'center',
    marginTop: 16,
  },
  timerText: {
    fontSize: 32,
    fontWeight: '600',
    color: SURFACE,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  micButton: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: PRIMARY,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 10,
    shadowColor: PRIMARY,
    shadowOpacity: 0.6,
    shadowOffset: {width: 0, height: 10},
    shadowRadius: 20,
  },
  micButtonActive: {
    backgroundColor: SURFACE,
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  secondaryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: '#151515',
    borderWidth: 1,
    borderColor: TEXT,
  },
  secondaryButtonText: {
    color: TEXT,
    fontSize: 16,
    fontWeight: '500',
  },
});

export default RecordScreen;
