/**
 * Root navigation: auth gate and main app stack.
 */

import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  type Theme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useAuth } from '../../core/auth/AuthContext';
import { LoginScreen } from '../../features/auth/screens/LoginScreen';
import { SidebarProvider } from '../../features/home/context/SidebarContext';
import { HomeScreen } from '../../features/home/screens/HomeScreen';
import { VideoDetailScreen } from '../../features/player/screens/VideoDetailScreen';
import { CollectionsScreen } from '../../features/collections/screens/CollectionsScreen';
import { CollectionDetailScreen } from '../../features/collections/screens/CollectionDetailScreen';
import { SettingsScreen } from '../../features/settings/screens/SettingsScreen';
import { AuthorScreen } from '../../features/author/screens/AuthorScreen';
import { SearchScreen } from '../../features/search/screens/SearchScreen';
import { InstructionScreen } from '../../features/instruction/screens/InstructionScreen';
import { DownloadsScreen } from '../../features/downloads/screens/DownloadsScreen';
import { SubscriptionsScreen } from '../../features/subscriptions/screens/SubscriptionsScreen';
import type { PlaybackCarryOver } from '../../features/player/utils/playback';
import { AppTopBar } from '../components/AppTopBar';
import { useAppTheme, useThemedStyles, type AppColors } from '../theme';

export type MainStackParamList = {
  Home: undefined;
  VideoDetail: { videoId: string; playback?: PlaybackCarryOver };
  CollectionDetail: { collectionId: string };
  Collections: undefined;
  Settings: undefined;
  /** Without an author name: the list of authors. */
  Author: { authorName?: string } | undefined;
  Downloads: undefined;
  Subscriptions: undefined;
  Search: { query?: string };
  Instruction: undefined;
};

type ScreenProps<Name extends keyof MainStackParamList> = NativeStackScreenProps<
  MainStackParamList,
  Name
>;

interface RootNavigatorProps {
  onRequestChangeBackendUrl?: () => void;
}

const Stack = createNativeStackNavigator<MainStackParamList>();
const renderTopBar = () => <AppTopBar />;

function HomeScreenWrapper({ navigation }: ScreenProps<'Home'>) {
  return (
    <HomeScreen
      onVideoPress={videoId => navigation.navigate('VideoDetail', { videoId })}
    />
  );
}

function VideoDetailScreenWrapper({ route, navigation }: ScreenProps<'VideoDetail'>) {
  return (
    <VideoDetailScreen
      videoId={route.params.videoId}
      onBack={() => navigation.goBack()}
      onAuthorPress={name => navigation.navigate('Author', { authorName: name })}
      playback={route.params.playback}
      // Replace, so a chain of Up Next videos does not keep a native player alive
      // for each one; back still returns to where the first video was opened.
      onVideoPress={(id, playback) =>
        navigation.replace('VideoDetail', { videoId: id, playback })
      }
    />
  );
}

function CollectionsScreenWrapper({ navigation }: ScreenProps<'Collections'>) {
  return (
    <CollectionsScreen
      onCollectionPress={id => navigation.navigate('CollectionDetail', { collectionId: id })}
    />
  );
}

function AuthorScreenWrapper({ route, navigation }: ScreenProps<'Author'>) {
  return (
    <AuthorScreen
      authorName={route.params?.authorName}
      onVideoPress={videoId => navigation.navigate('VideoDetail', { videoId })}
    />
  );
}

const SettingsScreenWrapperContext = React.createContext<{
  onChangeBackendUrl?: () => void;
}>({});

function SettingsScreenWrapper() {
  const { onChangeBackendUrl } = React.useContext(SettingsScreenWrapperContext);
  return (
    <SettingsScreen
      onLogout={() => {}}
      onChangeBackendUrl={onChangeBackendUrl}
    />
  );
}

