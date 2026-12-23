/**
 * Author list or videos by author. Phase 5.
 */

import React, { useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { MainStackParamList } from '../../../app/navigation/RootNavigator';
import { VideoCard } from '../../../app/components/VideoCard';
import { getVideoCardColumns } from '../../../core/utils/layout';
import { useVisibleVideos } from '../../../hooks/useVisibleVideos';
import { useThemedStyles, type AppColors } from '../../../app/theme';
import type { Video } from '../../../types';

interface AuthorScreenProps {
  authorName?: string;
  onVideoPress: (videoId: string) => void;
}

function getUniqueAuthors(videos: Video[]): string[] {
  const set = new Set<string>();
  for (const v of videos) {
    if (v.author != null && v.author.trim() !== '') set.add(v.author);
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

export function AuthorScreen({ authorName, onVideoPress }: AuthorScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { width, height } = useWindowDimensions();
  const numColumns = getVideoCardColumns(width, height);
  const isGrid = numColumns > 1;
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();

  const {
    data: videos = [],
    isPending: loading,
    isRefetching: refreshing,
    isLoadingError,
    error,
    refetch,
  } = useVisibleVideos();

  const authors = useMemo(() => getUniqueAuthors(videos), [videos]);

  const videosByAuthor = useMemo(
    () => (authorName ? videos.filter(v => v.author === authorName) : []),
    [videos, authorName]
  );

  const isAuthorListMode = authorName == null || authorName === '';
  const errorMessage =
    error != null
      ? (error as { message?: string }).message ?? t('author:loadFailed')
      : null;

  const onAuthorSelect = useCallback(
    (name: string) => {
      // navigate() would reuse this route, so Back would skip the author list.
      navigation.push('Author', { authorName: name });
    },
    [navigation]
  );

  const renderAuthorItem = useCallback(
    ({ item }: { item: string }) => (
      <TouchableOpacity
        style={styles.authorRow}
        onPress={() => onAuthorSelect(item)}
        activeOpacity={0.7}
      >
        <Text style={styles.authorName}>{item}</Text>
        <Text style={styles.chevron}>›</Text>
      </TouchableOpacity>
    ),
    [onAuthorSelect, styles]
  );

  const renderVideoItem = useCallback(
    ({ item }: { item: Video }) => (
      <VideoCard video={item} onPress={onVideoPress} isGrid={isGrid} showAuthor={false} />
    ),
    [onVideoPress, isGrid]
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>
          {isAuthorListMode ? t('author:loadingAuthors') : t('author:loadingVideos')}
        </Text>
      </View>
    );
  }

  if (isLoadingError) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{errorMessage}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => refetch()}>
          <Text style={styles.retryButtonText}>{t('actionRetry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const refreshErrorBox =
    errorMessage != null ? (
      <View style={styles.errorBox}>
        <Text style={styles.errorBoxText}>{t('refreshFailed', { message: errorMessage })}</Text>
      </View>
    ) : null;

  if (isAuthorListMode) {
    return (
      <View style={styles.container}>
        <FlatList
          data={authors}
          renderItem={renderAuthorItem}
          keyExtractor={item => item}
          contentContainerStyle={styles.list}
          ListHeaderComponent={refreshErrorBox}
          ListEmptyComponent={
            <View style={styles.centered}>
              <Text style={styles.emptyText}>{t('author:emptyAuthors')}</Text>
            </View>
          }
          refreshing={refreshing}
          onRefresh={() => refetch()}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        key={`author-videos-${numColumns}`}
        data={videosByAuthor}
        numColumns={numColumns}
        renderItem={renderVideoItem}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={refreshErrorBox}
        ListEmptyComponent={
          <View style={styles.centered}>
            <Text style={styles.emptyText}>{t('author:emptyVideos')}</Text>
          </View>
        }
        columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
        refreshing={refreshing}
        onRefresh={() => refetch()}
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
      backgroundColor: colors.background,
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
    list: {
      padding: 16,
      paddingBottom: 32,
      flexGrow: 1,
    },
    columnWrapper: {
      justifyContent: 'space-between',
    },
    authorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: 16,
      backgroundColor: colors.surface,
      borderRadius: 12,
      marginBottom: 8,
    },
    authorName: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '500',
    },
    chevron: {
      color: colors.textMuted,
      fontSize: 20,
    },
  });
