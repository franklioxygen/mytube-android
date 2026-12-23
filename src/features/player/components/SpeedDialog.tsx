import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useTranslation } from 'react-i18next';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';
import { OverlayModal } from './OverlayModal';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];

export function SpeedDialog({
  visible,
  onClose,
  playbackRate,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  playbackRate: number;
  onSelect: (rate: number) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <OverlayModal
      visible={visible}
      onClose={onClose}
      overlayStyle={styles.overlay}
      boxStyle={styles.box}
    >
      <Text style={styles.title}>{t('modalPlaybackSpeed')}</Text>
      {SPEEDS.map(speed => {
        const selected = playbackRate === speed;
        return (
          <TouchableOpacity
            key={speed}
            style={[styles.option, selected && styles.optionActive]}
            onPress={() => {
              onSelect(speed);
              onClose();
            }}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <Text style={[styles.optionText, selected && styles.optionTextActive]}>
              {speed === 1 ? t('player:speedNormal') : `${speed}×`}
            </Text>
            {selected && <MaterialIcons name="check" size={18} color={colors.accent} />}
          </TouchableOpacity>
        );
      })}
    </OverlayModal>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: colors.scrim,
      justifyContent: 'center',
      alignItems: 'center',
    },
    box: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      paddingVertical: 8,
      minWidth: 220,
    },
    title: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '600',
      textTransform: 'uppercase',
      letterSpacing: 0.8,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderStrong,
    },
    option: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    optionActive: {
      backgroundColor: colors.selectedTint,
    },
    optionText: {
      color: colors.text,
      fontSize: 15,
    },
    optionTextActive: {
      color: colors.accent,
      fontWeight: '600',
    },
  });
