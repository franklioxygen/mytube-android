/**
 * Video detail: player, metadata, comments and Up Next.
 */

import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useThemedStyles, type AppColors } from '../../../app/theme';
import { useAuth } from '../../../core/auth/AuthContext';
import { useSettingsQuery } from '../../../core/repositories';
import { canMutate } from '../../../core/utils/roleGate';
import { useVisibleVideos } from '../../../hooks/useVisibleVideos';
import { AddToCollectionDialog } from '../components/AddToCollectionDialog';
import { AuthorActions } from '../components/AuthorActions';
import { CommentsSection } from '../components/CommentsSection';
import { DeleteVideoDialog } from '../components/DeleteVideoDialog';
import { PlayerControls } from '../components/PlayerControls';
import { PlayerSurface } from '../components/PlayerSurface';
import { SpeedDialog } from '../components/SpeedDialog';
import { TagsRow } from '../components/TagsRow';
import { TagsSheet } from '../components/TagsSheet';
import { TextButton } from '../components/TextButton';
import { UpNextEmpty, UpNextHeader, UpNextItem } from '../components/UpNext';
import { VideoDescription } from '../components/VideoDescription';
import { VideoHeader } from '../components/VideoHeader';
import { VideoMetadata } from '../components/VideoMetadata';
import { useClampedText } from '../hooks/useClampedText';
import { usePlayer } from '../hooks/usePlayer';
import { useVideoComments } from '../hooks/useVideoComments';
import { useVideoDetail } from '../hooks/useVideoDetail';
import { useVideoRating } from '../hooks/useVideoRating';
import { useVideoTags } from '../hooks/useVideoTags';
import { getPlayerHeight, getUpNextVideos } from '../utils/playback';
import type { PlaybackCarryOver } from '../utils/playback';

interface VideoDetailScreenProps {
  videoId: string;
  onBack: () => void;
  onAuthorPress?: (authorName: string) => void;
  onVideoPress?: (videoId: string, playback: PlaybackCarryOver) => void;
  /** Player state carried over from the previous video. */
  playback?: PlaybackCarryOver;
}

type DialogName = 'speed' | 'tags' | 'collection' | 'delete';

/** Every video gets a fresh player: nothing from the previous one may leak in. */
export function VideoDetailScreen(props: VideoDetailScreenProps) {
  return <VideoDetail key={props.videoId} {...props} />;
}

