import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useTranslation } from 'react-i18next';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';
import type { ClampedText } from '../hooks/useClampedText';

export function VideoDescription({ text, clamp }: { text: string; clamp: ClampedText }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.section}>
      <Text style={[styles.text, styles.hidden]} onTextLayout={clamp.onMeasure}>
        {text}
      </Text>
      <Text style={styles.text} numberOfLines={clamp.numberOfLines}>
        {text}
      </Text>
      {clamp.clamped && (
        <TouchableOpacity onPress={clamp.toggle} style={styles.toggle}>
          <MaterialIcons
            name={clamp.expanded ? 'expand-less' : 'expand-more'}
            size={18}
            color={colors.accent}
          />
          <Text style={styles.toggleText}>
            {clamp.expanded ? t('player:collapse') : t('player:showMore')}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    section: {
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    text: {
      color: colors.textBody,
      fontSize: 14,
      lineHeight: 20,
    },
    hidden: {
      position: 'absolute',
      opacity: 0,
      zIndex: -1,
    },
    toggle: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 6,
    },
    toggleText: {
      color: colors.accent,
      fontSize: 13,
      fontWeight: '600',
    },
  });
