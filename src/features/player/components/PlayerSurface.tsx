import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Video, { SelectedTrackType, TextTrackType } from 'react-native-video';
import type { TextTracks } from 'react-native-video';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useTranslation } from 'react-i18next';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';
import { toAbsoluteUrl } from '../../../core/utils/mediaUrl';
import type { Video as VideoModel } from '../../../types';
import type { Player } from '../hooks/usePlayer';
import type { useVideoDetail } from '../hooks/useVideoDetail';
import { TextButton } from './TextButton';

/** The video itself with its paused, buffering and error overlays. */
export function PlayerSurface({
  player,
  playback,
  subtitles,
  loading,
  style,
}: {
  player: Player;
  playback: ReturnType<typeof useVideoDetail>['playback'];
  subtitles: VideoModel['subtitles'];
  loading: boolean;
  style: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { isPaused, playbackError, subtitlesEnabled } = player;

  const textTracks = useMemo(
    () =>
      (subtitles?.map(sub => ({
        title: sub.language,
        language: sub.language,
        type: sub.filename.endsWith('.vtt') ? TextTrackType.VTT : TextTrackType.SUBRIP,
        uri: toAbsoluteUrl(sub.path),
      })) ?? []) as TextTracks,
    [subtitles]
  );

  // Must stay stable during playback: a changed source restarts the native player.
  // Starting at the saved position natively avoids a seek after loading, which
  // would first report (and save) position 0.
  const source = useMemo(
    () => ({
      uri: playback?.url,
      startPosition: Math.floor((playback?.startSeconds ?? 0) * 1000),
      textTracks: textTracks.length > 0 ? textTracks : undefined,
    }),
    [playback, textTracks]
  );

  const selectedTextTrack = useMemo(
    () =>
      subtitlesEnabled && textTracks.length > 0
        ? { type: SelectedTrackType.INDEX, value: 0 }
        : { type: SelectedTrackType.DISABLED },
    [subtitlesEnabled, textTracks.length]
  );

  if (!playback?.url) {
    return (
      <View style={[styles.container, styles.placeholder, style]}>
        {loading ? (
          <ActivityIndicator size="large" />
        ) : (
          <Text style={styles.placeholderText}>{t('player:noPlaybackUrl')}</Text>
        )}
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <Video
        key={playback.id}
        ref={player.videoRef}
        source={source}
        style={styles.video}
        paused={player.playerPaused}
        rate={player.playbackRate}
        repeat={player.isLooping}
        // Fullscreen shows only the native view, so it needs native controls.
        controls={player.isFullscreen}
        selectedTextTrack={selectedTextTrack}
        {...player.videoEvents}
      />
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={player.togglePlay}
        importantForAccessibility="no"
      />
      {playbackError != null ? (
        <View style={styles.error}>
          <Text style={styles.errorText}>{t('player:playbackFailed')}</Text>
          {playbackError !== '' && (
            <Text style={styles.errorDetail} numberOfLines={2}>
              {playbackError}
            </Text>
          )}
          <TextButton
            label={loading ? t('loading') : t('actionRetry')}
            onPress={player.retry}
            disabled={loading}
          />
        </View>
      ) : isPaused ? (
        <View style={styles.indicator} pointerEvents="none">
          <MaterialIcons name="play-arrow" size={72} color={colors.onVideoSoft} />
        </View>
      ) : player.isBuffering ? (
        <View style={styles.indicator} pointerEvents="none">
          <ActivityIndicator
            size="large"
            color={colors.onVideo}
            accessibilityLabel={t('player:buffering')}
          />
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    container: {
      width: '100%',
      aspectRatio: 16 / 9,
      backgroundColor: colors.videoBackground,
    },
    video: {
      width: '100%',
      height: '100%',
      backgroundColor: colors.videoBackground,
    },
    indicator: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: 'center',
      alignItems: 'center',
    },
    error: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: 'center',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 24,
      backgroundColor: colors.videoScrim,
    },
    errorText: {
      color: colors.onVideo,
      fontSize: 14,
      fontWeight: '600',
      textAlign: 'center',
    },
    errorDetail: {
      color: colors.onVideoSecondary,
      fontSize: 12,
      textAlign: 'center',
    },
    placeholder: {
      justifyContent: 'center',
      alignItems: 'center',
    },
    placeholderText: {
      color: colors.onVideoSubtle,
    },
  });
