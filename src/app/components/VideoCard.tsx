import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatDuration } from '../../core/utils/formatDuration';
import { getThumbnailUrl } from '../../core/utils/mediaUrl';
import { useThemedStyles, type AppColors } from '../theme';
import type { Video } from '../../types';

interface VideoCardProps {
  video: Video;
  onPress: (videoId: string) => void;
  /** Share the row with other cards instead of filling it. */
  isGrid?: boolean;
  showAuthor?: boolean;
  /** Control shown at the right edge, outside the pressable area. */
  action?: React.ReactNode;
}

/** Horizontal video card: thumbnail on the left, title and details on the right. */
export function VideoCard({
  video,
  onPress,
  isGrid = false,
  showAuthor = true,
  action,
}: VideoCardProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const thumb = getThumbnailUrl(video);
  return (
    <View style={[styles.wrap, isGrid && styles.wrapGrid]}>
      <View style={styles.card}>
        <TouchableOpacity
          style={styles.touchable}
          onPress={() => onPress(video.id)}
          activeOpacity={0.7}
        >
          {thumb ? (
            <Image source={{ uri: thumb }} style={styles.thumb} />
          ) : (
            <View style={[styles.thumb, styles.thumbPlaceholder]}>
              <Text style={styles.thumbPlaceholderText}>{t('noThumbnail')}</Text>
            </View>
          )}
          <View style={styles.info}>
            <Text style={styles.title} numberOfLines={2}>
              {video.title}
            </Text>
            {showAuthor && video.author != null && (
              <Text style={styles.author} numberOfLines={1}>
                {video.author}
              </Text>
            )}
            {video.duration != null && (
              <Text style={styles.meta}>{formatDuration(video.duration)}</Text>
            )}
          </View>
        </TouchableOpacity>
        {action != null && <View style={styles.action}>{action}</View>}
      </View>
    </View>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    wrap: {
      marginBottom: 12,
    },
    wrapGrid: {
      flex: 1,
      marginHorizontal: 6,
    },
    card: {
      flex: 1,
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderRadius: 12,
      overflow: 'hidden',
    },
    touchable: {
      flex: 1,
      flexDirection: 'row',
    },
    action: {
      alignSelf: 'center',
    },
    thumb: {
      width: 120,
      height: 68,
      backgroundColor: colors.thumbnail,
    },
    thumbPlaceholder: {
      justifyContent: 'center',
      alignItems: 'center',
    },
    thumbPlaceholderText: {
      color: colors.textSubtle,
      fontSize: 12,
    },
    info: {
      flex: 1,
      padding: 12,
      justifyContent: 'center',
    },
    title: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '600',
      marginBottom: 4,
    },
    author: {
      color: colors.textSecondary,
      fontSize: 14,
      marginBottom: 2,
    },
    meta: {
      color: colors.textMuted,
      fontSize: 12,
    },
  });
