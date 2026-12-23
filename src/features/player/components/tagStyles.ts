import { StyleSheet } from 'react-native';
import type { AppColors } from '../../../app/theme';

/** Shared by the tags row below the player and the tags sheet. */
export const makeTagStyles = (colors: AppColors) =>
  StyleSheet.create({
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      alignItems: 'center',
    },
    chipText: {
      color: colors.onTag,
      fontSize: 12,
      fontWeight: '500',
    },
  });
