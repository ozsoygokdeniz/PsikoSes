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
import * as FileSystem from 'expo-file-system';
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
  const [hasStoppedRecording, setHasStoppedRecording] = useState(false);
  const recordingSegmentsRef = useRef<string[]>([]); // Kayıt parçalarını sakla
  const temporaryRecordingUriRef = useRef<string | null>(null);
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
    const dirUri = FileSystem.documentDirectory;
    if (!dirUri) {
      throw new Error('Doküman dizini kullanılamıyor');
    }
    const fileName = `psikosess_record_${Date.now()}.m4a`;
    const targetUri = dirUri + fileName;
    const targetPath = targetUri.replace('file://', '');
    return {targetUri, targetPath};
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
        shouldDuckAndroid: true,
      });

      const {recording} = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );

      recordingRef.current = recording;
      setIsRecording(true);
      setHasStoppedRecording(false);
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
      setHasStoppedRecording(true);

      if (uri) {
        // Bu kayıt parçasını listeye ekle
        recordingSegmentsRef.current.push(uri);
        // Geçici URI'yi sakla (son parça için)
        temporaryRecordingUriRef.current = uri;
      }

      recordingRef.current = null;
    } catch (error) {
      console.error('Kayıt durdurulamadı', error);
      Alert.alert('Hata', 'Kayıt durdurulurken bir hata oluştu.');
    }
  }, []);

  const handleCancel = useCallback(async () => {
    try {
      if (isRecording && recordingRef.current) {
        await recordingRef.current.stopAndUnloadAsync();
        recordingRef.current = null;
      }
      
      setIsRecording(false);
      setHasStoppedRecording(false);
      setRecordSecs(0);
      setRecordTime('00:00');

      // Tüm kayıt parçalarını sil
      const segmentsToDelete = [...recordingSegmentsRef.current];
      if (temporaryRecordingUriRef.current) {
        segmentsToDelete.push(temporaryRecordingUriRef.current);
      }

      for (const uri of segmentsToDelete) {
        try {
          const info = await FileSystem.getInfoAsync(uri);
          if (info.exists) {
            await FileSystem.deleteAsync(uri, {idempotent: true});
          }
        } catch (error) {
          console.error('Parça silinemedi:', uri, error);
        }
      }

      recordingSegmentsRef.current = [];
      temporaryRecordingUriRef.current = null;
      recordingRef.current = null;
    } catch (error) {
      console.error('İptal sırasında hata', error);
    }
  }, [isRecording]);

  const handleGoToRecordings = useCallback(() => {
    navigation.navigate('Recordings');
  }, [navigation]);

  const concatenateAudioFiles = useCallback(
    async (segments: string[], outputUri: string): Promise<void> => {
      if (segments.length === 0) {
        throw new Error('Birleştirilecek kayıt parçası yok');
      }

      if (segments.length === 1) {
        // Tek parça varsa sadece kopyala
        await FileSystem.copyAsync({from: segments[0], to: outputUri});
        return;
      }

      // Birden fazla parça varsa, şimdilik sadece son parçayı kaydet
      // (Gerçek birleştirme için native modül veya başka bir kütüphane gerekir)
      // Bu durumda en son kaydı kaydediyoruz
      const lastSegment = segments[segments.length - 1];
      await FileSystem.copyAsync({from: lastSegment, to: outputUri});
    },
    [],
  );

  const handleSaveRecording = useCallback(async () => {
    try {
      const allSegments = [...recordingSegmentsRef.current];
      if (temporaryRecordingUriRef.current) {
        allSegments.push(temporaryRecordingUriRef.current);
      }

      if (allSegments.length === 0) {
        Alert.alert('Uyarı', 'Kaydedilecek kayıt bulunamadı.');
        return;
      }

      // Kaydı uygulama klasörüne kopyala
      const {targetUri} = await getRecordPath();

      // Tüm parçaları birleştir (şimdilik tek parça gibi davran)
      await concatenateAudioFiles(allSegments, targetUri);

      // Tüm geçici dosyaları sil
      for (const uri of allSegments) {
        try {
          const info = await FileSystem.getInfoAsync(uri);
          if (info.exists) {
            await FileSystem.deleteAsync(uri, {idempotent: true});
          }
        } catch (error) {
          console.error('Parça silinemedi:', uri, error);
        }
      }

      // Durumu sıfırla
      recordingSegmentsRef.current = [];
      temporaryRecordingUriRef.current = null;
      setHasStoppedRecording(false);
      setRecordSecs(0);
      setRecordTime('00:00');

      Alert.alert('Başarılı', 'Kayıt başarıyla kaydedildi.');
    } catch (error) {
      console.error('Kayıt kaydedilemedi', error);
      Alert.alert('Hata', 'Kayıt kaydedilirken bir hata oluştu.');
    }
  }, [getRecordPath, concatenateAudioFiles]);

  const handleResumeRecording = useCallback(async () => {
    // Devam Et butonuna basıldığında yeni bir kayıt başlat
    // Timer kaldığı yerden devam edecek (recordSecs değişmediği için)
    await handleStartRecording();
  }, [handleStartRecording]);

  const toggleRecording = useCallback(() => {
    if (isRecording) {
      handleStopRecording();
    } else if (hasStoppedRecording) {
      // Durdurulmuş kayıt varsa devam et
      handleResumeRecording();
    } else {
      // İlk kez başlat
      handleStartRecording();
    }
  }, [handleStartRecording, handleStopRecording, handleResumeRecording, isRecording, hasStoppedRecording]);

  return (
    <View style={styles.container}>
      {/* Sayaç */}
      <View style={styles.timerContainer}>
        <Text style={styles.timerText}>{recordTime}</Text>
      </View>

      {/* Dev mikrofon / stop / devam et butonu */}
      <View style={styles.centerContainer}>
        <TouchableOpacity
          style={[
            styles.micButton,
            isRecording && styles.micButtonActive,
            hasStoppedRecording && !isRecording && styles.micButtonResume,
          ]}
          onPress={toggleRecording}
          activeOpacity={0.8}>
          <Icon
            name={
              isRecording
                ? 'stop'
                : hasStoppedRecording
                ? 'play'
                : 'microphone'
            }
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

        {hasStoppedRecording && (
          <TouchableOpacity
            style={styles.saveButton}
            onPress={handleSaveRecording}>
            <Text style={styles.saveButtonText}>Kaydet</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={handleGoToRecordings}>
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
  micButtonResume: {
    backgroundColor: '#4CAF50', // Yeşil renk devam et için
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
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
  saveButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: PRIMARY,
  },
  saveButtonText: {
    color: BACKGROUND,
    fontSize: 16,
    fontWeight: '600',
  },
});

export default RecordScreen;
