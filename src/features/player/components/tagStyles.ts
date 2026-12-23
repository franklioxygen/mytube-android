import { StyleSheet } from 'react-native';

/** Shared by the tags row below the player and the tags sheet. */
export const tagStyles = StyleSheet.create({
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  chipText: {
    color: '#5bc4e8',
    fontSize: 12,
    fontWeight: '500',
  },
});
