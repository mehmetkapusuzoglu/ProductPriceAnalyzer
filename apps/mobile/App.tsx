import React from 'react';
import { StatusBar } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { enableFreeze, enableScreens } from 'react-native-screens';
import { AppProviders } from './src/app/AppProviders';
import { ErrorBoundary } from './src/app/ErrorBoundary';
import { RootNavigator } from './src/app/RootNavigator';
import { usePushBootstrap } from './src/features/notifications/usePushBootstrap';
import { usePriceMonitor } from './src/features/notifications/usePriceMonitor';

enableScreens(true);
enableFreeze(true);

function PushBootstrap(): null {
  usePushBootstrap();
  usePriceMonitor();
  return null;
}

export default function App(): React.JSX.Element {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#0B0F17' }}>
      <StatusBar barStyle="light-content" />
      <SafeAreaProvider>
        <ErrorBoundary>
          <AppProviders>
            <PushBootstrap />
            <RootNavigator />
          </AppProviders>
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
