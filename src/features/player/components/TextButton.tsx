import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useThemedStyles, type AppColors } from '../../../app/theme';

/** The grey button of the player's error states. */
export function TextButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <TouchableOpacity
      style={styles.button}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
    >
      <Text style={styles.label}>{label}</Text>
    </TouchableOpacity>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    button: {
      paddingVertical: 8,
      paddingHorizontal: 12,
      backgroundColor: colors.control,
      borderRadius: 8,
    },
    label: {
      color: colors.text,
      fontWeight: '600',
    },
  });
