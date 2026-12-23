/**
 * Collection detail: name and list of videos. Phase 6.
 */

import React, { useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  useWindowDimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CollectionRepository, collectionQueryKeys } from '../../../core/repositories';
import { VideoCard } from '../../../app/components/VideoCard';
import { getVideoCardColumns } from '../../../core/utils/layout';
import { useVisibleVideos } from '../../../hooks/useVisibleVideos';
import { useAuth } from '../../../core/auth/AuthContext';
import { canMutate } from '../../../core/utils/roleGate';
import { useSnackbar } from '../../../app/providers';
import type { MainStackParamList } from '../../../app/navigation/RootNavigator';
import { useThemedStyles, type AppColors } from '../../../app/theme';
import type { Video } from '../../../types';

type Props = NativeStackScreenProps<MainStackParamList, 'CollectionDetail'>;

export function CollectionDetailScreen({ route }: Props) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const navigation = useNavigation<Props['navigation']>();
  const { width, height } = useWindowDimensions();
  const numColumns = getVideoCardColumns(width, height);
  const isGrid = numColumns > 1;
  const { role, loginRequired } = useAuth();
  const queryClient = useQueryClient();
  const { show, showError } = useSnackbar();
  const collectionId = route.params?.collectionId ?? '';
  const canEdit = canMutate(role, loginRequired);

  const removeMutation = useMutation({
    mutationFn: (videoId: string) =>
      CollectionRepository.updateCollection(collectionId, { videoId, action: 'remove' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: collectionQueryKeys.all });
      show(t('collections:removed'));
    },
    onError: (err: { message?: string }) => {
      showError(err.message ?? t('collections:removeFailed'));
    },
  });

  const {
    data: collections = [],
    isPending: collectionsLoading,
    isRefetching: collectionsRefreshing,
    error: collectionsError,
    refetch: refetchCollections,
  } = useQuery({
    queryKey: collectionQueryKeys.all,
    queryFn: () => CollectionRepository.getCollections(),
    select: list => (Array.isArray(list) ? list : []),
  });

  const {
    data: videos = [],
    isPending: videosLoading,
    isLoadingError: videosFailed,
    isRefetching: videosRefreshing,
    error: videosError,
    refetch: refetchVideos,
  } = useVisibleVideos();

  const collection = useMemo(
    () => collections.find(c => c.id === collectionId) ?? null,
    [collections, collectionId]
  );

  const displayVideos = useMemo(() => {
    if (!collection?.videos?.length) return [];
    const videoMap = new Map(videos.map(v => [v.id, v]));
    const ordered: Video[] = [];
    for (const id of collection.videos) {
      const v = videoMap.get(id);
      if (v != null) ordered.push(v);
    }
    return ordered;
  }, [collection, videos]);

  const refreshing = collectionsRefreshing || videosRefreshing;
  const refetch = useCallback(() => {
    refetchCollections();
    refetchVideos();
  }, [refetchCollections, refetchVideos]);

  const collectionsErrorMsg =
    collectionsError != null
      ? (collectionsError as { message?: string }).message ?? t('collections:loadFailed')
      : null;
  const videosErrorMsg =
    videosError != null
      ? (videosError as { message?: string }).message ?? t('collections:loadVideosFailed')
      : null;
  const errorMessage = collectionsErrorMsg ?? videosErrorMsg;

  const onVideoPress = useCallback(
    (videoId: string) => {
      navigation.navigate('VideoDetail', { videoId });
    },
    [navigation]
  );

  const removingVideoId = removeMutation.isPending ? removeMutation.variables : null;
  const removeVideo = removeMutation.mutate;
  const confirmRemove = useCallback(
    (video: Video) => {
      Alert.alert(
        t('collections:removeFromCollection'),
        t('collections:removeMessage', { title: video.title }),
        [
          { text: t('actionCancel'), style: 'cancel' },
          {
            text: t('collections:remove'),
            style: 'destructive',
            onPress: () => removeVideo(video.id),
          },
        ]
      );
    },
    [removeVideo, t]
  );

  const renderItem = useCallback(
    ({ item }: { item: Video }) => (
      <VideoCard
        video={item}
        onPress={onVideoPress}
        isGrid={isGrid}
        action={
          canEdit ? (
            <TouchableOpacity
              style={styles.removeBtn}
              onPress={() => confirmRemove(item)}
              disabled={removingVideoId != null}
              accessibilityLabel={t('collections:removeFromCollection')}
            >
              <Text style={styles.removeBtnText}>
                {removingVideoId === item.id ? '…' : t('collections:remove')}
              </Text>
            </TouchableOpacity>
          ) : null
        }
      />
    ),
    [onVideoPress, canEdit, confirmRemove, removingVideoId, isGrid, styles, t]
  );

  const keyExtractor = useCallback((item: Video) => item.id, []);

  if (collectionsLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>{t('loading')}</Text>
      </View>
    );
  }

  if (!collection && collectionsErrorMsg != null) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{collectionsErrorMsg}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={refetch}>
          <Text style={styles.retryButtonText}>{t('actionRetry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!collection) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyText}>{t('collections:notFound')}</Text>
      </View>
    );
  }

  if (videosLoading || videosFailed) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.collectionName}>
            {collection.name ?? collection.title ?? collectionId}
          </Text>
        </View>
        <View style={styles.centered}>
          {videosFailed ? (
            <>
              <Text style={styles.errorText}>{videosErrorMsg}</Text>
              <TouchableOpacity style={styles.retryButton} onPress={refetch}>
                <Text style={styles.retryButtonText}>{t('actionRetry')}</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <ActivityIndicator size="large" />
              <Text style={styles.loadingText}>{t('loading')}</Text>
            </>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.collectionName}>
          {collection.name ?? collection.title ?? collectionId}
        </Text>
      </View>
      <FlatList
        key={`collection-videos-${numColumns}`}
        data={displayVideos}
        numColumns={numColumns}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={styles.list}
        columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
        ListHeaderComponent={
          errorMessage != null ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorBoxText}>{t('refreshFailed', { message: errorMessage })}</Text>
            </View>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.centered}>
            <Text style={styles.emptyText}>{t('collections:emptyVideos')}</Text>
          </View>
        }
        refreshing={refreshing}
        onRefresh={refetch}
      />
    </View>
  );
}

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
    errorBox: {
      backgroundColor: colors.errorSurface,
      borderRadius: 8,
      padding: 12,
      marginBottom: 12,
    },
    errorBoxText: {
      color: colors.onErrorSurface,
      fontSize: 13,
    },
    retryButton: {
      paddingHorizontal: 24,
      paddingVertical: 12,
      backgroundColor: colors.primary,
      borderRadius: 8,
    },
    retryButtonText: {
      color: colors.onPrimary,
      fontWeight: '600',
    },
    emptyText: {
      color: colors.textMuted,
      fontSize: 16,
    },
    header: {
      padding: 16,
      paddingBottom: 8,
      backgroundColor: colors.background,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    collectionName: {
      color: colors.text,
      fontSize: 20,
      fontWeight: '600',
    },
    list: {
      padding: 16,
      paddingBottom: 32,
      flexGrow: 1,
    },
    columnWrapper: {
      justifyContent: 'space-between',
    },
    removeBtn: {
      paddingVertical: 8,
      paddingHorizontal: 12,
      marginRight: 8,
      backgroundColor: colors.dangerControlAlt,
      borderRadius: 8,
    },
    removeBtnText: {
      color: colors.text,
      fontSize: 13,
    },
  });
