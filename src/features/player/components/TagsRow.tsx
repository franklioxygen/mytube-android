import React from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useTranslation } from 'react-i18next';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';
import { makeTagStyles } from './tagStyles';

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
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const tagStyles = useThemedStyles(makeTagStyles);
  if (!canWrite) {
    if (tags.length === 0) return null;
    return (
      <View style={styles.row}>
        <MaterialIcons name="local-offer" size={15} color={colors.textMuted} style={styles.icon} />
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
    Alert.alert(t('player:removeTagTitle'), tag, [
      { text: t('actionCancel'), style: 'cancel' },
      { text: t('player:remove'), style: 'destructive', onPress: () => onRemove(tag) },
    ]);
  };

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onEdit}
      accessibilityRole="button"
      accessibilityLabel={t('modalTagsTitle')}
    >
      <MaterialIcons name="local-offer" size={15} color={colors.textMuted} style={styles.icon} />
      {tags.length === 0 ? (
        <Text style={styles.placeholder}>{t('player:tags')}</Text>
      ) : (
        <View style={tagStyles.chips}>
          {tags.map(tag => (
            <View key={tag} style={styles.chip}>
              <Text style={tagStyles.chipText}>{tag}</Text>
              <TouchableOpacity
                onPress={() => confirmRemove(tag)}
                hitSlop={REMOVE_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel={t('player:removeTag', { name: tag })}
              >
                <MaterialIcons name="close" size={12} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          ))}
          <MaterialIcons name="add" size={16} color={colors.textMuted} />
        </View>
      )}
    </TouchableOpacity>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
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
      color: colors.textSubtle,
      fontSize: 13,
      fontStyle: 'italic',
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.tag,
      borderRadius: 12,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
  });
