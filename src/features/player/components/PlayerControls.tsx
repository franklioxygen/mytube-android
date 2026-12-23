import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Player } from '../hooks/usePlayer';
import { ControlButton } from './ControlButton';
import { ProgressSlider } from './ProgressSlider';

const SEEK_BUTTONS = [
  { icon: 'keyboard-double-arrow-left', label: 'Back 10 minutes', seconds: -600 },
  { icon: 'fast-rewind', label: 'Back 1 minute', seconds: -60 },
  { icon: 'replay-10', label: 'Back 10 seconds', seconds: -10 },
  { icon: 'forward-10', label: 'Forward 10 seconds', seconds: 10 },
  { icon: 'fast-forward', label: 'Forward 1 minute', seconds: 60 },
  { icon: 'keyboard-double-arrow-right', label: 'Forward 10 minutes', seconds: 600 },
];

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
  const { isPaused, isFullscreen, playbackRate } = player;
  return (
    <View style={styles.bar}>
      <View style={styles.progressRow}>
        <ControlButton
          icon={isPaused ? 'play-arrow' : 'pause'}
          label={isPaused ? 'Play' : 'Pause'}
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
            label="Subtitles"
            active={player.subtitlesEnabled}
            onPress={player.toggleSubtitles}
          />
        )}
        <ControlButton
          icon="repeat"
          label="Loop"
          active={player.isLooping}
          onPress={player.toggleLoop}
        />
        <ControlButton
          icon={isFullscreen ? 'fullscreen-exit' : 'fullscreen'}
          label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          onPress={player.toggleFullscreen}
        />
      </View>
      <View style={styles.seekRow}>
        {SEEK_BUTTONS.map(({ icon, label, seconds }) => (
          <ControlButton
            key={seconds}
            variant="seek"
            icon={icon}
            label={label}
            onPress={() => player.seekBy(seconds)}
          />
        ))}
        <ControlButton
          variant="seek"
          label={`Playback speed, ${playbackRate}×`}
          onPress={onOpenSpeed}
        >
          <Text style={styles.speedText}>{`${playbackRate}×`}</Text>
        </ControlButton>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: '#111',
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
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
});
