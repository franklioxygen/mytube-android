/**
 * Search screen: client-side search over /api/videos.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MainStackParamList } from '../../../app/navigation/RootNavigator';
import { VideoCard } from '../../../app/components/VideoCard';
import { getVideoCardColumns } from '../../../core/utils/layout';
import { useVisibleVideos } from '../../../hooks/useVisibleVideos';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';
import type { Video } from '../../../types';

type Props = NativeStackScreenProps<MainStackParamList, 'Search'>;

function toSearchText(video: Video): string {
  const tags = Array.isArray(video.tags) ? video.tags.join(' ') : '';
  return [video.title, video.author, video.description, tags]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

export function SearchScreen({ route, navigation }: Props) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { colors } = useAppTheme();
  const { width, height } = useWindowDimensions();
  const numColumns = getVideoCardColumns(width, height);
  const isGrid = numColumns > 1;
  const initialQuery = route.params?.query ?? '';
  const [searchText, setSearchText] = useState(initialQuery);

  useEffect(() => {
    setSearchText(initialQuery);
  }, [initialQuery]);

  const {
    data: videos = [],
    isPending: loading,
    isRefetching: refreshing,
    isLoadingError,
    error,
    refetch,
  } = useVisibleVideos();

  const normalizedQuery = searchText.trim().toLowerCase();
  const results = useMemo(() => {
    if (!normalizedQuery) return videos;
    return videos.filter(video => toSearchText(video).includes(normalizedQuery));
  }, [videos, normalizedQuery]);

  const onVideoPress = useCallback(
    (videoId: string) => navigation.navigate('VideoDetail', { videoId }),
    [navigation]
  );

  const errorMessage =
    error != null
      ? (error as { message?: string }).message ?? t('search:loadFailed')
      : null;

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text style={styles.subtitle}>{t('search:loading')}</Text>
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

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TextInput
          style={styles.input}
          value={searchText}
          onChangeText={setSearchText}
          placeholder={t('searchVideosPlaceholder')}
          placeholderTextColor={colors.textMuted}
          returnKeyType="search"
        />
        <Text style={styles.resultMeta}>
          {t('search:resultCount', { count: results.length })}
        </Text>
      </View>

      <FlatList
        key={`search-videos-${numColumns}`}
        data={results}
        numColumns={numColumns}
        keyExtractor={item => item.id}
        ListHeaderComponent={
          errorMessage != null ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorBoxText}>{t('refreshFailed', { message: errorMessage })}</Text>
            </View>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.centered}>
            <Text style={styles.subtitle}>
              {normalizedQuery ? t('search:noMatches') : t('search:noVideos')}
            </Text>
          </View>
        }
        refreshing={refreshing}
        onRefresh={() => refetch()}
        contentContainerStyle={styles.list}
        columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
        renderItem={({ item }) => (
          <VideoCard video={item} onPress={onVideoPress} isGrid={isGrid} />
        )}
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
    header: {
      padding: 16,
      paddingBottom: 8,
    },
    input: {
      height: 42,
      backgroundColor: colors.surface,
      borderRadius: 8,
      color: colors.text,
      paddingHorizontal: 12,
      fontSize: 14,
      marginBottom: 8,
    },
    resultMeta: {
      color: colors.textMuted,
      fontSize: 12,
    },
    list: {
      padding: 16,
      paddingTop: 8,
      paddingBottom: 32,
      flexGrow: 1,
    },
    columnWrapper: {
      justifyContent: 'space-between',
    },
    centered: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
    },
    subtitle: {
      color: colors.textMuted,
      fontSize: 14,
    },
    errorText: {
      color: colors.error,
      textAlign: 'center',
      marginBottom: 12,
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
      backgroundColor: colors.primary,
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderRadius: 8,
    },
    retryButtonText: {
      color: colors.onPrimary,
      fontWeight: '600',
    },
  });
