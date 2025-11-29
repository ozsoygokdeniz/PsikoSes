import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Alert, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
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

const DURATIONS_MINUTES = [30, 60, 90];

const PlayerScreen: React.FC<PlayerScreenProps> = ({route}) => {
  const {filePath} = route.params;
  const [selectedMinutes, setSelectedMinutes] = useState<number>(60);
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

  const startLoop = useCallback(
    async (minutes: number) => {
      try {
        await TrackPlayer.setRepeatMode(RepeatMode.Track);
        await TrackPlayer.play();
        setIsLooping(true);
        const totalMs = minutes * 60 * 1000;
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
    [],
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
        {DURATIONS_MINUTES.map(min => {
          const selected = selectedMinutes === min;
          return (
            <TouchableOpacity
              key={min}
              style={[
                styles.durationChip,
                selected && styles.durationChipSelected,
              ]}
              onPress={() => setSelectedMinutes(min)}>
              <Text
                style={[
                  styles.durationChipText,
                  selected && styles.durationChipTextSelected,
                ]}>{`${min} dk`}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.loopInfoContainer}>
        <Text style={styles.loopLabel}>Kalan süre</Text>
        <Text style={styles.loopTimer}>{formattedRemaining}</Text>
      </View>

      <View style={styles.controlsContainer}>
        <TouchableOpacity
          style={[styles.primaryButton, isLooping && styles.primaryButtonActive]}
          onPress={() => startLoop(selectedMinutes)}>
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  durationChip: {
    flex: 1,
    marginHorizontal: 4,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: TEXT,
    alignItems: 'center',
    backgroundColor: '#151515',
  },
  durationChipSelected: {
    backgroundColor: PRIMARY,
    borderColor: PRIMARY,
  },
  durationChipText: {
    color: TEXT,
    fontSize: 16,
    fontWeight: '500',
  },
  durationChipTextSelected: {
    color: BACKGROUND,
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
