import React, { useRef, useState, useSyncExternalStore } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useThemedStyles, type AppColors } from '../../../app/theme';
import { formatSeconds } from '../utils/playback';
import type { PlaybackClock } from '../utils/playbackClock';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/** Draggable progress slider with time display. */
export function ProgressSlider({
  clock,
  duration,
  onSeekTo,
}: {
  clock: PlaybackClock;
  duration: number;
  onSeekTo: (seconds: number) => void;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const currentTime = useSyncExternalStore(clock.subscribe, clock.get);
  const [seekRatio, setSeekRatio] = useState<number | null>(null);
  const widthRef = useRef(0);
  const latestRef = useRef({ duration, onSeekTo });
  latestRef.current = { duration, onSeekTo };

  const ratio = duration > 0 ? clamp01(currentTime / duration) : 0;
  const displayRatio = seekRatio !== null ? seekRatio : ratio;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        if (widthRef.current > 0 && latestRef.current.duration > 0) {
          setSeekRatio(clamp01(e.nativeEvent.locationX / widthRef.current));
        }
      },
      onPanResponderMove: (e) => {
        if (widthRef.current > 0) {
          setSeekRatio(clamp01(e.nativeEvent.locationX / widthRef.current));
        }
      },
      onPanResponderRelease: (e) => {
        const w = widthRef.current;
        const { duration: d, onSeekTo: seek } = latestRef.current;
        if (w > 0 && d > 0) {
          seek(clamp01(e.nativeEvent.locationX / w) * d);
        }
        setSeekRatio(null);
      },
      onPanResponderTerminate: () => setSeekRatio(null),
    })
  ).current;

  const pct: `${number}%` = `${displayRatio * 100}%`;

  return (
    <View style={styles.row}>
      <Text style={styles.time}>{formatSeconds(currentTime)}</Text>
      <View
        testID="progress-track"
        style={styles.track}
        hitSlop={TRACK_HIT_SLOP}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t('player:position')}
        accessibilityValue={{
          text: t('player:positionValue', {
            position: formatSeconds(currentTime),
            duration: formatSeconds(duration),
          }),
        }}
        accessibilityActions={SEEK_ACTIONS}
        onAccessibilityAction={e => {
          const step = e.nativeEvent.actionName === 'increment' ? 10 : -10;
          onSeekTo(Math.max(0, Math.min(duration, currentTime + step)));
        }}
        onLayout={(e: LayoutChangeEvent) => {
          widthRef.current = e.nativeEvent.layout.width;
        }}
        {...panResponder.panHandlers}
      >
        {/* locationX is relative to the touched view, so only the track may be touched. */}
        <View pointerEvents="none" style={styles.rail} />
        <View pointerEvents="none" style={[styles.fill, { width: pct }]} />
        <View pointerEvents="none" style={[styles.thumb, { left: pct }]} />
      </View>
      <Text style={styles.time}>{formatSeconds(duration)}</Text>
    </View>
  );
}

const TRACK_HIT_SLOP = { top: 8, bottom: 12 };
const SEEK_ACTIONS = [{ name: 'increment' }, { name: 'decrement' }];

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingTop: 8,
      paddingBottom: 4,
      gap: 8,
    },
    time: {
      color: colors.onVideoBody,
      fontSize: 11,
      minWidth: 38,
      textAlign: 'center',
    },
    track: {
      flex: 1,
      height: 20,
      position: 'relative',
      justifyContent: 'center',
    },
    rail: {
      position: 'absolute',
      left: 0,
      right: 0,
      height: 4,
      backgroundColor: colors.videoRail,
      borderRadius: 2,
    },
    fill: {
      position: 'absolute',
      left: 0,
      height: 4,
      backgroundColor: colors.videoAccent,
      borderRadius: 2,
    },
    thumb: {
      position: 'absolute',
      width: 14,
      height: 14,
      borderRadius: 7,
      backgroundColor: colors.onVideo,
      top: 3,
      marginLeft: -7,
    },
  });
