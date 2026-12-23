import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { useVideoComments } from '../hooks/useVideoComments';

export function CommentsSection({
  comments,
  loading,
  loadComments,
}: ReturnType<typeof useVideoComments>) {
  const { t } = useTranslation();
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

const styles = StyleSheet.create({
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
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
  showButton: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#0a7ea4',
    borderRadius: 6,
  },
  showButtonText: {
    color: '#0a7ea4',
    fontSize: 13,
    fontWeight: '600',
  },
  empty: {
    color: '#666',
    fontSize: 14,
  },
  comment: {
    marginBottom: 12,
  },
  author: {
    color: '#aaa',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 3,
  },
  content: {
    color: '#ccc',
    fontSize: 14,
    lineHeight: 20,
  },
});
