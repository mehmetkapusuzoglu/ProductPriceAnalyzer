import 'react-native-gesture-handler';
import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import { setupBackgroundMessaging } from './src/features/notifications/messaging';
import { registerPriceCheckBackgroundEvents } from './src/features/notifications/backgroundEvents';
import { registerBackgroundFetchHeadless } from './src/features/notifications/backgroundFetch';

setupBackgroundMessaging();
registerPriceCheckBackgroundEvents();
registerBackgroundFetchHeadless();

AppRegistry.registerComponent(appName, () => App);
