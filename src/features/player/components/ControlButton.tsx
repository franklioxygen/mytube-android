import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';

interface ControlButtonProps {
  label: string;
  onPress: () => void;
  icon?: string;
  /** Set for on/off controls; tints the icon and is announced. */
  active?: boolean;
  /** `seek` is the slightly larger button of the second controls row. */
  variant?: 'control' | 'seek';
  children?: React.ReactNode;
}

export function ControlButton({
  label,
  onPress,
  icon,
  active,
  variant = 'control',
  children,
}: ControlButtonProps) {
  const { colors } = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const seek = variant === 'seek';
  return (
    <Pressable
      style={({ pressed }) => [
        seek ? styles.seek : styles.control,
        pressed && styles.pressed,
      ]}
      hitSlop={seek ? SEEK_HIT_SLOP : CONTROL_HIT_SLOP}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={active == null ? undefined : { selected: active }}
    >
      {icon != null && (
        <MaterialIcons
          name={icon}
          size={seek ? 28 : 24}
          color={active ? colors.videoAccent : colors.onVideo}
        />
      )}
      {children}
    </Pressable>
  );
}

const CONTROL_HIT_SLOP = { top: 6, bottom: 6 };
const SEEK_HIT_SLOP = { top: 4, bottom: 4, left: 4, right: 4 };

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    control: {
      width: 36,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 18,
    },
    seek: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: {
      backgroundColor: colors.videoPressed,
    },
  });
