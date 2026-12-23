/**
 * Video detail: metadata, playback, comments, view/progress/rate.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Pressable,
  FlatList,
  Linking,
  Image,
  useWindowDimensions,
  Share,
  TextInput,
} from 'react-native';
import Video, { TextTrackType, SelectedTrackType } from 'react-native-video';
import type {
  VideoRef,
  TextTracks,
  OnLoadData,
  OnProgressData,
  OnVideoErrorData,
} from 'react-native-video';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  getVideoComments,
  postVideoView,
  putVideoProgress,
  postVideoRate,
  putVideo,
  deleteVideo,
} from '../../../core/api/endpoints/videos';
import {
  SettingsRepository,
  settingsQueryKeys,
  VideoRepository,
  videoQueryKeys,
} from '../../../core/repositories';
import { getAuthorAvatarUrl, toAbsoluteUrl } from '../../../core/utils/mediaUrl';
import { useAuth } from '../../../core/auth/AuthContext';
import { canMutate } from '../../../core/utils/roleGate';
import { CollectionRepository, collectionQueryKeys } from '../../../core/repositories';
import { useSnackbar } from '../../../app/providers';
import type { Comment, Collection } from '../../../types';
import { ControlButton } from '../components/ControlButton';
import { ProgressSlider } from '../components/ProgressSlider';
import { UpNextEmpty, UpNextHeader, UpNextItem } from '../components/UpNext';
import { usePlaybackState } from '../hooks/usePlaybackState';
import { useVideoDetail } from '../hooks/useVideoDetail';
import {
  formatDate,
  getPlayerHeight,
  getUpNextVideos,
  isHttpUrl,
} from '../utils/playback';
import type { PlaybackCarryOver } from '../utils/playback';
import { createPlaybackClock } from '../utils/playbackClock';
import {
  createLatestValueWriter,
  createProgressWriter,
  createViewCounter,
} from '../utils/writers';

interface VideoDetailScreenProps {
  videoId: string;
  onBack: () => void;
  onAuthorPress?: (authorName: string) => void;
  onVideoPress?: (videoId: string, playback: PlaybackCarryOver) => void;
  /** Player state carried over from the previous video. */
  playback?: PlaybackCarryOver;
}

const CLOSE_HIT_SLOP = 12;
const ACTION_HIT_SLOP = { top: 6, bottom: 6, left: 3, right: 3 };
const STAR_HIT_SLOP = { top: 10, bottom: 10 };
const TAG_REMOVE_HIT_SLOP = { top: 12, bottom: 12, left: 4, right: 12 };

function resolveFromHeight(h: number): string {
  if (h >= 2160) return '4K';
  if (h >= 1440) return '1440P';
  if (h >= 1080) return '1080P';
  if (h >= 720) return '720P';
  if (h >= 480) return '480P';
  if (h >= 360) return '360P';
  if (h >= 240) return '240P';
  return `${h}P`;
}

function sourceLabel(source: string | undefined): string {
  if (!source) return 'Unknown';
  return source.charAt(0).toUpperCase() + source.slice(1);
}

