import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import type { ClampedText } from '../hooks/useClampedText';

export function VideoDescription({ text, clamp }: { text: string; clamp: ClampedText }) {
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
            color="#0a7ea4"
          />
          <Text style={styles.toggleText}>{clamp.expanded ? 'Collapse' : 'Show more'}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  text: {
    color: '#ccc',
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
    color: '#0a7ea4',
    fontSize: 13,
    fontWeight: '600',
  },
});
