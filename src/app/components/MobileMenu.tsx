/**
 * Mobile menu: high-frequency actions. Plan Phase 4.4.
 */

import React, { useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import type { MainStackParamList } from '../navigation/RootNavigator';
import { useThemedStyles, type AppColors } from '../theme';

type MainNavigation = NativeStackNavigationProp<MainStackParamList>;

interface MobileMenuProps {
  visible: boolean;
  onClose: () => void;
}

function openAuthorList(navigation: MainNavigation) {
  const { routes, index } = navigation.getState();
  const { name, params } = routes[index];
  const authorName = params != null && 'authorName' in params ? params.authorName : undefined;
  if (name === 'Author' && !authorName) return; // already there
  // navigate() would reuse an open author page, so Back would skip it.
  navigation.push('Author');
}

const MENU_ITEMS = [
  { labelKey: 'downloads', open: navigation => navigation.navigate('Downloads') },
  { labelKey: 'subscriptions', open: navigation => navigation.navigate('Subscriptions') },
  { labelKey: 'settings', open: navigation => navigation.navigate('Settings') },
  { labelKey: 'collections', open: navigation => navigation.navigate('Collections') },
  { labelKey: 'authors', open: openAuthorList },
  { labelKey: 'instruction', open: navigation => navigation.navigate('Instruction') },
] as const satisfies readonly {
  labelKey: string;
  open: (navigation: MainNavigation) => void;
}[];

export function MobileMenu({ visible, onClose }: MobileMenuProps) {
  const navigation = useNavigation<MainNavigation>();
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  const menuWidth = isTablet ? Math.min(Math.max(width * 0.38, 320), 420) : undefined;

  const handlePress = useCallback(
    (open: (nav: MainNavigation) => void) => {
      onClose();
      open(navigation);
    },
    [navigation, onClose]
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <View
          style={[
            styles.menu,
            isTablet && styles.menuTablet,
            menuWidth != null ? { width: menuWidth } : null,
          ]}
        >
          <View style={styles.header}>
            <Text style={styles.title}>{t('menu')}</Text>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeButton}
              accessibilityRole="button"
              accessibilityLabel={t('shell:closeMenu')}
            >
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>
          {MENU_ITEMS.map(item => (
            <TouchableOpacity
              key={item.labelKey}
              style={styles.item}
              onPress={() => handlePress(item.open)}
            >
              <Text style={styles.itemText}>{t(item.labelKey)}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: colors.scrim,
      justifyContent: 'flex-start',
      paddingTop: 56,
      paddingHorizontal: 24,
    },
    menu: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      overflow: 'hidden',
    },
    menuTablet: {
      alignSelf: 'flex-end',
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    title: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '600',
    },
    closeButton: {
      padding: 8,
    },
    closeText: {
      color: colors.textSecondary,
      fontSize: 18,
    },
    item: {
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    itemText: {
      color: colors.text,
      fontSize: 16,
    },
  });
