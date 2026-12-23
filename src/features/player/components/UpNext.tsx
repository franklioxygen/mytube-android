import React from 'react';
import { Image, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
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
  return (
    <View style={styles.header}>
      <Text style={styles.title}>{t('player:upNext')}</Text>
      <View style={styles.autoPlayRow}>
        <Text style={styles.autoPlayLabel}>{t('player:autoPlayNext')}</Text>
        <Switch
          value={autoPlayNext}
          onValueChange={onChangeAutoPlayNext}
          trackColor={SWITCH_TRACK_COLOR}
          thumbColor="#fff"
          accessibilityLabel={t('player:autoPlayNext')}
        />
      </View>
    </View>
  );
}

export function UpNextEmpty() {
  const { t } = useTranslation();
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

const SWITCH_TRACK_COLOR = { false: '#444', true: '#0a7ea4' };

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#333',
  },
  title: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  autoPlayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  autoPlayLabel: {
    color: '#aaa',
    fontSize: 12,
  },
  item: {
    flexDirection: 'row',
    padding: 8,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2a2a2a',
  },
  thumbWrap: {
    width: 120,
    aspectRatio: 16 / 9,
    position: 'relative',
    backgroundColor: '#000',
    borderRadius: 4,
    overflow: 'hidden',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  thumbPlaceholder: {
    backgroundColor: '#2a2a2a',
  },
  durationBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: 'rgba(0,0,0,0.8)',
    borderRadius: 3,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  durationText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  info: {
    flex: 1,
    justifyContent: 'flex-start',
  },
  itemTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 3,
    lineHeight: 18,
  },
  itemAuthor: {
    color: '#aaa',
    fontSize: 12,
    marginBottom: 2,
  },
  itemMeta: {
    color: '#666',
    fontSize: 11,
  },
  empty: {
    color: '#666',
    padding: 16,
    textAlign: 'center',
  },
});
