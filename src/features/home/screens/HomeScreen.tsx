/**
 * Home/feed: video list, collections and watch history.
 */

import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Image,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import type { ViewStyle } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import {
  CollectionRepository,
  collectionQueryKeys,
} from '../../../core/repositories';
import { parseDateMs } from '../../../core/utils/date';
import { getThumbnailUrl } from '../../../core/utils/mediaUrl';
import { getVideoCardColumns } from '../../../core/utils/layout';
import { formatDuration } from '../../../core/utils/formatDuration';
import { useCollectionVideoCount } from '../../../hooks/useCollectionVideoCount';
import { useVisibleVideos } from '../../../hooks/useVisibleVideos';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';
import { useSidebar } from '../context/SidebarContext';
import { HomeSidebar } from '../components/HomeSidebar';
import {
  createRandomRank,
  getProgressPercent,
  shuffleByRank,
  type RandomRank,
} from '../utils/videoList';
import type { MainStackParamList } from '../../../app/navigation/RootNavigator';
import type { Video, Collection } from '../../../types';

type ActiveTab = 'videos' | 'collections' | 'history';

export type SortOption =
  | 'date_added_newest'
  | 'date_added_oldest'
  | 'views_high_to_low'
  | 'views_low_to_high'
  | 'name_az'
  | 'create_date_newest'
  | 'create_date_oldest'
  | 'random';

const SORT_OPTIONS = [
  { value: 'date_added_newest', labelKey: 'home:sortDateAddedNewest', icon: 'access-time' },
  { value: 'date_added_oldest', labelKey: 'home:sortDateAddedOldest', icon: 'access-time' },
  { value: 'views_high_to_low', labelKey: 'home:sortViewsHighToLow', icon: 'visibility' },
  { value: 'views_low_to_high', labelKey: 'home:sortViewsLowToHigh', icon: 'visibility' },
  { value: 'name_az', labelKey: 'home:sortNameAz', icon: 'sort-by-alpha' },
  { value: 'create_date_newest', labelKey: 'home:sortCreateDateNewest', icon: 'access-time' },
  { value: 'create_date_oldest', labelKey: 'home:sortCreateDateOldest', icon: 'access-time' },
  { value: 'random', labelKey: 'home:sortRandom', icon: 'shuffle' },
] as const satisfies readonly { value: SortOption; labelKey: string; icon: string }[];

interface HomeScreenProps {
  onVideoPress: (videoId: string) => void;
}

function toMs(d: string | number | undefined): number {
  return parseDateMs(d) ?? 0;
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;

function formatDownloadTime(t: TFunction, video: Video, now = Date.now()): string | null {
  const downloadedAt = toMs(video.addedAt ?? video.createdAt);
  if (downloadedAt <= 0) return null;

  const elapsed = Math.max(0, now - downloadedAt);

  if (elapsed < HOUR_MS) return t('home:justNow');

  if (elapsed < 5 * HOUR_MS) {
    const hours = Math.max(1, Math.floor(elapsed / HOUR_MS));
    return t('home:hoursAgo', { count: hours });
  }

  if (elapsed < DAY_MS) return t('home:today');
  if (elapsed < WEEK_MS) return t('home:thisWeek');

  if (elapsed <= 4 * WEEK_MS) {
    const weeks = Math.max(1, Math.floor(elapsed / WEEK_MS));
    return t('home:weeksAgo', { count: weeks });
  }

  return new Date(downloadedAt).toLocaleDateString();
}

function formatVideoCardMeta(t: TFunction, video: Video): string | null {
  const parts: string[] = [];
  const downloadTime = formatDownloadTime(t, video);

  if (downloadTime != null) parts.push(downloadTime);
  if (typeof video.viewCount === 'number' && Number.isFinite(video.viewCount)) {
    parts.push(
      t('home:views', {
        count: video.viewCount,
        formattedCount: video.viewCount.toLocaleString(),
      })
    );
  }

  return parts.length > 0 ? parts.join(' ') : null;
}

function applySort(videos: Video[], option: SortOption, randomRank: RandomRank): Video[] {
  const arr = [...videos];
  switch (option) {
    case 'date_added_newest':
      return arr.sort((a, b) => toMs(b.addedAt ?? b.createdAt) - toMs(a.addedAt ?? a.createdAt));
    case 'date_added_oldest':
      return arr.sort((a, b) => toMs(a.addedAt ?? a.createdAt) - toMs(b.addedAt ?? b.createdAt));
    case 'views_high_to_low':
      return arr.sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0));
    case 'views_low_to_high':
      return arr.sort((a, b) => (a.viewCount ?? 0) - (b.viewCount ?? 0));
    case 'name_az':
      return arr.sort((a, b) => a.title.localeCompare(b.title));
    case 'create_date_newest':
      return arr.sort((a, b) => toMs(b.date) - toMs(a.date));
    case 'create_date_oldest':
      return arr.sort((a, b) => toMs(a.date) - toMs(b.date));
    case 'random':
      return shuffleByRank(arr, randomRank);
  }
}

