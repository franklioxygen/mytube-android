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
import type { MainStackParamList } from '../navigation/RootNavigator';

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

const MENU_ITEMS: { label: string; open: (navigation: MainNavigation) => void }[] = [
  { label: 'Downloads', open: navigation => navigation.navigate('Downloads') },
  { label: 'Subscriptions', open: navigation => navigation.navigate('Subscriptions') },
  { label: 'Settings', open: navigation => navigation.navigate('Settings') },
  { label: 'Collections', open: navigation => navigation.navigate('Collections') },
  { label: 'Authors', open: openAuthorList },
  { label: 'Instruction', open: navigation => navigation.navigate('Instruction') },
];

export function MobileMenu({ visible, onClose }: MobileMenuProps) {
  const navigation = useNavigation<MainNavigation>();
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
            <Text style={styles.title}>Menu</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>
          {MENU_ITEMS.map(item => (
            <TouchableOpacity
              key={item.label}
              style={styles.item}
              onPress={() => handlePress(item.open)}
            >
              <Text style={styles.itemText}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-start',
    paddingTop: 56,
    paddingHorizontal: 24,
  },
  menu: {
    backgroundColor: '#2a2a2a',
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
    borderBottomColor: '#333',
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  closeButton: {
    padding: 8,
  },
  closeText: {
    color: '#aaa',
    fontSize: 18,
  },
  item: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  itemText: {
    color: '#fff',
    fontSize: 16,
  },
});
