import TrackPlayer, {Event, State} from 'react-native-track-player';

/**
 * PsikoSes - Track Player background / foreground service
 * Android 14'te bildirim/lock screen kontrolleri ve kulaklık tuşları için
 * zorunlu.
 */
const trackPlayerService = async () => {
  TrackPlayer.addEventListener(Event.RemotePlay, async () => {
    await TrackPlayer.play();
  });

  TrackPlayer.addEventListener(Event.RemotePause, async () => {
    await TrackPlayer.pause();
  });

  TrackPlayer.addEventListener(Event.RemoteStop, async () => {
    await TrackPlayer.stop();
  });

  TrackPlayer.addEventListener(Event.RemoteDuck, async ({permanent, paused}) => {
    if (permanent) {
      await TrackPlayer.stop();
    } else if (paused) {
      await TrackPlayer.pause();
    } else {
      const state = await TrackPlayer.getState();
      if (state === State.Paused) {
        await TrackPlayer.play();
      }
    }
  });
};

export default trackPlayerService;