const GRID_GAP = 12;

/**
 * An equal share of the row, with half of the gap on each side. Not computed from the
 * window width: AppFrame pads the app by the side insets, so rows can be narrower.
 */
function getGridCardStyle(numColumns: number): ViewStyle | null {
  if (numColumns === 1) return null;
  return { width: `${100 / numColumns}%`, paddingHorizontal: GRID_GAP / 2 };
}

// ─── Load error ───────────────────────────────────────────────────────────────

function LoadError({
  error,
  fallback,
  onRetry,
}: {
  error: unknown;
  fallback: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.centered}>
      <Text style={styles.errorText}>
        {(error as { message?: string }).message ?? fallback}
      </Text>
      <TouchableOpacity style={styles.retryButton} onPress={onRetry} accessibilityRole="button">
        <Text style={styles.retryButtonText}>{t('actionRetry')}</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Sort dropdown ────────────────────────────────────────────────────────────

function SortDropdown({
  visible,
  onClose,
  sortOption,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  sortOption: SortOption;
  onSelect: (s: SortOption) => void;
}) {
  const { t } = useTranslation();
  const dropStyles = useThemedStyles(makeDropStyles);
  const { colors } = useAppTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity
        style={dropStyles.backdrop}
        onPress={onClose}
        activeOpacity={1}
        accessibilityRole="button"
        accessibilityLabel={t('home:closeSortMenu')}
      >
        <TouchableOpacity style={dropStyles.panel} activeOpacity={1} accessible={false}>
          {SORT_OPTIONS.map(opt => {
            const active = opt.value === sortOption;
            return (
              <TouchableOpacity
                key={opt.value}
                style={[dropStyles.row, active && dropStyles.rowActive]}
                onPress={() => { onSelect(opt.value); onClose(); }}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <MaterialIcons
                  name={opt.icon}
                  size={18}
                  color={active ? colors.text : colors.textSecondary}
                  style={dropStyles.icon}
                />
                <Text style={[dropStyles.label, active && dropStyles.labelActive]}>
                  {t(opt.labelKey)}
                </Text>
                {active && <MaterialIcons name="check" size={16} color={colors.accent} />}
              </TouchableOpacity>
            );
          })}
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const makeDropStyles = (colors: AppColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: colors.scrimLight,
      justifyContent: 'flex-start',
      alignItems: 'flex-end',
      paddingTop: 52,
      paddingRight: 8,
    },
    panel: {
      backgroundColor: colors.surfacePopover,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.borderControl,
      minWidth: 240,
      overflow: 'hidden',
      elevation: 8,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.4,
      shadowRadius: 8,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 13,
      gap: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderControl,
    },
    rowActive: {
      backgroundColor: colors.selected,
    },
    icon: {
      width: 22,
      textAlign: 'center',
    },
    label: {
      flex: 1,
      color: colors.textSoft,
      fontSize: 14,
    },
    labelActive: {
      color: colors.text,
      fontWeight: '600',
    },
  });

// ─── Collections tab content ──────────────────────────────────────────────────

