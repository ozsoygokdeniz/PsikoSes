/**
 * PsikoSes - Android 14 (API 34) uyumlu ses kayıt ve süreli döngü uygulaması
 * React Native (CLI) + TypeScript
 */

import React from 'react';
import {StatusBar, StyleSheet} from 'react-native';
import {NavigationContainer, DefaultTheme} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import RecordScreen from './src/screens/RecordScreen';
import PlayerScreen from './src/screens/PlayerScreen';
import RecordingsScreen from './src/screens/RecordingsScreen';
import {RootStackParamList} from './src/types/navigationTypes';

const PRIMARY = '#fd3436';
const BACKGROUND = '#000000';
const TEXT = '#777069';
const SURFACE = '#edebe8';

const Stack = createNativeStackNavigator<RootStackParamList>();

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: BACKGROUND,
    card: BACKGROUND,
    text: SURFACE,
    primary: PRIMARY,
    border: '#222222',
    notification: PRIMARY,
  },
};

function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor={BACKGROUND} />
      <NavigationContainer theme={navTheme}>
        <Stack.Navigator
          initialRouteName="Record"
          screenOptions={{
            headerStyle: styles.header,
            headerTitleStyle: styles.headerTitle,
            headerTintColor: SURFACE,
            contentStyle: {backgroundColor: BACKGROUND},
          }}>
          <Stack.Screen
            name="Record"
            component={RecordScreen}
            options={{title: 'PsikoSes - Kayıt'}}
          />
          <Stack.Screen
            name="Recordings"
            component={RecordingsScreen}
            options={{title: 'Kayıtlar'}}
          />
          <Stack.Screen
            name="Player"
            component={PlayerScreen}
            options={{title: 'PsikoSes - Döngü'}}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: BACKGROUND,
  },
  headerTitle: {
    color: SURFACE,
  },
});

export default App;