function MainStack({ onRequestChangeBackendUrl }: { onRequestChangeBackendUrl?: () => void }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const settingsContextValue = React.useMemo(
    () => ({ onChangeBackendUrl: onRequestChangeBackendUrl }),
    [onRequestChangeBackendUrl]
  );
  return (
    <SettingsScreenWrapperContext.Provider value={settingsContextValue}>
      <Stack.Navigator
        screenOptions={{
          header: renderTopBar,
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
        }}
      >
      <Stack.Screen
        name="Home"
        component={HomeScreenWrapper}
        options={{ header: renderTopBar }}
      />
      <Stack.Screen
        name="VideoDetail"
        component={VideoDetailScreenWrapper}
        options={{ title: t('video') }}
      />
      <Stack.Screen
        name="CollectionDetail"
        component={CollectionDetailScreen}
        options={{ title: t('collection') }}
      />
      <Stack.Screen
        name="Collections"
        component={CollectionsScreenWrapper}
        options={{ title: t('collections') }}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreenWrapper}
        options={{ title: t('settings') }}
      />
      <Stack.Screen
        name="Author"
        component={AuthorScreenWrapper}
        options={{ title: t('author') }}
      />
      <Stack.Screen
        name="Downloads"
        component={DownloadsScreen}
        options={{ title: t('downloads') }}
      />
      <Stack.Screen
        name="Subscriptions"
        component={SubscriptionsScreen}
        options={{ title: t('subscriptions') }}
      />
      <Stack.Screen
        name="Search"
        component={SearchScreen}
        options={{ title: t('search') }}
      />
      <Stack.Screen
        name="Instruction"
        component={InstructionScreen}
        options={{ title: t('instruction') }}
      />
      </Stack.Navigator>
    </SettingsScreenWrapperContext.Provider>
  );
}

/** Paints the area behind and between screens like the screens themselves. */
function useNavigationTheme(): Theme {
  const { isDark, colors } = useAppTheme();
  return React.useMemo(
    () => ({
      ...(isDark ? DarkTheme : DefaultTheme),
      colors: {
        primary: colors.accent,
        background: colors.background,
        card: colors.background,
        text: colors.text,
        border: colors.border,
        notification: colors.danger,
      },
    }),
    [isDark, colors]
  );
}

export function RootNavigator({ onRequestChangeBackendUrl }: RootNavigatorProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const navigationTheme = useNavigationTheme();
  const {
    loginRequired,
    loading,
    hasValidSession,
    startupProbeFailed,
    error,
    refreshAuthConfig,
  } = useAuth();
  const showLogin = loginRequired && !hasValidSession;
  const [showSlowStartupHelp, setShowSlowStartupHelp] = React.useState(false);

  React.useEffect(() => {
    if (!loading) {
      setShowSlowStartupHelp(false);
      return;
    }
    const timer = setTimeout(() => {
      setShowSlowStartupHelp(true);
    }, 12000);
    return () => clearTimeout(timer);
  }, [loading]);

  if (loading || startupProbeFailed) {
    return (
      <View style={styles.centered}>
        <Text style={styles.loadingText}>
          {loading ? t('loading') : t('startupFailed')}
        </Text>
        {(startupProbeFailed || showSlowStartupHelp) && (
          <>
            <Text style={styles.helpText}>
              {loading ? t('startupSlow') : error?.message}
            </Text>
            <TouchableOpacity
              style={[styles.actionButton, styles.retryButton]}
              onPress={() => { refreshAuthConfig().catch(() => {}); }}
            >
              <Text style={styles.retryButtonText}>{t('retryStartup')}</Text>
            </TouchableOpacity>
            {onRequestChangeBackendUrl != null && (
              <TouchableOpacity
                style={[styles.actionButton, styles.secondaryButton]}
                onPress={onRequestChangeBackendUrl}
              >
                <Text style={styles.secondaryButtonText}>{t('changeBackendUrl')}</Text>
              </TouchableOpacity>
            )}
          </>
        )}
      </View>
    );
  }

  return (
    <NavigationContainer theme={navigationTheme}>
      {showLogin ? (
        <LoginScreen
          onLoginSuccess={() => {}}
          onChangeBackendUrl={onRequestChangeBackendUrl}
        />
      ) : (
        // In here, so the sidebar filter of one user is gone when the next logs in.
        <SidebarProvider>
          <MainStack onRequestChangeBackendUrl={onRequestChangeBackendUrl} />
        </SidebarProvider>
      )}
    </NavigationContainer>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    centered: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.background,
    },
    loadingText: {
      color: colors.textSecondary,
      textAlign: 'center',
      paddingHorizontal: 24,
    },
    helpText: {
      marginTop: 12,
      color: colors.textSecondary,
      textAlign: 'center',
      paddingHorizontal: 24,
      fontSize: 13,
      lineHeight: 18,
    },
    actionButton: {
      marginTop: 10,
      borderRadius: 8,
      paddingVertical: 10,
      paddingHorizontal: 14,
      minWidth: 160,
      alignItems: 'center',
    },
    retryButton: {
      backgroundColor: colors.primary,
    },
    secondaryButton: {
      backgroundColor: colors.controlStrong,
    },
    retryButtonText: {
      color: colors.onPrimary,
      fontWeight: '600',
    },
    secondaryButtonText: {
      color: colors.text,
      fontWeight: '600',
    },
  });
