import React from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { tagStyles } from './tagStyles';

const REMOVE_HIT_SLOP = { top: 12, bottom: 12, left: 4, right: 12 };

/** The tags below the player. For writers, pressing the row opens the editor. */
export function TagsRow({
  tags,
  canWrite,
  onEdit,
  onRemove,
}: {
  tags: string[];
  canWrite: boolean;
  onEdit: () => void;
  onRemove: (tag: string) => void;
}) {
  if (!canWrite) {
    if (tags.length === 0) return null;
    return (
      <View style={styles.row}>
        <MaterialIcons name="local-offer" size={15} color="#888" style={styles.icon} />
        <View style={tagStyles.chips}>
          {tags.map(tag => (
            <View key={tag} style={styles.chip}>
              <Text style={tagStyles.chipText}>{tag}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  const confirmRemove = (tag: string) => {
    Alert.alert('Remove tag?', tag, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => onRemove(tag) },
    ]);
  };

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onEdit}
      accessibilityRole="button"
      accessibilityLabel="Edit tags"
    >
      <MaterialIcons name="local-offer" size={15} color="#888" style={styles.icon} />
      {tags.length === 0 ? (
        <Text style={styles.placeholder}>Tags</Text>
      ) : (
        <View style={tagStyles.chips}>
          {tags.map(tag => (
            <View key={tag} style={styles.chip}>
              <Text style={tagStyles.chipText}>{tag}</Text>
              <TouchableOpacity
                onPress={() => confirmRemove(tag)}
                hitSlop={REMOVE_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel={`Remove tag ${tag}`}
              >
                <MaterialIcons name="close" size={12} color="#aaa" />
              </TouchableOpacity>
            </View>
          ))}
          <MaterialIcons name="add" size={16} color="#888" />
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  icon: {
    marginRight: 4,
  },
  placeholder: {
    color: '#666',
    fontSize: 13,
    fontStyle: 'italic',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#2a3a4a',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
});
