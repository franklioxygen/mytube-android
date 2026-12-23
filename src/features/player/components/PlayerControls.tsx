import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useThemedStyles, type AppColors } from '../../../app/theme';
import type { Player } from '../hooks/usePlayer';
import { ControlButton } from './ControlButton';
import { ProgressSlider } from './ProgressSlider';

const SEEK_BUTTONS = [
  { icon: 'keyboard-double-arrow-left', labelKey: 'player:back10Minutes', seconds: -600 },
  { icon: 'fast-rewind', labelKey: 'player:back1Minute', seconds: -60 },
  { icon: 'replay-10', labelKey: 'player:back10Seconds', seconds: -10 },
  { icon: 'forward-10', labelKey: 'player:forward10Seconds', seconds: 10 },
  { icon: 'fast-forward', labelKey: 'player:forward1Minute', seconds: 60 },
  { icon: 'keyboard-double-arrow-right', labelKey: 'player:forward10Minutes', seconds: 600 },
] as const;

/** Progress bar with the playback toggles, and the row of seek buttons. */
export function PlayerControls({
  player,
  hasSubtitles,
  onOpenSpeed,
}: {
  player: Player;
  hasSubtitles: boolean;
  onOpenSpeed: () => void;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { isPaused, isFullscreen, playbackRate } = player;
  return (
    <View style={styles.bar}>
      <View style={styles.progressRow}>
        <ControlButton
          icon={isPaused ? 'play-arrow' : 'pause'}
          label={isPaused ? t('player:play') : t('player:pause')}
          onPress={player.togglePlay}
        />
        <View style={styles.sliderWrap}>
          <ProgressSlider
            clock={player.clock}
            duration={player.duration}
            onSeekTo={player.seekTo}
          />
        </View>
        {hasSubtitles && (
          <ControlButton
            icon="subtitles"
            label={t('player:subtitles')}
            active={player.subtitlesEnabled}
            onPress={player.toggleSubtitles}
          />
        )}
        <ControlButton
          icon="repeat"
          label={t('player:loop')}
          active={player.isLooping}
          onPress={player.toggleLoop}
        />
        <ControlButton
          icon={isFullscreen ? 'fullscreen-exit' : 'fullscreen'}
          label={isFullscreen ? t('player:exitFullscreen') : t('player:fullscreen')}
          onPress={player.toggleFullscreen}
        />
      </View>
      <View style={styles.seekRow}>
        {SEEK_BUTTONS.map(({ icon, labelKey, seconds }) => (
          <ControlButton
            key={seconds}
            variant="seek"
            icon={icon}
            label={t(labelKey)}
            onPress={() => player.seekBy(seconds)}
          />
        ))}
        <ControlButton
          variant="seek"
          label={t('player:speedLabel', { rate: playbackRate })}
          onPress={onOpenSpeed}
        >
          <Text style={styles.speedText}>{`${playbackRate}×`}</Text>
        </ControlButton>
      </View>
    </View>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    bar: {
      backgroundColor: colors.videoControls,
      paddingBottom: 8,
    },
    progressRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 4,
    },
    sliderWrap: {
      flex: 1,
    },
    seekRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      paddingVertical: 4,
      paddingHorizontal: 4,
      gap: 8,
    },
    speedText: {
      color: colors.onVideo,
      fontSize: 13,
      fontWeight: '700',
    },
  });
