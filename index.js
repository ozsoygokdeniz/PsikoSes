/**
 * PsikoSes075 - Expo SDK 51 entrypoint
 */

import { registerRootComponent } from 'expo';
import TrackPlayer from 'react-native-track-player';
import App from './App';
import trackPlayerService from './src/services/trackPlayerService';

// Expo, AppRegistry altında "main" key'ini kendisi ayarlar.
// Burada sadece root component'i Expo'ya kaydediyoruz.
registerRootComponent(App);

// TrackPlayer arka plan servisi kaydı
TrackPlayer.registerPlaybackService(() => trackPlayerService);