function VideoDetail({
  videoId,
  onBack,
  onAuthorPress,
  onVideoPress,
  playback: carryOver,
}: VideoDetailScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { width, height } = useWindowDimensions();
  const isTabletLandscape = Math.min(width, height) >= 600 && width > height;
  const { role, loginRequired } = useAuth();
  const canWrite = canMutate(role, loginRequired);

  const { data: settings } = useSettingsQuery();
  const { data: videos = [] } = useVisibleVideos();
  const upNextVideos = useMemo(() => getUpNextVideos(videos, videoId), [videos, videoId]);

  const detail = useVideoDetail(videoId);
  const { video, playback, loading, error, load } = detail;
  const playbackUrl = playback?.url ?? '';
  const player = usePlayer({
    videoId,
    detail,
    canWrite,
    carryOver,
    defaultAutoPlay: settings == null ? undefined : Boolean(settings.defaultAutoPlay),
    nextVideoId: upNextVideos[0]?.id,
    onOpenVideo: onVideoPress,
  });

  const { rating, rate } = useVideoRating(videoId, video);
  const { tags, addTag, removeTag } = useVideoTags(videoId, video, canWrite);
  const comments = useVideoComments(videoId);
  const titleClamp = useClampedText(2);
  const descriptionClamp = useClampedText(3);
  const [viewport, setViewport] = useState<{ width: number; height: number } | null>(null);
  const [openDialog, setOpenDialog] = useState<DialogName | null>(null);

  const dialogProps = (name: DialogName) => ({
    visible: openDialog === name,
    // A request that finishes late must not close a dialog opened since.
    onClose: () => setOpenDialog(current => (current === name ? null : current)),
  });

  if (!video) {
    return (
      <View style={styles.centered}>
        {error == null ? (
          <>
            <ActivityIndicator size="large" />
            <Text style={styles.loadingText}>{t('loading')}</Text>
          </>
        ) : (
          <>
            <Text style={styles.errorText}>{error}</Text>
            <View style={styles.errorActions}>
              <TextButton label={t('actionRetry')} onPress={() => load()} />
              <TextButton label={t('actionBack')} onPress={onBack} />
            </View>
          </>
        )}
      </View>
    );
  }

  const upNextHeader = (
    <UpNextHeader
      autoPlayNext={player.autoPlayNext}
      onChangeAutoPlayNext={player.setAutoPlayNext}
    />
  );

  const mainColumn = (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      onLayout={e => setViewport(e.nativeEvent.layout)}
    >
      <PlayerSurface
        player={player}
        playback={playback}
        subtitles={video.subtitles}
        loading={loading}
        style={
          viewport && { height: getPlayerHeight(viewport), aspectRatio: undefined }
        }
      />
      {playbackUrl !== '' && (
        <PlayerControls
          player={player}
          hasSubtitles={(video.subtitles?.length ?? 0) > 0}
          onOpenSpeed={() => setOpenDialog('speed')}
        />
      )}
      <View style={styles.divider} />

      <VideoHeader
        video={video}
        titleClamp={titleClamp}
        rating={rating}
        onRate={canWrite ? rate : undefined}
      />
      <TagsRow
        tags={tags}
        canWrite={canWrite}
        onEdit={() => setOpenDialog('tags')}
        onRemove={removeTag}
      />
      <AuthorActions
        video={video}
        canWrite={canWrite}
        onAuthorPress={onAuthorPress}
        onAddToCollection={() => setOpenDialog('collection')}
        onDelete={() => setOpenDialog('delete')}
      />
      {typeof video.description === 'string' && video.description.trim() !== '' && (
        <VideoDescription text={video.description} clamp={descriptionClamp} />
      )}
      <View style={styles.divider} />

      <VideoMetadata
        video={video}
        playbackUrl={playbackUrl}
        resolution={player.resolution}
      />
      <View style={styles.divider} />

      <CommentsSection {...comments} />

      {!isTabletLandscape && (
        <>
          <View style={styles.divider} />
          <View style={styles.upNextInline}>
            {upNextHeader}
            {upNextVideos.length === 0 && <UpNextEmpty />}
            {upNextVideos.map(item => (
              <UpNextItem key={item.id} item={item} onPress={player.openUpNext} />
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );

  return (
    <View style={styles.container}>
      {/* Both layouts share these parents. Different ones would recreate the player
          when a tablet is turned, and it would restart where the video was opened. */}
      <View style={[styles.layout, isTabletLandscape && styles.layoutRow]}>
        <View style={styles.main}>{mainColumn}</View>
        {isTabletLandscape && (
          <View style={styles.upNextSidebar}>
            {upNextHeader}
            <FlatList
              data={upNextVideos}
              keyExtractor={item => item.id}
              renderItem={({ item }) => (
                <UpNextItem item={item} onPress={player.openUpNext} />
              )}
              ListEmptyComponent={UpNextEmpty}
            />
          </View>
        )}
      </View>

      <SpeedDialog
        {...dialogProps('speed')}
        playbackRate={player.playbackRate}
        onSelect={player.setPlaybackRate}
      />
      {canWrite && (
        <>
          <TagsSheet
            {...dialogProps('tags')}
            tags={tags}
            availableTags={Array.isArray(settings?.tags) ? settings.tags : NO_TAGS}
            onAdd={addTag}
            onRemove={removeTag}
          />
          <AddToCollectionDialog {...dialogProps('collection')} videoId={videoId} />
          <DeleteVideoDialog
            {...dialogProps('delete')}
            video={video}
            onDeleted={() => {
              player.stopTracking();
              onBack();
            }}
          />
        </>
      )}
    </View>
  );
}

const NO_TAGS: string[] = [];

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    centered: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
    },
    loadingText: {
      color: colors.textSecondary,
      marginTop: 12,
    },
    errorText: {
      color: colors.error,
      textAlign: 'center',
      marginBottom: 16,
    },
    errorActions: {
      flexDirection: 'row',
      gap: 12,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      paddingBottom: 32,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.border,
      marginVertical: 0,
    },
    upNextInline: {
      paddingTop: 4,
    },
    layout: {
      flex: 1,
    },
    layoutRow: {
      flexDirection: 'row',
    },
    main: {
      flex: 1,
    },
    upNextSidebar: {
      width: 340,
      borderLeftWidth: StyleSheet.hairlineWidth,
      borderLeftColor: colors.border,
      backgroundColor: colors.background,
    },
  });
