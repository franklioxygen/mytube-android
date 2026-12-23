import React from 'react';
import { Image, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';
import { formatDuration } from '../../../core/utils/formatDuration';
import { getThumbnailUrl } from '../../../core/utils/mediaUrl';
import type { Video } from '../../../types';

export function UpNextHeader({
  autoPlayNext,
  onChangeAutoPlayNext,
}: {
  autoPlayNext: boolean;
  onChangeAutoPlayNext: (value: boolean) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.header}>
      <Text style={styles.title}>{t('player:upNext')}</Text>
      <View style={styles.autoPlayRow}>
        <Text style={styles.autoPlayLabel}>{t('player:autoPlayNext')}</Text>
        <Switch
          value={autoPlayNext}
          onValueChange={onChangeAutoPlayNext}
          trackColor={{ false: colors.switchTrackOff, true: colors.primary }}
          thumbColor={colors.switchThumb}
          accessibilityLabel={t('player:autoPlayNext')}
        />
      </View>
    </View>
  );
}

export function UpNextEmpty() {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  return <Text style={styles.empty}>{t('player:upNextEmpty')}</Text>;
}

export function UpNextItem({
  item,
  onPress,
}: {
  item: Video;
  onPress: (videoId: string) => void;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const thumb = getThumbnailUrl(item);
  const views =
    item.viewCount != null
      ? t('player:views', { count: item.viewCount, formattedCount: item.viewCount })
      : null;
  return (
    <TouchableOpacity
      style={styles.item}
      onPress={() => onPress(item.id)}
      activeOpacity={0.7}
      accessibilityRole="button"
    >
      <View style={styles.thumbWrap}>
        {thumb ? (
          <Image source={{ uri: thumb }} style={styles.thumb} resizeMode="cover" />
        ) : (
          <View style={[styles.thumb, styles.thumbPlaceholder]} />
        )}
        {item.duration != null && (
          <View style={styles.durationBadge}>
            <Text style={styles.durationText}>{formatDuration(item.duration)}</Text>
          </View>
        )}
      </View>
      <View style={styles.info}>
        <Text style={styles.itemTitle} numberOfLines={2}>{item.title}</Text>
        {item.author != null && (
          <Text style={styles.itemAuthor} numberOfLines={1}>{item.author}</Text>
        )}
        <Text style={styles.itemMeta}>
          {[item.date, views].filter(Boolean).join(' · ')}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    title: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '700',
    },
    autoPlayRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    autoPlayLabel: {
      color: colors.textSecondary,
      fontSize: 12,
    },
    item: {
      flexDirection: 'row',
      padding: 8,
      gap: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderSubtle,
    },
    thumbWrap: {
      width: 120,
      aspectRatio: 16 / 9,
      position: 'relative',
      backgroundColor: colors.videoBackground,
      borderRadius: 4,
      overflow: 'hidden',
    },
    thumb: {
      width: '100%',
      height: '100%',
    },
    thumbPlaceholder: {
      backgroundColor: colors.thumbnailCompact,
    },
    durationBadge: {
      position: 'absolute',
      bottom: 4,
      right: 4,
      backgroundColor: colors.videoScrim,
      borderRadius: 3,
      paddingHorizontal: 4,
      paddingVertical: 1,
    },
    durationText: {
      color: colors.onVideo,
      fontSize: 11,
      fontWeight: '600',
    },
    info: {
      flex: 1,
      justifyContent: 'flex-start',
    },
    itemTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '600',
      marginBottom: 3,
      lineHeight: 18,
    },
    itemAuthor: {
      color: colors.textSecondary,
      fontSize: 12,
      marginBottom: 2,
    },
    itemMeta: {
      color: colors.textSubtle,
      fontSize: 11,
    },
    empty: {
      color: colors.textSubtle,
      padding: 16,
      textAlign: 'center',
    },
  });
