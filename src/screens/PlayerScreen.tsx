import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Alert, FlatList, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import TrackPlayer, {
  AppKilledPlaybackBehavior,
  Capability,
  Event,
  RepeatMode,
  State,
  usePlaybackState,
} from 'react-native-track-player';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {RootStackParamList} from '../types/navigationTypes';

const PRIMARY = '#fd3436';
const BACKGROUND = '#000000';
const TEXT = '#777069';
const SURFACE = '#edebe8';

export type PlayerScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'Player'
>;

const MIN_TOTAL_MINUTES = 30;
const ITEM_HEIGHT = 40;
const HOURS = Array.from({length: 24}, (_, i) => i);
const MINUTES = Array.from({length: 60}, (_, i) => i);

type NumberWheelPickerProps = {
  data: number[];
  value: number;
  onChange: (value: number) => void;
};

const NumberWheelPicker: React.FC<NumberWheelPickerProps> = ({
  data,
  value,
  onChange,
}) => {
  const listRef = useRef<FlatList<number> | null>(null);

  useEffect(() => {
    const index = data.indexOf(value);
    if (index >= 0) {
      listRef.current?.scrollToIndex({index, animated: false});
    }
  }, [data, value]);

  const handleMomentumEnd = (e: any) => {
    const offsetY = e.nativeEvent.contentOffset.y;
    const index = Math.round(offsetY / ITEM_HEIGHT);
    const clamped = Math.max(0, Math.min(index, data.length - 1));
    const newValue = data[clamped];
    if (newValue !== value) {
      onChange(newValue);
    }
  };

  const renderItem = ({item}: {item: number}) => {
    const isSelected = item === value;
    return (
      <View style={[styles.wheelItem, isSelected && styles.wheelItemSelected]}>
        <Text
          style={[
            styles.wheelItemText,
            isSelected && styles.wheelItemTextSelected,
          ]}>
          {item.toString().padStart(2, '0')}
        </Text>
      </View>
    );
  };

  return (
    <FlatList
      ref={listRef}
      data={data}
      keyExtractor={item => String(item)}
      renderItem={renderItem}
      showsVerticalScrollIndicator={false}
      snapToInterval={ITEM_HEIGHT}
      decelerationRate="fast"
      getItemLayout={(_, index) => ({
        length: ITEM_HEIGHT,
        offset: ITEM_HEIGHT * index,
        index,
      })}
      onMomentumScrollEnd={handleMomentumEnd}
      contentContainerStyle={styles.wheelListContent}
    />
  );
};

