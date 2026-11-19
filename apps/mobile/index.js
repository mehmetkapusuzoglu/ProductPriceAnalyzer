import 'react-native-gesture-handler';
import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import { setupBackgroundMessaging } from './src/features/notifications/messaging';

setupBackgroundMessaging();

AppRegistry.registerComponent(appName, () => App);