function runAsync(task: Promise<unknown>): void {
  task.catch(() => {});
}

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
  const { width, height } = useWindowDimensions();
  const shortEdge = Math.min(width, height);
  const isTabletLandscape = shortEdge >= 600 && width > height;

  const { role, loginRequired } = useAuth();
  const canWrite = canMutate(role, loginRequired);
  const queryClient = useQueryClient();
  const { show, showError } = useSnackbar();

  // Modal states
  const [addToCollectionModalVisible, setAddToCollectionModalVisible] = useState(false);
  const [speedModalVisible, setSpeedModalVisible] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [tagsModalVisible, setTagsModalVisible] = useState(false);

  // Playback state
  const [playbackRate, setPlaybackRate] = useState(carryOver?.playbackRate ?? 1);
  const [autoPlayNext, setAutoPlayNext] = useState(carryOver?.autoPlayNext ?? false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(
    carryOver?.subtitlesEnabled ?? false
  );
  const [duration, setDuration] = useState(0);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [viewport, setViewport] = useState<{ width: number; height: number } | null>(null);

  // Data state
  const { video, playback, authorChannelUrl, loading, error, load } =
    useVideoDetail(videoId);
  const playbackUrl = playback?.url ?? '';
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [rating, setRating] = useState<number | null>(null);
  const [videoResolution, setVideoResolution] = useState<string | null>(null);

  // Description + tags state
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [descriptionClamped, setDescriptionClamped] = useState(false);
  const [titleExpanded, setTitleExpanded] = useState(false);
  const [titleClamped, setTitleClamped] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [localTags, setLocalTags] = useState<string[]>([]);

  const videoRef = useRef<VideoRef>(null);
  const nextAfterFullscreenRef = useRef<string | null>(null);
  const [clock] = useState(createPlaybackClock);
  const [progressWriter] = useState(() =>
    createProgressWriter(seconds => putVideoProgress(videoId, seconds))
  );
  const [countView] = useState(() => createViewCounter(() => postVideoView(videoId)));
  const [ratingWriter] = useState(() =>
    createLatestValueWriter<number | null>({
      initial: null,
      write: async value => {
        if (value != null) await postVideoRate(videoId, value);
      },
      onChange: setRating,
      onError: e =>
        showError((e as { message?: string }).message ?? 'Failed to save rating'),
    })
  );
  const [tagsWriter] = useState(() =>
    createLatestValueWriter<string[]>({
      initial: [],
      write: tags => putVideo(videoId, { tags }),
      onChange: setLocalTags,
      onSaved: () => {
        queryClient.invalidateQueries({ queryKey: videoQueryKeys.all });
        show('Tags updated.');
      },
      onError: e =>
        showError((e as { message?: string }).message ?? 'Failed to update tags'),
    })
  );

  const { data: collections = [] } = useQuery({
    queryKey: collectionQueryKeys.all,
    queryFn: () => CollectionRepository.getCollections(),
    select: list => (Array.isArray(list) ? list : []),
    enabled: addToCollectionModalVisible,
  });

  const { data: settings } = useQuery({
    queryKey: settingsQueryKeys.settings,
    queryFn: () => SettingsRepository.getSettings(),
  });
  const {
    isPaused,
    playerPaused,
    suspended,
    isBuffering,
    isPlayingRef,
    endedRef,
    setIsPaused,
    handleNativePlayingChange,
    handleBuffer,
    handleEnded,
    resetNativeState,
  } = usePlaybackState({
    autoStart: carryOver?.autoPlay ?? false,
    defaultAutoPlay: settings == null ? undefined : Boolean(settings.defaultAutoPlay),
  });
  const availableTags: string[] = useMemo(
    () => (Array.isArray(settings?.tags) ? settings.tags : []),
    [settings]
  );

  const { data: allVideos = [] } = useQuery({
    queryKey: videoQueryKeys.all,
    queryFn: () => VideoRepository.getVideos(),
    select: list => (Array.isArray(list) ? list : []),
  });
  const upNextVideos = useMemo(
    () => getUpNextVideos(allVideos, videoId),
    [allVideos, videoId]
  );

  const addToCollectionMutation = useMutation({
    mutationFn: (collectionId: string) =>
      CollectionRepository.updateCollection(collectionId, { videoId, action: 'add' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: collectionQueryKeys.all });
      setAddToCollectionModalVisible(false);
      show('Added to collection.');
    },
    onError: (err: { message?: string }) => {
      showError(err.message ?? 'Failed to add to collection');
    },
  });

  useEffect(() => {
    if (video == null) return;
    ratingWriter.reset(video.rating ?? null);
    tagsWriter.reset(video.tags ?? []);
  }, [video, ratingWriter, tagsWriter]);

  useEffect(() => {
    if (playback != null) clock.set(playback.startSeconds);
  }, [playback, clock]);

  const handleLoadComments = useCallback(async () => {
    setCommentsLoading(true);
    try {
      const list = await getVideoComments(videoId);
      setComments(Array.isArray(list) ? list : []);
      setCommentsLoaded(true);
    } catch {
      showError('Failed to load comments.');
    } finally {
      setCommentsLoading(false);
    }
  }, [videoId, showError]);

  // Save on pause, when leaving the screen or app, and on unmount.
  useEffect(() => {
    if (playerPaused) progressWriter.flush();
  }, [playerPaused, suspended, progressWriter]);
  useEffect(() => () => progressWriter.flush(), [progressWriter]);

  const handleProgress = ({ currentTime }: OnProgressData) => {
    if (endedRef.current) return;
    clock.set(currentTime);
    // Events while paused or loading are not something the user watched.
    if (canWrite && isPlayingRef.current) progressWriter.record(currentTime);
  };

  const handlePlayingChange = ({ isPlaying }: { isPlaying: boolean }) => {
    // Visitors may not post views.
    if (isPlaying && canWrite) countView();
    handleNativePlayingChange(isPlaying);
  };

  const handleSeekTo = (seconds: number) => {
    const target = Math.max(0, duration > 0 ? Math.min(seconds, duration) : seconds);
    videoRef.current?.seek(target);
    endedRef.current = false;
    clock.set(target);
    if (canWrite) progressWriter.record(target);
  };
  const handleSeek = (offsetSeconds: number) => handleSeekTo(clock.get() + offsetSeconds);

  const openUpNext = (id: string, autoPlay: boolean) => {
    onVideoPress?.(id, { autoPlay, autoPlayNext, playbackRate, subtitlesEnabled });
  };
  const handleUpNextPress = (id: string) => openUpNext(id, !isPaused);

  const handleVideoEnd = () => {
    if (isLooping) return;
    handleEnded();
    clock.set(0);
    if (canWrite) {
      progressWriter.record(0);
      progressWriter.flush();
    }
    const next = upNextVideos[0];
    if (!autoPlayNext || next == null) return;
    if (isFullscreen) {
      // The native fullscreen dialog outlives the player view, so close it first.
      nextAfterFullscreenRef.current = next.id;
      videoRef.current?.dismissFullscreenPlayer();
    } else {
      openUpNext(next.id, true);
    }
  };

  const handleFullscreenDismissed = () => {
    setIsFullscreen(false);
    const next = nextAfterFullscreenRef.current;
    nextAfterFullscreenRef.current = null;
    if (next != null) openUpNext(next, true);
  };

  const handlePlaybackError = ({ error: details }: OnVideoErrorData) => {
    resetNativeState();
    setPlaybackError(details.errorString ?? '');
    if (isFullscreen) videoRef.current?.dismissFullscreenPlayer();
  };

  /** Reloads the video too: a signed URL may have expired. */
  const handleRetryPlayback = async () => {
    const result = await load(clock.get());
    if (result === 'loaded') {
      resetNativeState();
      setPlaybackError(null);
    } else if (result === 'failed') {
      showError('Could not reload the video.');
    }
  };

  const handleTogglePlay = () => {
    if (playbackError != null) {
      setIsPaused(false);
      if (!loading) runAsync(handleRetryPlayback());
      return;
    }
    // The native player stays at the end until it is told to seek.
    if (isPaused && endedRef.current) handleSeekTo(0);
    setIsPaused(!isPaused);
  };

  const handleToggleFullscreen = () => {
    if (isFullscreen) {
      videoRef.current?.dismissFullscreenPlayer();
    } else {
      videoRef.current?.presentFullscreenPlayer();
    }
  };

  const handleLoad = (data: OnLoadData) => {
    setDuration(data.duration);
    const { height: h } = data.naturalSize;
    if (h > 0) {
      setVideoResolution(resolveFromHeight(h));
    }
  };

  const openExternalUrl = async (url: string | null | undefined, failure: string) => {
    try {
      if (!isHttpUrl(url)) throw new Error('Unsupported URL');
      await Linking.openURL(url);
    } catch {
      showError(failure);
    }
  };

  // Playback URLs are LAN-only or signed, so only the source URL is ever shared.
  const sourceUrl = isHttpUrl(video?.sourceUrl) ? video.sourceUrl : null;

  const handleShare = async () => {
    if (!video) return;
    try {
      await Share.share({ title: video.title, message: sourceUrl ?? video.title });
    } catch {
      // user dismissed share sheet
    }
  };

  const handleShareSourceUrl = async () => {
    if (sourceUrl == null) {
      showError('No source URL available.');
      return;
    }
    try {
      await Share.share({ message: sourceUrl });
    } catch {
      // user dismissed
    }
  };

  const handleDeleteVideo = useCallback(async () => {
    if (!video || !canWrite) return;
    setIsDeleting(true);
    try {
      await deleteVideo(video.id);
      progressWriter.stop();
      queryClient.invalidateQueries({ queryKey: videoQueryKeys.all });
      setDeleteModalVisible(false);
      onBack();
    } catch (e) {
      showError((e as { message?: string }).message ?? 'Failed to delete video');
    } finally {
      setIsDeleting(false);
    }
  }, [video, canWrite, queryClient, onBack, showError, progressWriter]);

  const handleAddTag = (tag: string) => {
    const trimmed = tag.trim();
    const tags = tagsWriter.current();
    if (!canWrite || !trimmed || tags.includes(trimmed)) return;
    tagsWriter.submit([...tags, trimmed]);
    setTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    if (!canWrite) return;
    tagsWriter.submit(tagsWriter.current().filter(existing => existing !== tag));
  };

  const confirmRemoveTag = (tag: string) => {
    Alert.alert('Remove tag?', tag, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => handleRemoveTag(tag) },
    ]);
  };

  const subtitles = video?.subtitles;
  const textTracks = useMemo((): TextTracks => {
    return (subtitles?.map(sub => ({
      title: sub.language,
      language: sub.language,
      type: sub.filename.endsWith('.vtt') ? TextTrackType.VTT : TextTrackType.SUBRIP,
      uri: toAbsoluteUrl(sub.path),
    })) ?? []) as TextTracks;
  }, [subtitles]);

  // Must stay stable during playback: a changed source restarts the native player.
  // Starting at the saved position natively avoids a seek after loading, which
  // would first report (and save) position 0.
  const videoSource = useMemo(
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

  const allTagOptions = useMemo(
    () => Array.from(new Set([...availableTags, ...localTags])).sort(),
    [availableTags, localTags]
  );

  const authorAvatarUrl = useMemo(
    () => (video ? getAuthorAvatarUrl(video) : ''),
    [video]
  );

  const formattedPublishDate = useMemo(
    () => formatDate(video?.date),
    [video]
  );
  const formattedAddedDate = formatDate(video?.addedAt);

  const playerSizeStyle = useMemo(
    () =>
      viewport == null
        ? null
        : { height: getPlayerHeight(viewport), aspectRatio: undefined },
    [viewport]
  );

  if (loading && !video) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading…</Text>
      </View>
    );
  }

  if (error != null && !video) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <View style={styles.errorActions}>
          <TouchableOpacity style={styles.backButton} onPress={() => runAsync(load())}>
            <Text style={styles.backButtonText}>{t('actionRetry')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.backButton} onPress={onBack}>
            <Text style={styles.backButtonText}>{t('actionBack')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (!video) return null;

  const hasDescription =
    typeof video.description === 'string' && video.description.trim().length > 0;

  const playerAndMeta = (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      onLayout={e => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setViewport({ width: w, height: h });
      }}
    >
      {/* ── 1. Video player ── */}
      {playbackUrl ? (
        <>
          <View style={[styles.videoContainer, playerSizeStyle]}>
            <Video
              key={playback?.id}
              ref={videoRef}
              source={videoSource}
              style={styles.video}
              paused={playerPaused}
              rate={playbackRate}
              repeat={isLooping}
              // Fullscreen shows only the native view, so it needs native controls.
              controls={isFullscreen}
              selectedTextTrack={selectedTextTrack}
              onLoad={handleLoad}
              onProgress={handleProgress}
              onPlaybackStateChanged={handlePlayingChange}
              onBuffer={({ isBuffering: buffering }) => handleBuffer(buffering)}
              onError={handlePlaybackError}
              onEnd={handleVideoEnd}
              onFullscreenPlayerDidPresent={() => setIsFullscreen(true)}
              onFullscreenPlayerDidDismiss={handleFullscreenDismissed}
            />
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={handleTogglePlay}
              importantForAccessibility="no"
            />
            {playbackError != null ? (
              <View style={styles.playbackError}>
                <Text style={styles.playbackErrorText}>This video could not be played.</Text>
                {playbackError !== '' && (
                  <Text style={styles.playbackErrorDetail} numberOfLines={2}>
                    {playbackError}
                  </Text>
                )}
                <TouchableOpacity
                  style={styles.backButton}
                  onPress={() => runAsync(handleRetryPlayback())}
                  disabled={loading}
                  accessibilityRole="button"
                >
                  <Text style={styles.backButtonText}>
                    {loading ? t('loading') : t('actionRetry')}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : isPaused ? (
              <View style={styles.pauseIndicator} pointerEvents="none">
                <MaterialIcons name="play-arrow" size={72} color="rgba(255,255,255,0.7)" />
              </View>
            ) : isBuffering ? (
              <View style={styles.pauseIndicator} pointerEvents="none">
                <ActivityIndicator size="large" color="#fff" accessibilityLabel="Buffering" />
              </View>
            ) : null}
          </View>

          {/* ── 2. Progress bar + inline toggles ── */}
          <View style={styles.controlsBar}>
            <View style={styles.progressControlRow}>
              <ControlButton
                icon={isPaused ? 'play-arrow' : 'pause'}
                label={isPaused ? 'Play' : 'Pause'}
                onPress={handleTogglePlay}
              />
              <View style={styles.progressSliderWrap}>
                <ProgressSlider clock={clock} duration={duration} onSeekTo={handleSeekTo} />
              </View>
              {textTracks.length > 0 && (
                <ControlButton
                  icon="subtitles"
                  label="Subtitles"
                  active={subtitlesEnabled}
                  onPress={() => setSubtitlesEnabled(e => !e)}
                />
              )}
              <ControlButton
                icon="repeat"
                label="Loop"
                active={isLooping}
                onPress={() => setIsLooping(l => !l)}
              />
              <ControlButton
                icon={isFullscreen ? 'fullscreen-exit' : 'fullscreen'}
                label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                onPress={handleToggleFullscreen}
              />
            </View>
            <View style={styles.seekBar}>
              <ControlButton
                variant="seek"
                icon="keyboard-double-arrow-left"
                label="Back 10 minutes"
                onPress={() => handleSeek(-600)}
              />
              <ControlButton
                variant="seek"
                icon="fast-rewind"
                label="Back 1 minute"
                onPress={() => handleSeek(-60)}
              />
              <ControlButton
                variant="seek"
                icon="replay-10"
                label="Back 10 seconds"
                onPress={() => handleSeek(-10)}
              />
              <ControlButton
                variant="seek"
                icon="forward-10"
                label="Forward 10 seconds"
                onPress={() => handleSeek(10)}
              />
              <ControlButton
                variant="seek"
                icon="fast-forward"
                label="Forward 1 minute"
                onPress={() => handleSeek(60)}
              />
              <ControlButton
                variant="seek"
                icon="keyboard-double-arrow-right"
                label="Forward 10 minutes"
                onPress={() => handleSeek(600)}
              />
              <ControlButton
                variant="seek"
                label={`Playback speed, ${playbackRate}×`}
                onPress={() => setSpeedModalVisible(true)}
              >
                <Text style={styles.speedBtnText}>{`${playbackRate}×`}</Text>
              </ControlButton>
            </View>
          </View>
        </>
      ) : (
        <View style={[styles.videoContainer, styles.videoPlaceholder, playerSizeStyle]}>
          {loading ? (
            <ActivityIndicator size="large" />
          ) : (
            <Text style={styles.placeholderText}>No playback URL</Text>
          )}
        </View>
      )}

      {/* ── Divider ── */}
      <View style={styles.divider} />

      {/* ── 4. Title + rating ── */}
      <View style={styles.section}>
        <TouchableOpacity
          style={styles.titleRow}
          onPress={() => titleClamped && setTitleExpanded(e => !e)}
          activeOpacity={titleClamped ? 0.6 : 1}
          disabled={!titleClamped}
          accessibilityRole={titleClamped ? 'button' : undefined}
          accessibilityState={titleClamped ? { expanded: titleExpanded } : undefined}
          accessibilityLabel={video.title}
        >
          <View style={styles.titleTextWrap}>
            <Text
              style={[styles.title, styles.titleHidden]}
              onTextLayout={e => {
                if (!titleExpanded) {
                  setTitleClamped(e.nativeEvent.lines.length > 2);
                }
              }}
            >
              {video.title}
            </Text>
            <Text
              style={styles.title}
              numberOfLines={titleExpanded ? undefined : 2}
            >
              {video.title}
            </Text>
          </View>
          {titleClamped && (
            <MaterialIcons
              name={titleExpanded ? 'expand-less' : 'expand-more'}
              size={22}
              color="#aaa"
              style={styles.titleChevron}
            />
          )}
        </TouchableOpacity>

        <View style={styles.ratingRow}>
          <View
            style={styles.starsRow}
            accessible={!canWrite}
            accessibilityLabel={
              canWrite
                ? undefined
                : rating == null ? 'Not rated' : `Rated ${rating} of 5 stars`
            }
          >
            {[1, 2, 3, 4, 5].map(n => {
              const filled = rating != null && n <= rating;
              const iconColor = filled ? '#f5c518' : '#666';
              const iconName = filled ? 'star' : 'star-border';
              return canWrite ? (
                <TouchableOpacity
                  key={n}
                  onPress={() => ratingWriter.submit(n)}
                  style={styles.starButton}
                  hitSlop={STAR_HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel={n === 1 ? 'Rate 1 star' : `Rate ${n} stars`}
                  accessibilityState={{ selected: rating === n }}
                >
                  <MaterialIcons name={iconName} size={22} color={iconColor} />
                </TouchableOpacity>
              ) : (
                <View key={n} style={styles.starButton}>
                  <MaterialIcons name={iconName} size={22} color={iconColor} />
                </View>
              );
            })}
          </View>
          {rating == null && canWrite && (
            <Text style={styles.ratingHint}>Rate this video</Text>
          )}
          <View style={styles.ratingSpacer} />
          {video.viewCount != null && (
            <Text style={styles.viewCountText}>
              {video.viewCount.toLocaleString()} views
            </Text>
          )}
        </View>

      </View>

      {/* ── 5. Tags ── */}
      {canWrite && (
        <TouchableOpacity
          style={styles.tagsSection}
          onPress={() => setTagsModalVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Edit tags"
        >
          <MaterialIcons name="local-offer" size={15} color="#888" style={styles.tagsIcon} />
          {localTags.length === 0 ? (
            <Text style={styles.tagsPlaceholder}>Tags</Text>
          ) : (
            <View style={styles.tagsChips}>
              {localTags.map(tag => (
                <View key={tag} style={styles.tagChip}>
                  <Text style={styles.tagChipText}>{tag}</Text>
                  <TouchableOpacity
                    onPress={() => confirmRemoveTag(tag)}
                    hitSlop={TAG_REMOVE_HIT_SLOP}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove tag ${tag}`}
                  >
                    <MaterialIcons name="close" size={12} color="#aaa" />
                  </TouchableOpacity>
                </View>
              ))}
              <MaterialIcons name="add" size={16} color="#888" />
            </View>
          )}
        </TouchableOpacity>
      )}
      {!canWrite && localTags.length > 0 && (
        <View style={styles.tagsSection}>
          <MaterialIcons name="local-offer" size={15} color="#888" style={styles.tagsIcon} />
          <View style={styles.tagsChips}>
            {localTags.map(tag => (
              <View key={tag} style={styles.tagChip}>
                <Text style={styles.tagChipText}>{tag}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* ── 6. Author block + action buttons ── */}
      <View style={styles.authorActionsRow}>
        <TouchableOpacity
          style={styles.authorBlock}
          onPress={() => {
            if (video.author != null) onAuthorPress?.(video.author);
          }}
          activeOpacity={0.7}
          disabled={video.author == null || onAuthorPress == null}
          accessibilityRole="button"
        >
          <View style={styles.avatar}>
            {authorAvatarUrl ? (
              <Image source={{ uri: authorAvatarUrl }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarInitial}>
                {video.author ? video.author.charAt(0).toUpperCase() : 'A'}
              </Text>
            )}
          </View>
          <View style={styles.authorTextBlock}>
            <Text style={styles.authorName} numberOfLines={1}>
              {video.author ?? 'Unknown'}
            </Text>
            {formattedPublishDate != null && (
              <Text style={styles.authorDate}>{formattedPublishDate}</Text>
            )}
          </View>
        </TouchableOpacity>

        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={styles.iconActionBtn}
            hitSlop={ACTION_HIT_SLOP}
            accessibilityRole="button"
            onPress={() => runAsync(handleShareSourceUrl())}
            accessibilityLabel="Share source URL"
          >
            <MaterialIcons name="link" size={18} color="#aaa" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconActionBtn}
            hitSlop={ACTION_HIT_SLOP}
            accessibilityRole="button"
            onPress={() => runAsync(handleShare())}
            accessibilityLabel="Share"
          >
            <MaterialIcons name="share" size={18} color="#aaa" />
          </TouchableOpacity>
          {canWrite && (
            <TouchableOpacity
              style={styles.iconActionBtn}
              hitSlop={ACTION_HIT_SLOP}
              accessibilityRole="button"
              onPress={() => setAddToCollectionModalVisible(true)}
              accessibilityLabel="Add to collection"
            >
              <MaterialIcons name="add" size={18} color="#aaa" />
            </TouchableOpacity>
          )}
          {canWrite && (
            <TouchableOpacity
              style={[styles.iconActionBtn, styles.iconActionBtnDanger]}
              hitSlop={ACTION_HIT_SLOP}
              accessibilityRole="button"
              onPress={() => setDeleteModalVisible(true)}
              accessibilityLabel="Delete"
            >
              <MaterialIcons name="delete" size={18} color="#aaa" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* ── 7. Description ── */}
      {hasDescription && (
        <View style={styles.section}>
          <Text
            style={[styles.description, styles.descriptionHidden]}
            onTextLayout={e => {
              if (!descriptionExpanded) {
                setDescriptionClamped(e.nativeEvent.lines.length > 3);
              }
            }}
          >
            {video.description}
          </Text>
          <Text
            style={styles.description}
            numberOfLines={descriptionExpanded ? undefined : 3}
          >
            {video.description}
          </Text>
          {descriptionClamped && (
            <TouchableOpacity
              onPress={() => setDescriptionExpanded(e => !e)}
              style={styles.descriptionToggle}
            >
              <MaterialIcons
                name={descriptionExpanded ? 'expand-less' : 'expand-more'}
                size={18}
                color="#0a7ea4"
              />
              <Text style={styles.descriptionToggleText}>
                {descriptionExpanded ? 'Collapse' : 'Show more'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* ── Divider ── */}
      <View style={styles.divider} />

      {/* ── 8. Compact metadata bar ── */}
      <View style={styles.metadataBar}>
        {sourceUrl != null && (
          <TouchableOpacity
            style={styles.metaItem}
            onPress={() =>
              runAsync(openExternalUrl(sourceUrl, 'Could not open source URL.'))
            }
          >
            <MaterialIcons name="link" size={14} color="#0a7ea4" />
            <Text style={styles.metaItemLink}>Original Link</Text>
          </TouchableOpacity>
        )}
        {isHttpUrl(authorChannelUrl) && (
          <TouchableOpacity
            style={styles.metaItem}
            onPress={() =>
              runAsync(
                openExternalUrl(authorChannelUrl, 'Could not open author channel URL.')
              )
            }
          >
            <MaterialIcons name="person" size={14} color="#0a7ea4" />
            <Text style={styles.metaItemLink}>Author Channel</Text>
          </TouchableOpacity>
        )}
        {(playbackUrl || sourceUrl) && (
          <TouchableOpacity
            style={styles.metaItem}
            onPress={() =>
              runAsync(
                openExternalUrl(playbackUrl || sourceUrl, 'Could not open download URL.')
              )
            }
          >
            <MaterialIcons name="download" size={14} color="#0a7ea4" />
            <Text style={styles.metaItemLink}>Download</Text>
          </TouchableOpacity>
        )}
        {video.source != null && (
          <View style={styles.metaItem}>
            <MaterialIcons name="video-library" size={14} color="#888" />
            <Text style={styles.metaItemText}>{sourceLabel(video.source)}</Text>
          </View>
        )}
        {formattedAddedDate != null && (
          <View style={styles.metaItem}>
            <MaterialIcons name="calendar-today" size={14} color="#888" />
            <Text style={styles.metaItemText}>{formattedAddedDate}</Text>
          </View>
        )}
        {videoResolution != null && (
          <View style={styles.metaItem}>
            <MaterialIcons name="high-quality" size={14} color="#888" />
            <Text style={styles.metaItemText}>{videoResolution}</Text>
          </View>
        )}
      </View>

      {/* ── Divider ── */}
      <View style={styles.divider} />

      {/* ── 9. Latest Comments ── */}
      <View style={styles.commentsSection}>
        <View style={styles.commentsHeaderRow}>
          <Text style={styles.commentsTitle}>Latest Comments</Text>
          {!commentsLoaded && (
            <TouchableOpacity
              style={styles.showCommentsButton}
              onPress={() => runAsync(handleLoadComments())}
              disabled={commentsLoading}
            >
              <Text style={styles.showCommentsButtonText}>
                {commentsLoading ? 'Loading…' : 'Show Comments'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        {commentsLoaded && (
          comments.length === 0 ? (
            <Text style={styles.noComments}>No comments yet.</Text>
          ) : (
            comments.map(c => (
              <View key={c.id} style={styles.comment}>
                <Text style={styles.commentAuthor}>{c.author}</Text>
                <Text style={styles.commentContent}>{c.content}</Text>
              </View>
            ))
          )
        )}
      </View>

      {/* ── Divider ── */}
      {!isTabletLandscape && <View style={styles.divider} />}

      {/* ── 10. Up next (inline) ── */}
      {!isTabletLandscape && (
        <View style={styles.upNextInline}>
          <UpNextHeader autoPlayNext={autoPlayNext} onChangeAutoPlayNext={setAutoPlayNext} />
          {upNextVideos.length === 0 ? (
            <UpNextEmpty />
          ) : (
            upNextVideos.map(item => (
              <UpNextItem key={item.id} item={item} onPress={handleUpNextPress} />
            ))
          )}
        </View>
      )}
    </ScrollView>
  );

  const upNextSidebar = (
    <View style={styles.upNextSidebar}>
      <UpNextHeader autoPlayNext={autoPlayNext} onChangeAutoPlayNext={setAutoPlayNext} />
      <FlatList
        data={upNextVideos}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <UpNextItem item={item} onPress={handleUpNextPress} />}
        ListEmptyComponent={UpNextEmpty}
      />
    </View>
  );

  return (
    <View style={styles.container}>
      {isTabletLandscape ? (
        <View style={styles.tabletRow}>
          <View style={styles.tabletMain}>{playerAndMeta}</View>
          {upNextSidebar}
        </View>
      ) : (
        playerAndMeta
      )}

      {/* Add to collection modal */}
      <Modal
        visible={addToCollectionModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAddToCollectionModalVisible(false)}
      >
        <Pressable
          accessible={false}
          style={styles.modalOverlay}
          onPress={() => setAddToCollectionModalVisible(false)}
        >
          <Pressable accessible={false} style={styles.modalBox} onPress={e => e.stopPropagation()}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('modalAddToCollection')}</Text>
              <TouchableOpacity
                onPress={() => setAddToCollectionModalVisible(false)}
                hitSlop={CLOSE_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <MaterialIcons name="close" size={22} color="#aaa" />
              </TouchableOpacity>
            </View>
            {addToCollectionMutation.isError && (
              <Text style={styles.modalError}>
                {(addToCollectionMutation.error as { message?: string }).message}
              </Text>
            )}
            <FlatList
              data={collections}
              keyExtractor={(c: Collection) => c.id}
              renderItem={({ item }: { item: Collection }) => (
                <TouchableOpacity
                  style={styles.modalRow}
                  onPress={() => addToCollectionMutation.mutate(item.id)}
                  disabled={addToCollectionMutation.isPending}
                >
                  <Text style={styles.modalRowText}>
                    {item.name ?? item.title ?? item.id}
                  </Text>
                  <Text style={styles.modalRowMeta}>
                    {item.videos?.length ?? 0} videos
                  </Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <Text style={styles.modalEmpty}>{t('emptyCollections')}</Text>
              }
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Speed modal */}
      <Modal
        visible={speedModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSpeedModalVisible(false)}
      >
        <Pressable accessible={false} style={styles.speedOverlay} onPress={() => setSpeedModalVisible(false)}>
          <Pressable accessible={false} style={styles.speedModal} onPress={e => e.stopPropagation()}>
            <Text style={styles.speedModalTitle}>{t('modalPlaybackSpeed')}</Text>
            {[0.5, 0.75, 1, 1.25, 1.5, 2, 3].map(speed => (
              <TouchableOpacity
                key={speed}
                style={[styles.speedOption, playbackRate === speed && styles.speedOptionActive]}
                onPress={() => { setPlaybackRate(speed); setSpeedModalVisible(false); }}
                accessibilityRole="button"
                accessibilityState={{ selected: playbackRate === speed }}
              >
                <Text style={[styles.speedOptionText, playbackRate === speed && styles.speedOptionTextActive]}>
                  {speed === 1 ? '1× (Normal)' : `${speed}×`}
                </Text>
                {playbackRate === speed && (
                  <MaterialIcons name="check" size={18} color="#0a7ea4" />
                )}
              </TouchableOpacity>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Delete confirmation modal */}
      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteModalVisible(false)}
      >
        <Pressable accessible={false} style={styles.deleteOverlay} onPress={() => setDeleteModalVisible(false)}>
          <Pressable accessible={false} style={styles.deleteModal} onPress={e => e.stopPropagation()}>
            <Text style={styles.deleteModalTitle}>{t('modalDeleteVideoTitle')}</Text>
            <Text style={styles.deleteModalBody}>
              This will permanently delete "{video.title}". This action cannot be undone.
            </Text>
            <View style={styles.deleteModalButtons}>
              <TouchableOpacity
                style={styles.deleteCancelBtn}
                onPress={() => setDeleteModalVisible(false)}
              >
                <Text style={styles.deleteCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.deleteConfirmBtn, isDeleting && styles.deleteConfirmBtnDisabled]}
                onPress={() => runAsync(handleDeleteVideo())}
                disabled={isDeleting}
              >
                <Text style={styles.deleteConfirmBtnText}>
                  {isDeleting ? 'Deleting…' : 'Delete'}
                </Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Tags modal */}
      <Modal
        visible={tagsModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setTagsModalVisible(false)}
      >
        <Pressable accessible={false} style={styles.tagsOverlay} onPress={() => setTagsModalVisible(false)}>
          <Pressable accessible={false} style={styles.tagsModal} onPress={e => e.stopPropagation()}>
            <View style={styles.tagsModalHeader}>
              <Text style={styles.tagsModalTitle}>Tags</Text>
              <TouchableOpacity
                onPress={() => setTagsModalVisible(false)}
                hitSlop={CLOSE_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <MaterialIcons name="close" size={22} color="#aaa" />
              </TouchableOpacity>
            </View>

            <View style={styles.tagsModalCurrentSection}>
              <Text style={styles.tagsModalSectionLabel}>Current tags</Text>
              {localTags.length === 0 ? (
                <Text style={styles.tagsModalEmpty}>No tags yet.</Text>
              ) : (
                <View style={styles.tagsChips}>
                  {localTags.map(tag => (
                    <TouchableOpacity
                      key={tag}
                      style={styles.tagChipRemovable}
                      onPress={() => handleRemoveTag(tag)}
                      hitSlop={3}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove tag ${tag}`}
                    >
                      <Text style={styles.tagChipText}>{tag}</Text>
                      <MaterialIcons name="close" size={12} color="#aaa" style={styles.tagRemoveIcon} />
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.tagsInputRow}>
              <TextInput
                style={styles.tagsInput}
                value={tagInput}
                onChangeText={setTagInput}
                placeholder="Add a tag…"
                placeholderTextColor="#666"
                returnKeyType="done"
                onSubmitEditing={() => handleAddTag(tagInput)}
                autoCorrect={false}
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={styles.tagsInputAddBtn}
                onPress={() => handleAddTag(tagInput)}
                disabled={!tagInput.trim()}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Add tag"
              >
                <MaterialIcons name="add" size={22} color={tagInput.trim() ? '#0a7ea4' : '#555'} />
              </TouchableOpacity>
            </View>

            {allTagOptions.filter(option => !localTags.includes(option)).length > 0 && (
              <View style={styles.tagsModalSuggestSection}>
                <Text style={styles.tagsModalSectionLabel}>Suggestions</Text>
                <View style={styles.tagsChips}>
                  {allTagOptions
                    .filter(option => !localTags.includes(option))
                    .filter(option => !tagInput || option.toLowerCase().includes(tagInput.toLowerCase()))
                    .map(tag => (
                      <TouchableOpacity
                        key={tag}
                        style={styles.tagSuggestionChip}
                        onPress={() => handleAddTag(tag)}
                      >
                        <Text style={styles.tagSuggestionText}>{tag}</Text>
                      </TouchableOpacity>
                    ))}
                </View>
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a1a',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    color: '#aaa',
    marginTop: 12,
  },
  errorText: {
    color: '#f66',
    textAlign: 'center',
    marginBottom: 16,
  },
  errorActions: {
    flexDirection: 'row',
    gap: 12,
  },
  backButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#333',
    borderRadius: 8,
  },
  backButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  videoContainer: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
  },
  video: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000',
  },
  pauseIndicator: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playbackError: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  playbackErrorText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  playbackErrorDetail: {
    color: '#aaa',
    fontSize: 12,
    textAlign: 'center',
  },
  videoPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    color: '#666',
  },
  controlsBar: {
    backgroundColor: '#111',
    paddingBottom: 8,
  },
  progressControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  progressSliderWrap: {
    flex: 1,
  },
  seekBar: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 4,
    gap: 8,
  },
  speedBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#333',
    marginVertical: 0,
  },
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
  titleHidden: {
    position: 'absolute',
    opacity: 0,
    zIndex: -1,
    marginBottom: 0,
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24,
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
  authorActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  authorBlock: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0a7ea4',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: {
    width: 40,
    height: 40,
  },
  avatarInitial: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  authorTextBlock: {
    flex: 1,
    minWidth: 0,
  },
  authorName: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  authorDate: {
    color: '#888',
    fontSize: 12,
    marginTop: 1,
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#444',
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconActionBtnDanger: {
    borderColor: '#5a2222',
  },
  descriptionHidden: {
    position: 'absolute',
    opacity: 0,
    zIndex: -1,
  },
  description: {
    color: '#ccc',
    fontSize: 14,
    lineHeight: 20,
  },
  descriptionToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  descriptionToggleText: {
    color: '#0a7ea4',
    fontSize: 13,
    fontWeight: '600',
  },
  tagsSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  tagsIcon: {
    marginRight: 4,
  },
  tagRemoveIcon: {
    marginLeft: 3,
  },
  tagsPlaceholder: {
    color: '#666',
    fontSize: 13,
    fontStyle: 'italic',
  },
  tagsChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#2a3a4a',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  tagChipRemovable: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2a3a4a',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  tagChipText: {
    color: '#5bc4e8',
    fontSize: 12,
    fontWeight: '500',
  },
  metadataBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    columnGap: 16,
    rowGap: 8,
    backgroundColor: '#222',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaItemLink: {
    color: '#0a7ea4',
    fontSize: 13,
    fontWeight: '600',
  },
  metaItemText: {
    color: '#aaa',
    fontSize: 13,
  },
  commentsSection: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  commentsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  commentsTitle: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
  showCommentsButton: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#0a7ea4',
    borderRadius: 6,
  },
  showCommentsButtonText: {
    color: '#0a7ea4',
    fontSize: 13,
    fontWeight: '600',
  },
  noComments: {
    color: '#666',
    fontSize: 14,
  },
  comment: {
    marginBottom: 12,
  },
  commentAuthor: {
    color: '#aaa',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 3,
  },
  commentContent: {
    color: '#ccc',
    fontSize: 14,
    lineHeight: 20,
  },
  upNextInline: {
    paddingTop: 4,
  },
  tabletRow: {
    flex: 1,
    flexDirection: 'row',
  },
  tabletMain: {
    flex: 1,
  },
  upNextSidebar: {
    width: 340,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: '#333',
    backgroundColor: '#1a1a1a',
  },
  speedOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  speedModal: {
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    paddingVertical: 8,
    minWidth: 220,
  },
  speedModalTitle: {
    color: '#aaa',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#444',
  },
  speedOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  speedOptionActive: {
    backgroundColor: 'rgba(10,126,164,0.1)',
  },
  speedOptionText: {
    color: '#fff',
    fontSize: 15,
  },
  speedOptionTextActive: {
    color: '#0a7ea4',
    fontWeight: '600',
  },
  deleteOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  deleteModal: {
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    padding: 20,
    width: '100%',
    maxWidth: 400,
  },
  deleteModalTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 10,
  },
  deleteModalBody: {
    color: '#ccc',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
  },
  deleteModalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  deleteCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#333',
    borderRadius: 8,
  },
  deleteCancelBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  deleteConfirmBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#c0392b',
    borderRadius: 8,
  },
  deleteConfirmBtnDisabled: {
    opacity: 0.5,
  },
  deleteConfirmBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  tagsOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  tagsModal: {
    backgroundColor: '#222',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
    maxHeight: '70%',
  },
  tagsModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  tagsModalTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  tagsModalCurrentSection: {
    marginBottom: 14,
  },
  tagsModalSuggestSection: {
    marginTop: 12,
  },
  tagsModalSectionLabel: {
    color: '#888',
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  tagsModalEmpty: {
    color: '#555',
    fontSize: 13,
    fontStyle: 'italic',
  },
  tagsInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#333',
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 4,
  },
  tagsInput: {
    flex: 1,
    color: '#fff',
    fontSize: 14,
    paddingVertical: 10,
  },
  tagsInputAddBtn: {
    padding: 4,
  },
  tagSuggestionChip: {
    backgroundColor: '#333',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#555',
  },
  tagSuggestionText: {
    color: '#ccc',
    fontSize: 12,
  },
  // Generic modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 24,
  },
  modalBox: {
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    padding: 16,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  modalError: {
    color: '#f66',
    fontSize: 13,
    marginBottom: 8,
  },
  modalRow: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  modalRowText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  modalRowMeta: {
    color: '#888',
    fontSize: 12,
    marginTop: 2,
  },
  modalEmpty: {
    color: '#666',
    textAlign: 'center',
    padding: 24,
  },
});
