import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import type { Video } from '../../../types';
import type { ClampedText } from '../hooks/useClampedText';

const STARS = [1, 2, 3, 4, 5];
const STAR_HIT_SLOP = { top: 10, bottom: 10 };

/** Title, rating and view count. */
export function VideoHeader({
  video,
  titleClamp,
  rating,
  onRate,
}: {
  video: Video;
  titleClamp: ClampedText;
  rating: number | null;
  /** Undefined if the user may not rate. */
  onRate: ((rating: number) => void) | undefined;
}) {
  const { clamped, expanded } = titleClamp;
  return (
    <View style={styles.section}>
      <TouchableOpacity
        style={styles.titleRow}
        onPress={titleClamp.toggle}
        activeOpacity={clamped ? 0.6 : 1}
        disabled={!clamped}
        accessibilityRole={clamped ? 'button' : undefined}
        accessibilityState={clamped ? { expanded } : undefined}
        accessibilityLabel={video.title}
      >
        <View style={styles.titleTextWrap}>
          <Text style={[styles.title, styles.titleHidden]} onTextLayout={titleClamp.onMeasure}>
            {video.title}
          </Text>
          <Text style={styles.title} numberOfLines={titleClamp.numberOfLines}>
            {video.title}
          </Text>
        </View>
        {clamped && (
          <MaterialIcons
            name={expanded ? 'expand-less' : 'expand-more'}
            size={22}
            color="#aaa"
            style={styles.titleChevron}
          />
        )}
      </TouchableOpacity>

      <View style={styles.ratingRow}>
        <RatingStars rating={rating} onRate={onRate} />
        {rating == null && onRate != null && (
          <Text style={styles.ratingHint}>Rate this video</Text>
        )}
        <View style={styles.ratingSpacer} />
        {video.viewCount != null && (
          <Text style={styles.viewCountText}>{video.viewCount.toLocaleString()} views</Text>
        )}
      </View>
    </View>
  );
}

function RatingStars({
  rating,
  onRate,
}: {
  rating: number | null;
  onRate: ((rating: number) => void) | undefined;
}) {
  const stars = STARS.map(n => {
    const filled = rating != null && n <= rating;
    const icon = (
      <MaterialIcons
        name={filled ? 'star' : 'star-border'}
        size={22}
        color={filled ? '#f5c518' : '#666'}
      />
    );
    return onRate != null ? (
      <TouchableOpacity
        key={n}
        onPress={() => onRate(n)}
        style={styles.starButton}
        hitSlop={STAR_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={n === 1 ? 'Rate 1 star' : `Rate ${n} stars`}
        accessibilityState={{ selected: rating === n }}
      >
        {icon}
      </TouchableOpacity>
    ) : (
      <View key={n} style={styles.starButton}>
        {icon}
      </View>
    );
  });
  if (onRate != null) return <View style={styles.starsRow}>{stars}</View>;
  return (
    <View
      style={styles.starsRow}
      accessible
      accessibilityLabel={rating == null ? 'Not rated' : `Rated ${rating} of 5 stars`}
    >
      {stars}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  titleTextWrap: {
    flex: 1,
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24,
  },
  titleHidden: {
    position: 'absolute',
    opacity: 0,
    zIndex: -1,
    marginBottom: 0,
  },
  titleChevron: {
    marginLeft: 6,
    marginTop: 1,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  starButton: {
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  ratingHint: {
    color: '#888',
    fontSize: 12,
    marginLeft: 8,
  },
  ratingSpacer: {
    flex: 1,
  },
  viewCountText: {
    color: '#888',
    fontSize: 13,
  },
});