const PlayerScreen: React.FC<PlayerScreenProps> = ({route}) => {
  const {filePath} = route.params;
  const [hours, setHours] = useState<number>(0);
  const [minutes, setMinutes] = useState<number>(30);
  const [isLooping, setIsLooping] = useState(false);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const playbackState = usePlaybackState();

  useEffect(() => {
    const setup = async () => {
      try {
        await TrackPlayer.setupPlayer();

        await TrackPlayer.updateOptions({
          android: {
            appKilledPlaybackBehavior:
              AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification,
          },
          capabilities: [
            Capability.Play,
            Capability.Pause,
            Capability.Stop,
          ],
          compactCapabilities: [Capability.Play, Capability.Pause],
        });

        await TrackPlayer.reset();
        await TrackPlayer.add({
          id: 'psikoses-record',
          url: 'file://' + filePath,
          title: 'PsikoSes Kaydı',
          artist: 'PsikoSes',
        });
      } catch (error) {
        console.error('TrackPlayer setup hatası', error);
        Alert.alert('Hata', 'Oynatıcı hazırlanırken bir hata oluştu.');
      }
    };

    setup();

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current as any);
      }
      TrackPlayer.stop();
      TrackPlayer.reset();
    };
  }, [filePath]);

  const startLoop = useCallback(async () => {
    try {
      const totalMinutes = hours * 60 + minutes;
      if (totalMinutes < MIN_TOTAL_MINUTES) {
        Alert.alert('Süre çok kısa', 'Minimum süre 30 dakika olmalı.');
        return;
      }

      await TrackPlayer.setRepeatMode(RepeatMode.Track);
      await TrackPlayer.play();
      setIsLooping(true);
      const totalMs = totalMinutes * 60 * 1000;
      const endAt = Date.now() + totalMs;
      setRemainingMs(totalMs);

        if (timerRef.current) {
          clearInterval(timerRef.current as any);
        }

        timerRef.current = setInterval(() => {
          const remaining = endAt - Date.now();
          if (remaining <= 0) {
            if (timerRef.current) {
              clearInterval(timerRef.current as unknown as number);
            }
            setRemainingMs(0);
            setIsLooping(false);
            TrackPlayer.stop();
            TrackPlayer.setRepeatMode(RepeatMode.Off);
          } else {
            setRemainingMs(remaining);
          }
        }, 1000) as any;
      } catch (error) {
        console.error('Loop başlatılamadı', error);
        Alert.alert('Hata', 'Loop başlatılırken bir hata oluştu.');
      }
    },
    [hours, minutes],
  );

  const stopLoop = useCallback(async () => {
    try {
      if (timerRef.current) {
        clearInterval(timerRef.current as any);
      }
      setIsLooping(false);
      setRemainingMs(null);
      await TrackPlayer.setRepeatMode(RepeatMode.Off);
      await TrackPlayer.stop();
    } catch (error) {
      console.error('Loop durdurulamadı', error);
    }
  }, []);

  const formattedRemaining = React.useMemo(() => {
    if (remainingMs == null) {
      return '--:--';
    }
    const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
    const minutes = Math.floor(totalSeconds / 60)
      .toString()
      .padStart(2, '0');
    const seconds = (totalSeconds % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  }, [remainingMs]);

  const isPlaying = playbackState === State.Playing;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Süreli Döngü</Text>
      <Text style={styles.subtitle}>Kaydınız seçtiğiniz süre boyunca loop edilir.</Text>

      <View style={styles.durationContainer}>
        <Text style={styles.durationLabel}>Süre seç</Text>
        <View style={styles.wheelsRow}>
          <View style={styles.wheelColumn}>
            <NumberWheelPicker data={HOURS} value={hours} onChange={setHours} />
            <Text style={styles.wheelUnit}>saat</Text>
          </View>
          <View style={styles.wheelColumn}>
            <NumberWheelPicker
              data={MINUTES}
              value={minutes}
              onChange={setMinutes}
            />
            <Text style={styles.wheelUnit}>dakika</Text>
          </View>
        </View>
        <Text style={styles.selectedDurationText}>
          Seçilen süre: {hours} sa {minutes.toString().padStart(2, '0')} dk
        </Text>
        <Text style={styles.helperText}>Minimum 30 dakika</Text>
      </View>

      <View style={styles.loopInfoContainer}>
        <Text style={styles.loopLabel}>Kalan süre</Text>
        <Text style={styles.loopTimer}>{formattedRemaining}</Text>
      </View>

      <View style={styles.controlsContainer}>
        <TouchableOpacity
          style={[styles.primaryButton, isLooping && styles.primaryButtonActive]}
          onPress={startLoop}>
          <Icon
            name={isLooping ? 'repeat' : 'play-circle-outline'}
            size={32}
            color={BACKGROUND}
          />
          <Text style={styles.primaryButtonText}>
            {isLooping ? 'Yeniden Başlat' : 'Loop Başlat'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.secondaryButton, !isPlaying && styles.secondaryButtonDisabled]}
          onPress={stopLoop}
          disabled={!isPlaying && !isLooping}>
          <Text style={styles.secondaryButtonText}>Durdur</Text>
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
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: SURFACE,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: TEXT,
    marginBottom: 24,
  },
  durationContainer: {
    marginBottom: 24,
  },
  durationLabel: {
    color: TEXT,
    fontSize: 14,
    marginBottom: 8,
  },
  wheelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    marginBottom: 12,
  },
  wheelColumn: {
    alignItems: 'center',
    height: ITEM_HEIGHT * 5,
    width: 80,
    overflow: 'hidden',
  },
  wheelUnit: {
    marginTop: 4,
    color: TEXT,
    fontSize: 12,
  },
  wheelListContent: {
    paddingVertical: ITEM_HEIGHT * 2,
  },
  wheelItem: {
    height: ITEM_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  wheelItemSelected: {},
  wheelItemText: {
    color: TEXT,
    fontSize: 18,
  },
  wheelItemTextSelected: {
    color: SURFACE,
    fontSize: 20,
    fontWeight: '700',
  },
  selectedDurationText: {
    color: SURFACE,
    fontSize: 14,
  },
  helperText: {
    color: TEXT,
    fontSize: 12,
    marginTop: 4,
  },
  loopInfoContainer: {
    marginTop: 8,
    marginBottom: 32,
  },
  loopLabel: {
    color: TEXT,
    fontSize: 14,
  },
  loopTimer: {
    fontSize: 32,
    fontWeight: '700',
    color: SURFACE,
    marginTop: 4,
  },
  controlsContainer: {
    marginTop: 'auto',
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: PRIMARY,
    marginBottom: 16,
  },
  primaryButtonActive: {
    backgroundColor: SURFACE,
  },
  primaryButtonText: {
    color: BACKGROUND,
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  secondaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: TEXT,
  },
  secondaryButtonDisabled: {
    opacity: 0.5,
  },
  secondaryButtonText: {
    color: TEXT,
    fontSize: 16,
    fontWeight: '500',
  },
});

export default PlayerScreen;
