import React, { useMemo } from 'react';
import { Platform } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useTheme } from '../theme/ThemeProvider';
import type { MainTabParamList, RootStackParamList } from './navigation.types';
import { TrackListScreen } from '../screens/TrackListScreen';
import { ProductDetailScreen } from '../screens/ProductDetailScreen';
import { AddProductScreen } from '../screens/AddProductScreen';
import { FiltersScreen } from '../screens/FiltersScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { DealsScreen } from '../screens/DealsScreen';
import { DealsIcon, SettingsIcon, TrackIcon } from '../components/icons/TabIcons';
import { KnightRiderTitle } from '../components/KnightRiderTitle';
import { APP_DISPLAY_NAME } from '../brand';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<MainTabParamList>();

/** Native stack transition length (iOS: simple_push / slide_from_bottom). */
const STACK_MS = 180;
const SHEET_MS = 200;

function BrandHeaderTitle(): React.JSX.Element {
  return <KnightRiderTitle text={APP_DISPLAY_NAME} fontSize={19} />;
}

function MainTabs(): React.JSX.Element {
  const theme = useTheme();
  return (
    <Tabs.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.text,
        headerTitleAlign: 'center',
        lazy: false,
        freezeOnBlur: true,
        animation: 'none',
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
        },
        tabBarActiveTintColor: theme.colors.drop,
        tabBarInactiveTintColor: theme.colors.textMuted,
      }}
    >
      <Tabs.Screen
        name="Track"
        component={TrackListScreen}
        options={{
          title: APP_DISPLAY_NAME,
          headerTitle: () => <BrandHeaderTitle />,
          tabBarLabel: 'Takip',
          tabBarIcon: ({ color }) => <TrackIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="Deals"
        component={DealsScreen}
        options={{
          title: 'Fırsatlar',
          tabBarLabel: 'Fırsatlar',
          tabBarIcon: ({ color }) => <DealsIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          title: 'Ayarlar',
          tabBarLabel: 'Ayarlar',
          tabBarIcon: ({ color }) => <SettingsIcon color={color} />,
        }}
      />
    </Tabs.Navigator>
  );
}

export function RootNavigator(): React.JSX.Element {
  const theme = useTheme();
  const navTheme = useMemo(
    () => ({
      ...(theme.mode === 'dark' ? DarkTheme : DefaultTheme),
      colors: {
        ...(theme.mode === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
        background: theme.colors.bg,
        card: theme.colors.surface,
        text: theme.colors.text,
        border: theme.colors.border,
        primary: theme.colors.target,
      },
    }),
    [theme.mode, theme.colors],
  );

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: theme.colors.surface },
          headerTintColor: theme.colors.text,
          contentStyle: { backgroundColor: theme.colors.bg },
          freezeOnBlur: true,
          animation: Platform.OS === 'ios' ? 'simple_push' : 'fade_from_bottom',
          animationDuration: STACK_MS,
          fullScreenGestureEnabled: true,
        }}
      >
        <Stack.Screen
          name="Tabs"
          component={MainTabs}
          options={{ headerShown: false, animation: 'none' }}
        />
        <Stack.Screen
          name="ProductDetail"
          component={ProductDetailScreen}
          options={{ title: 'Ürün' }}
        />
        <Stack.Screen
          name="AddProduct"
          component={AddProductScreen}
          options={{
            headerShown: false,
            presentation: 'transparentModal',
            animation: 'slide_from_bottom',
            animationDuration: SHEET_MS,
            contentStyle: { backgroundColor: 'transparent' },
          }}
        />
        <Stack.Screen
          name="Filters"
          component={FiltersScreen}
          options={{
            headerShown: false,
            presentation: 'transparentModal',
            animation: 'slide_from_bottom',
            animationDuration: SHEET_MS,
            contentStyle: { backgroundColor: 'transparent' },
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