function CollectionsTab() {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const colStyles = useThemedStyles(makeColStyles);
  const getVideoCount = useCollectionVideoCount();
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const {
    data: collections = [],
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useQuery({
    queryKey: collectionQueryKeys.all,
    queryFn: () => CollectionRepository.getCollections(),
    select: list => (Array.isArray(list) ? list : []),
  });

  const renderItem = useCallback(
    ({ item }: { item: Collection }) => (
      <TouchableOpacity
        style={colStyles.card}
        onPress={() => navigation.navigate('CollectionDetail', { collectionId: item.id })}
        activeOpacity={0.7}
      >
        <Text style={colStyles.folderIcon}>📁</Text>
        <View style={colStyles.cardInfo}>
          <Text style={colStyles.cardName} numberOfLines={1}>{item.name ?? item.title}</Text>
          <Text style={colStyles.cardMeta}>{t('home:videoCount', { count: getVideoCount(item) })}</Text>
        </View>
        <Text style={colStyles.chevron}>›</Text>
      </TouchableOpacity>
    ),
    [navigation, getVideoCount, t, colStyles]
  );

  if (isLoading && collections.length === 0) {
    return <View style={styles.centered}><ActivityIndicator size="large" /></View>;
  }

  if (error != null && collections.length === 0) {
    return (
      <LoadError
        error={error}
        fallback={t('home:loadCollectionsFailed')}
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <FlatList
      data={collections}
      keyExtractor={item => item.id}
      renderItem={renderItem}
      contentContainerStyle={colStyles.list}
      refreshing={isRefetching}
      onRefresh={() => refetch()}
      ListEmptyComponent={<Text style={styles.emptyText}>{t('emptyCollections')}</Text>}
    />
  );
}

const makeColStyles = (colors: AppColors) =>
  StyleSheet.create({
    list: { padding: 12, paddingBottom: 32 },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderRadius: 10,
      padding: 14,
      marginBottom: 10,
      gap: 12,
    },
    folderIcon: { fontSize: 22 },
    cardInfo: { flex: 1 },
    cardName: { color: colors.text, fontSize: 15, fontWeight: '600', marginBottom: 2 },
    cardMeta: { color: colors.textMuted, fontSize: 13 },
    chevron: { color: colors.textFaint, fontSize: 20, fontWeight: '300' },
  });

// ─── History tab content ──────────────────────────────────────────────────────

function HistoryTab({
  onVideoPress,
  sortOption,
  randomRank,
}: {
  onVideoPress: (id: string) => void;
  sortOption: SortOption;
  randomRank: RandomRank;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { width, height } = useWindowDimensions();
  const numColumns = getVideoCardColumns(width, height);
  const gridCardStyle = useMemo(() => getGridCardStyle(numColumns), [numColumns]);

  const {
    data: videos = [],
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useVisibleVideos();

  const history = useMemo(() => {
    const watched = videos.filter(v => v.lastPlayedAt != null);
    // Default history order is most-recently-played; otherwise apply sort
    if (sortOption === 'date_added_newest' || sortOption === 'date_added_oldest') {
      return watched.sort((a, b) =>
        sortOption === 'date_added_newest'
          ? (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0)
          : (a.lastPlayedAt ?? 0) - (b.lastPlayedAt ?? 0)
      );
    }
    return applySort(watched, sortOption, randomRank);
  }, [videos, sortOption, randomRank]);

  const renderItem = useCallback(
    ({ item }: { item: Video }) => {
      const thumb = getThumbnailUrl(item);
      const progressPercent = getProgressPercent(item.progress, item.duration);
      return (
        <View style={[styles.cardWrap, gridCardStyle]}>
          <TouchableOpacity style={styles.card} onPress={() => onVideoPress(item.id)} activeOpacity={0.7}>
            <View style={styles.thumbContainer}>
              {thumb ? (
                <Image source={{ uri: thumb }} style={styles.thumb} />
              ) : (
                <View style={[styles.thumb, styles.thumbPlaceholder]}>
                  <Text style={styles.thumbPlaceholderText}>{t('noThumbnail')}</Text>
                </View>
              )}
              {item.duration != null && (
                <View style={styles.durationBadge}>
                  <Text style={styles.durationText}>{formatDuration(item.duration)}</Text>
                </View>
              )}
              {progressPercent != null && (
                <View style={styles.progressBar}>
                  <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
                </View>
              )}
            </View>
            <View style={styles.info}>
              <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
              {item.author != null && (
                <Text style={styles.author} numberOfLines={1}>{item.author}</Text>
              )}
            </View>
          </TouchableOpacity>
        </View>
      );
    },
    [onVideoPress, gridCardStyle, t, styles]
  );

  if (isLoading && history.length === 0) {
    return <View style={styles.centered}><ActivityIndicator size="large" /></View>;
  }

  if (error != null && videos.length === 0) {
    return (
      <LoadError
        error={error}
        fallback={t('home:loadHistoryFailed')}
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <FlatList
      key={`history-${numColumns}`}
      data={history}
      numColumns={numColumns}
      renderItem={renderItem}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.list}
      columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
      refreshing={isRefetching}
      onRefresh={() => refetch()}
      ListEmptyComponent={<Text style={styles.emptyText}>{t('emptyHistory')}</Text>}
    />
  );
}

// Extend the toolbar's small controls towards 48dp without overlapping each other.
const SIDEBAR_TOGGLE_HIT_SLOP = { top: 8, bottom: 8, left: 10, right: 8 };
const TAB_HIT_SLOP = { top: 10, bottom: 10, left: 4, right: 4 };
const SORT_HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };
const FILTER_CLEAR_HIT_SLOP = { top: 8, bottom: 8, left: 14, right: 14 };

// ─── Main HomeScreen ──────────────────────────────────────────────────────────

export function HomeScreen({ onVideoPress }: HomeScreenProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { colors } = useAppTheme();
  const { width, height } = useWindowDimensions();
  const numColumns = getVideoCardColumns(width, height);
  const gridCardStyle = useMemo(() => getGridCardStyle(numColumns), [numColumns]);

  const [activeTab, setActiveTab] = useState<ActiveTab>('videos');
  const [sortOption, setSortOption] = useState<SortOption>('date_added_newest');
  const [randomRank, setRandomRank] = useState<RandomRank>(() => createRandomRank());
  const [sortDropdownVisible, setSortDropdownVisible] = useState(false);
  const { filter, setFilter, isOpen, toggle } = useSidebar();

  const {
    data: videos = [],
    isLoading: loading,
    isRefetching: refreshing,
    error,
    refetch,
  } = useVisibleVideos();

  const displayVideos = useMemo(() => {
    const filtered = filter == null
      ? videos
      : filter.type === 'tag'
      ? videos.filter(v => v.tags?.includes(filter.value))
      : videos.filter(v => v.author === filter.value);
    return applySort(filtered, sortOption, randomRank);
  }, [videos, filter, sortOption, randomRank]);

  const handleSortSelect = useCallback((option: SortOption) => {
    // Picking the shuffle, again or for the first time, is what asks for a new order.
    if (option === 'random') setRandomRank(() => createRandomRank());
    setSortOption(option);
  }, []);

  // Collections have no sort orders.
  const canSort = activeTab !== 'collections';

  const tabLabels: Record<ActiveTab, string> = {
    videos: t('tabAllVideos'),
    collections: t('tabCollections'),
    history: t('tabHistory'),
  };

  const renderItem = useCallback(
    ({ item }: { item: Video }) => {
      const thumb = getThumbnailUrl(item);
      const metaText = formatVideoCardMeta(t, item);
      return (
        <View testID={`video-card-${item.id}`} style={[styles.cardWrap, gridCardStyle]}>
          <TouchableOpacity
            style={styles.card}
            onPress={() => onVideoPress(item.id)}
            activeOpacity={0.7}
          >
            <View style={styles.thumbContainer}>
              {thumb ? (
                <Image source={{ uri: thumb }} style={styles.thumb} />
              ) : (
                <View style={[styles.thumb, styles.thumbPlaceholder]}>
                  <Text style={styles.thumbPlaceholderText}>{t('noThumbnail')}</Text>
                </View>
              )}
              {item.duration != null && (
                <View style={styles.durationBadge}>
                  <Text style={styles.durationText}>{formatDuration(item.duration)}</Text>
                </View>
              )}
            </View>
            <View style={styles.info}>
              <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
              {(item.author != null || metaText != null) && (
                <View style={styles.metaRow}>
                  {item.author != null ? (
                    <Text style={styles.author} numberOfLines={1}>{item.author}</Text>
                  ) : (
                    <View style={styles.metaSpacer} />
                  )}
                  {metaText != null && (
                    <Text style={styles.meta} numberOfLines={1}>{metaText}</Text>
                  )}
                </View>
              )}
            </View>
          </TouchableOpacity>
        </View>
      );
    },
    [onVideoPress, gridCardStyle, t, styles]
  );

  const keyExtractor = useCallback((item: Video) => item.id, []);

  return (
    <View style={styles.container}>
      {/* Toolbar: sidebar toggle + tabs + sort */}
      <View style={styles.toolbar}>
        <TouchableOpacity
          style={[styles.sidebarToggle, isOpen && styles.sidebarToggleActive]}
          onPress={toggle}
          hitSlop={SIDEBAR_TOGGLE_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={t('home:toggleSidebar')}
          accessibilityState={{ expanded: isOpen }}
        >
          <View style={styles.sidebarIcon}>
            <View style={[styles.sidebarIconLeft, isOpen && styles.sidebarIconLeftActive]} />
            <View style={styles.sidebarIconLines}>
              <View style={[styles.sidebarIconLine, isOpen && styles.sidebarIconLineActive]} />
              <View style={[styles.sidebarIconLine, styles.sidebarIconLineShort, isOpen && styles.sidebarIconLineActive]} />
              <View style={[styles.sidebarIconLine, isOpen && styles.sidebarIconLineActive]} />
            </View>
          </View>
        </TouchableOpacity>

        <View style={styles.toolbarSpacer} />

        {(['videos', 'collections', 'history'] as ActiveTab[]).map(tab => {
          const active = activeTab === tab;
          const iconColor = active ? colors.accent : colors.textMuted;
          return (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, active && styles.tabActive]}
              onPress={() => setActiveTab(tab)}
              activeOpacity={0.7}
              hitSlop={TAB_HIT_SLOP}
              accessibilityRole="tab"
              accessibilityLabel={tabLabels[tab]}
              accessibilityState={{ selected: active }}
            >
              {width < 500 ? (
                tab === 'videos' ? (
                  // Play triangle
                  <View style={[styles.playIcon, { borderLeftColor: iconColor }]} />
                ) : tab === 'collections' ? (
                  // 2×2 grid
                  <View style={styles.gridIcon}>
                    {[0,1,2,3].map(i => <View key={i} style={[styles.gridIconCell, { backgroundColor: iconColor }]} />)}
                  </View>
                ) : (
                  // Clock circle
                  <View style={[styles.clockIcon, { borderColor: iconColor }]} />
                )
              ) : (
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {tabLabels[tab]}
                </Text>
              )}
            </TouchableOpacity>
          );
        })}

        <TouchableOpacity
          style={[
            styles.sortButton,
            sortDropdownVisible && styles.sortButtonActive,
            !canSort && styles.sortButtonDisabled,
          ]}
          onPress={() => setSortDropdownVisible(true)}
          disabled={!canSort}
          hitSlop={SORT_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={t('home:sort')}
          accessibilityState={{ disabled: !canSort }}
        >
          <MaterialIcons
            name="sort"
            size={20}
            color={sortDropdownVisible ? colors.accent : colors.textMuted}
          />
        </TouchableOpacity>
      </View>

      {/* Active filter banner (only for videos tab) */}
      {activeTab === 'videos' && filter != null && (
        <View style={styles.filterBanner}>
          <Text style={styles.filterBannerText}>
            {filter.type === 'tag'
              ? t('home:filterTag', { name: filter.value })
              : t('home:filterAuthor', { name: filter.value })}
          </Text>
          <TouchableOpacity
            onPress={() => setFilter(null)}
            style={styles.filterClear}
            hitSlop={FILTER_CLEAR_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={t('home:clearFilter')}
          >
            <Text style={styles.filterClearText}>✕ {t('clear')}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Tab content */}
      {activeTab === 'collections' ? (
        <CollectionsTab />
      ) : activeTab === 'history' ? (
        <HistoryTab onVideoPress={onVideoPress} sortOption={sortOption} randomRank={randomRank} />
      ) : loading && displayVideos.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" />
          <Text style={styles.loadingText}>{t('home:loadingVideos')}</Text>
        </View>
      ) : error != null && videos.length === 0 ? (
        <LoadError
          error={error}
          fallback={t('home:loadVideosFailed')}
          onRetry={() => refetch()}
        />
      ) : (
        <FlatList
          key={`home-videos-${numColumns}`}
          data={displayVideos}
          numColumns={numColumns}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          contentContainerStyle={styles.list}
          columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
          refreshing={refreshing}
          onRefresh={() => refetch()}
          ListEmptyComponent={<Text style={styles.emptyText}>{t('emptyVideos')}</Text>}
        />
      )}

      {/* Tags and authors only filter the videos tab, so they are only offered there. */}
      <HomeSidebar showFilters={activeTab === 'videos'} />

      <SortDropdown
        visible={sortDropdownVisible}
        onClose={() => setSortDropdownVisible(false)}
        sortOption={sortOption}
        onSelect={handleSortSelect}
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
      color: colors.textSubtle,
      textAlign: 'center',
      marginTop: 32,
      fontSize: 14,
    },
    // ── Toolbar ──
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: 10,
      paddingRight: 8,
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
      gap: 8,
    },
    sidebarToggle: {
      width: 34,
      height: 34,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: colors.borderControl,
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
    },
    sidebarToggleActive: {
      borderColor: colors.accent,
      backgroundColor: colors.selected,
    },
    sidebarIcon: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
    },
    sidebarIconLeft: {
      width: 5,
      height: 16,
      borderRadius: 2,
      backgroundColor: colors.iconMuted,
    },
    sidebarIconLeftActive: {
      backgroundColor: colors.accent,
    },
    sidebarIconLines: {
      gap: 3,
    },
    sidebarIconLine: {
      width: 11,
      height: 2,
      borderRadius: 1,
      backgroundColor: colors.iconInactive,
    },
    sidebarIconLineShort: {
      width: 8,
    },
    sidebarIconLineActive: {
      backgroundColor: colors.accent,
    },
    toolbarSpacer: {
      flex: 1,
    },

    tab: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    tabActive: {
      borderColor: colors.accent,
      backgroundColor: colors.selectedSubtle,
    },
    tabText: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.5,
    },
    tabTextActive: {
      color: colors.accent,
    },
    playIcon: {
      width: 0,
      height: 0,
      borderStyle: 'solid',
      borderLeftWidth: 11,
      borderTopWidth: 7,
      borderBottomWidth: 7,
      borderTopColor: 'transparent',
      borderBottomColor: 'transparent',
    },
    gridIcon: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      width: 13,
      gap: 2,
    },
    gridIconCell: {
      width: 5,
      height: 5,
      borderRadius: 1,
    },
    clockIcon: {
      width: 14,
      height: 14,
      borderRadius: 7,
      borderWidth: 2,
    },

    sortButton: {
      width: 34,
      height: 34,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: colors.borderControl,
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
      marginLeft: 4,
    },
    sortButtonActive: {
      borderColor: colors.accent,
      backgroundColor: colors.selected,
    },
    sortButtonDisabled: {
      opacity: 0.4,
    },
    // ── Filter banner ──
    filterBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.selected,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: colors.accent,
    },
    filterBannerText: {
      color: colors.onSelected,
      fontSize: 13,
      fontWeight: '600',
    },
    filterClear: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      backgroundColor: colors.primary,
      borderRadius: 12,
    },
    filterClearText: {
      color: colors.onPrimary,
      fontSize: 12,
      fontWeight: '600',
    },
    // ── Video cards ──
    list: {
      padding: 12,
      paddingBottom: 32,
    },
    columnWrapper: {
      // Lets the outer half gaps of the cards fall outside the row.
      marginHorizontal: -GRID_GAP / 2,
    },
    cardWrap: {
      marginBottom: 16,
    },
    card: {
      flex: 1,
      flexDirection: 'column',
      backgroundColor: 'transparent',
    },
    thumbContainer: {
      width: '100%',
      aspectRatio: 16 / 9,
      borderRadius: 8,
      overflow: 'hidden',
      backgroundColor: colors.thumbnail,
    },
    thumb: {
      width: '100%',
      height: '100%',
    },
    thumbPlaceholder: {
      justifyContent: 'center',
      alignItems: 'center',
    },
    thumbPlaceholderText: {
      color: colors.textSubtle,
      fontSize: 12,
    },
    durationBadge: {
      position: 'absolute',
      bottom: 4,
      right: 4,
      backgroundColor: colors.videoScrim,
      borderRadius: 3,
      paddingHorizontal: 4,
      paddingVertical: 2,
    },
    durationText: {
      color: colors.onVideo,
      fontSize: 11,
      fontWeight: '600',
    },
    progressBar: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      height: 3,
      backgroundColor: colors.watchedTrack,
    },
    progressFill: {
      height: '100%',
      backgroundColor: colors.watchedFill,
    },
    info: {
      paddingTop: 8,
      paddingHorizontal: 2,
      minHeight: 60,
    },
    title: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '600',
      marginBottom: 4,
      lineHeight: 20,
      minHeight: 40,
    },
    author: {
      color: colors.textSecondary,
      fontSize: 13,
      flex: 1,
      marginRight: 8,
    },
    meta: {
      color: colors.textMuted,
      fontSize: 12,
      flexShrink: 0,
      textAlign: 'right',
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 'auto',
    },
    metaSpacer: {
      flex: 1,
    },
  });
