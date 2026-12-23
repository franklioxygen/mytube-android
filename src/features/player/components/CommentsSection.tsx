import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useThemedStyles, type AppColors } from '../../../app/theme';
import type { useVideoComments } from '../hooks/useVideoComments';

export function CommentsSection({
  comments,
  loading,
  loadComments,
}: ReturnType<typeof useVideoComments>) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{t('player:comments')}</Text>
        {comments == null && (
          <TouchableOpacity
            style={styles.showButton}
            onPress={loadComments}
            disabled={loading}
          >
            <Text style={styles.showButtonText}>
              {loading ? t('loading') : t('player:showComments')}
            </Text>
          </TouchableOpacity>
        )}
      </View>
      {comments?.length === 0 && <Text style={styles.empty}>{t('player:noComments')}</Text>}
      {comments?.map(comment => (
        <View key={comment.id} style={styles.comment}>
          <Text style={styles.author}>{comment.author}</Text>
          <Text style={styles.content}>{comment.content}</Text>
        </View>
      ))}
    </View>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    section: {
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    title: {
      color: colors.text,
      fontSize: 17,
      fontWeight: '700',
    },
    showButton: {
      paddingVertical: 6,
      paddingHorizontal: 14,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.accent,
      borderRadius: 6,
    },
    showButtonText: {
      color: colors.accent,
      fontSize: 13,
      fontWeight: '600',
    },
    empty: {
      color: colors.textSubtle,
      fontSize: 14,
    },
    comment: {
      marginBottom: 12,
    },
    author: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '600',
      marginBottom: 3,
    },
    content: {
      color: colors.textBody,
      fontSize: 14,
      lineHeight: 20,
    },
  });
