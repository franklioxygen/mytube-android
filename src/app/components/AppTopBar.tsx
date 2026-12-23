/**
 * Global header: logo/title, search input, and menu.
 * Visible on all authenticated screens except login.
 */

import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import type { MainStackParamList } from '../navigation/RootNavigator';
import { MobileMenu } from './MobileMenu';
import { useSettingsQuery } from '../../core/repositories';
import { useAuth } from '../../core/auth/AuthContext';
import { useAppTheme, useThemedStyles, type AppColors } from '../theme';

export function AppTopBar() {
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { colors } = useAppTheme();
  const [menuVisible, setMenuVisible] = useState(false);
  const [inputText, setInputText] = useState('');
  const { passwordEnabled } = useAuth();

  const settingsQuery = useSettingsQuery();

  const websiteName = useMemo(() => {
    const fromSettings = settingsQuery.data?.websiteName?.trim();
    if (fromSettings) return fromSettings;
    const fromAuthConfig = passwordEnabled?.websiteName?.trim();
    if (fromAuthConfig) return fromAuthConfig;
    return 'MyTube';
  }, [passwordEnabled?.websiteName, settingsQuery.data?.websiteName]);

  const handleSubmit = useCallback(() => {
    const q = inputText.trim();
    if (!q) return;
    setInputText('');
    navigation.navigate('Search', { query: q });
  }, [inputText, navigation]);

  const handleGoHome = useCallback(() => {
    // navigate() would open a second Home on top and keep this screen mounted below.
    navigation.popTo('Home');
  }, [navigation]);

  const openMenu = useCallback(() => setMenuVisible(true), []);
  const closeMenu = useCallback(() => setMenuVisible(false), []);

  return (
    <View style={[styles.bar, { height: 60 + insets.top, paddingTop: insets.top }]}>
      <TouchableOpacity
        style={styles.logoWrap}
        onPress={handleGoHome}
        accessibilityRole="button"
        accessibilityLabel={t('goToHome')}
      >
        <Image
          source={require('../../assets/logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <View style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1}>
            {websiteName}
          </Text>
          {websiteName !== 'MyTube' && (
            <Text style={styles.subtitle} numberOfLines={1}>
              {t('shell:poweredBy')}
            </Text>
          )}
        </View>
      </TouchableOpacity>

      <View style={styles.searchWrap}>
        <TextInput
          style={styles.input}
          placeholder={t('searchVideosPlaceholder')}
          placeholderTextColor={colors.textMuted}
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={handleSubmit}
          returnKeyType="search"
        />
        {inputText.length > 0 && (
          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => setInputText('')}
            accessibilityLabel={t('clear')}
          >
            <MaterialIcons name="close" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.submitButton}
          onPress={handleSubmit}
          accessibilityLabel={t('search')}
        >
          <MaterialIcons name="search" size={22} color={colors.onPrimary} />
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.menuButton}
        onPress={openMenu}
        accessibilityLabel={t('menu')}
      >
        <MaterialIcons name="menu" size={24} color={colors.text} />
      </TouchableOpacity>
      <MobileMenu
        visible={menuVisible}
        onClose={closeMenu}
      />
    </View>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 60,
      paddingHorizontal: 8,
      backgroundColor: colors.background,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    logoWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      marginRight: 8,
      maxWidth: 148,
    },
    logo: {
      width: 30,
      height: 30,
    },
    titleWrap: {
      marginLeft: 6,
      flexShrink: 1,
    },
    title: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '700',
      lineHeight: 18,
    },
    subtitle: {
      color: colors.textSecondary,
      fontSize: 10,
      lineHeight: 12,
    },
    menuButton: {
      width: 44,
      height: 44,
      justifyContent: 'center',
      alignItems: 'center',
    },
    searchWrap: {
      flex: 1,
      height: 40,
      marginRight: 8,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: 20,
      overflow: 'hidden',
    },
    input: {
      flex: 1,
      height: '100%',
      paddingHorizontal: 16,
      color: colors.text,
      fontSize: 14,
    },
    clearButton: {
      width: 32,
      height: '100%',
      justifyContent: 'center',
      alignItems: 'center',
    },
    submitButton: {
      height: '100%',
      paddingHorizontal: 18,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.primary,
    },
  });
