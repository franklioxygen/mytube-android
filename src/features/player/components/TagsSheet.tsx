import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useTranslation } from 'react-i18next';
import {
  SafeAreaProvider,
  initialWindowMetrics,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';
import { makeTagStyles } from './tagStyles';

const CLOSE_HIT_SLOP = 12;
const SHEET_PADDING = 20;

interface TagsSheetProps {
  onClose: () => void;
  tags: string[];
  /** Tags defined in the settings, offered as suggestions. */
  availableTags: string[];
  /** Returns false if the tag was not added. */
  onAdd: (tag: string) => boolean;
  onRemove: (tag: string) => void;
}

export function TagsSheet({ visible, ...props }: TagsSheetProps & { visible: boolean }) {
  // Kept here so that closing the sheet does not discard it.
  const [input, setInput] = useState('');
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={props.onClose}>
      {/* The modal is a window of its own: the insets AppFrame consumed do not apply. */}
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <SheetContent {...props} input={input} onChangeInput={setInput} />
      </SafeAreaProvider>
    </Modal>
  );
}

function SheetContent({
  onClose,
  tags,
  availableTags,
  onAdd,
  onRemove,
  input,
  onChangeInput,
}: TagsSheetProps & { input: string; onChangeInput: (text: string) => void }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const tagStyles = useThemedStyles(makeTagStyles);
  const { bottom } = useSafeAreaInsets();
  const suggestions = useMemo(
    () =>
      Array.from(new Set(availableTags))
        .sort()
        .filter(tag => !tags.includes(tag)),
    [availableTags, tags]
  );
  const matching = suggestions.filter(tag => tag.toLowerCase().includes(input.toLowerCase()));

  const add = (tag: string) => {
    if (onAdd(tag)) onChangeInput('');
  };

  return (
    <Pressable accessible={false} style={styles.overlay} onPress={onClose}>
      <Pressable
        testID="tags-sheet"
        accessible={false}
        style={[styles.sheet, { paddingBottom: SHEET_PADDING + bottom }]}
        onPress={e => e.stopPropagation()}
      >
        <View style={styles.header}>
          <Text style={styles.title}>{t('player:tags')}</Text>
          <TouchableOpacity
            onPress={onClose}
            hitSlop={CLOSE_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={t('player:close')}
          >
            <MaterialIcons name="close" size={22} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <View style={styles.currentSection}>
          <Text style={styles.sectionLabel}>{t('player:currentTags')}</Text>
          {tags.length === 0 ? (
            <Text style={styles.empty}>{t('player:noTags')}</Text>
          ) : (
            <View style={tagStyles.chips}>
              {tags.map(tag => (
                <TouchableOpacity
                  key={tag}
                  style={styles.chip}
                  onPress={() => onRemove(tag)}
                  hitSlop={3}
                  accessibilityRole="button"
                  accessibilityLabel={t('player:removeTag', { name: tag })}
                >
                  <Text style={tagStyles.chipText}>{tag}</Text>
                  <MaterialIcons
                    name="close"
                    size={12}
                    color={colors.textSecondary}
                    style={styles.removeIcon}
                  />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={onChangeInput}
            placeholder={t('player:tagPlaceholder')}
            placeholderTextColor={colors.textSubtle}
            returnKeyType="done"
            onSubmitEditing={() => add(input)}
            autoCorrect={false}
            autoCapitalize="none"
          />
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => add(input)}
            disabled={!input.trim()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('player:addTag')}
          >
            <MaterialIcons
              name="add"
              size={22}
              color={input.trim() ? colors.accent : colors.textFaint}
            />
          </TouchableOpacity>
        </View>

        {suggestions.length > 0 && (
          <View style={styles.suggestions}>
            <Text style={styles.sectionLabel}>{t('player:tagSuggestions')}</Text>
            <View style={tagStyles.chips}>
              {matching.map(tag => (
                <TouchableOpacity
                  key={tag}
                  style={styles.suggestionChip}
                  onPress={() => add(tag)}
                >
                  <Text style={styles.suggestionText}>{tag}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </Pressable>
    </Pressable>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: colors.scrim,
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: colors.surfacePanel,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      padding: SHEET_PADDING,
      maxHeight: '70%',
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    title: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '700',
    },
    currentSection: {
      marginBottom: 14,
    },
    suggestions: {
      marginTop: 12,
    },
    sectionLabel: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '600',
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      marginBottom: 8,
    },
    empty: {
      color: colors.textFaint,
      fontSize: 13,
      fontStyle: 'italic',
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.tag,
      borderRadius: 12,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    removeIcon: {
      marginLeft: 3,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.control,
      borderRadius: 8,
      paddingHorizontal: 12,
      marginBottom: 4,
    },
    input: {
      flex: 1,
      color: colors.text,
      fontSize: 14,
      paddingVertical: 10,
    },
    addButton: {
      padding: 4,
    },
    suggestionChip: {
      backgroundColor: colors.control,
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.borderStrongest,
    },
    suggestionText: {
      color: colors.textBody,
      fontSize: 12,
    },
  });
