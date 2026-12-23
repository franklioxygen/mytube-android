import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  CollectionRepository,
  collectionQueryKeys,
} from '../../../core/repositories';
import { useCollectionVideoCount } from '../../../hooks/useCollectionVideoCount';
import { useVisibleVideos } from '../../../hooks/useVisibleVideos';
import { getThumbnailUrl } from '../../../core/utils/mediaUrl';
import { useThemedStyles, type AppColors } from '../../../app/theme';
import type { MainStackParamList } from '../../../app/navigation/RootNavigator';
import { useSidebar } from '../context/SidebarContext';

const SIDEBAR_WIDTH = 272;

// ─── Section header ───────────────────────────────────────────────────────────

function SectionHeader({
  title,
  expanded,
  onToggle,
}: {
  title: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <TouchableOpacity
      style={styles.sectionHeader}
      onPress={onToggle}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ expanded }}
    >
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.chevron}>{expanded ? '▲' : '▼'}</Text>
    </TouchableOpacity>
  );
}

// ─── Section placeholder ──────────────────────────────────────────────────────

/** Shown in place of a section's items: still loading, failed to load, or really empty. */
function SectionPlaceholder({
  loading,
  failed,
  onRetry,
  emptyText,
}: {
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  emptyText: string;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  if (loading) return <Text style={styles.emptyText}>{t('loading')}</Text>;
  if (!failed) return <Text style={styles.emptyText}>{emptyText}</Text>;
  return (
    <TouchableOpacity onPress={onRetry} activeOpacity={0.7} accessibilityRole="button">
      <Text style={styles.emptyText}>{t('home:sidebarLoadFailed')}</Text>
    </TouchableOpacity>
  );
}

// ─── Collections section ──────────────────────────────────────────────────────

function CollectionsSection({ onNavigate }: { onNavigate: () => void }) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const [expanded, setExpanded] = useState(true);
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const getVideoCount = useCollectionVideoCount();
  const {
    data: collections = [],
    isPending,
    isLoadingError,
    refetch,
  } = useQuery({
    queryKey: collectionQueryKeys.all,
    queryFn: () => CollectionRepository.getCollections(),
    select: list => (Array.isArray(list) ? list : []),
  });

  const handlePress = useCallback(
    (id: string) => {
      onNavigate();
      navigation.navigate('CollectionDetail', { collectionId: id });
    },
    [navigation, onNavigate]
  );

  return (
    <View>
      <SectionHeader
        title={t('collections')}
        expanded={expanded}
        onToggle={() => setExpanded(v => !v)}
      />
      {expanded && (
        <View style={styles.sectionBody}>
          {collections.length === 0 ? (
            <SectionPlaceholder
              loading={isPending}
              failed={isLoadingError}
              onRetry={() => refetch()}
              emptyText={t('home:sidebarNoCollections')}
            />
          ) : (
            collections.map(col => (
              <TouchableOpacity
                key={col.id}
                style={styles.collectionRow}
                onPress={() => handlePress(col.id)}
                activeOpacity={0.7}
              >
                <Text style={styles.folderIcon}>📁</Text>
                <Text style={styles.collectionName} numberOfLines={1}>
                  {col.name || col.title}
                </Text>
                <View style={styles.countBadge}>
                  <Text style={styles.countText}>{getVideoCount(col)}</Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      )}
    </View>
  );
}

// ─── Tags section ─────────────────────────────────────────────────────────────

function TagsSection({ onSelectFilter }: { onSelectFilter: (tag: string | null) => void }) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const [expanded, setExpanded] = useState(true);
  const { filter } = useSidebar();
  const { data: videos = [], isPending, isLoadingError, refetch } = useVisibleVideos();

  const tags = useMemo(() => {
    const set = new Set<string>();
    videos.forEach(v => v.tags?.forEach(tag => set.add(tag)));
    return Array.from(set).sort();
  }, [videos]);

  const activeTag = filter?.type === 'tag' ? filter.value : null;

  return (
    <View>
      <SectionHeader
        title={t('home:sidebarTags')}
        expanded={expanded}
        onToggle={() => setExpanded(v => !v)}
      />
      {expanded && (
        <View style={styles.sectionBody}>
          {tags.length === 0 ? (
            <SectionPlaceholder
              loading={isPending}
              failed={isLoadingError}
              onRetry={() => refetch()}
              emptyText={t('home:sidebarNoTags')}
            />
          ) : (
            <View style={styles.tagsWrap}>
              {tags.map(tag => {
                const active = tag === activeTag;
                return (
                  <TouchableOpacity
                    key={tag}
                    style={[styles.tagChip, active && styles.tagChipActive]}
                    onPress={() => onSelectFilter(active ? null : tag)}
                    activeOpacity={0.7}
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.tagChipText, active && styles.tagChipTextActive]}>
                      {tag}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

// ─── Authors section ──────────────────────────────────────────────────────────

function AuthorsSection({ onSelectFilter }: { onSelectFilter: (author: string | null) => void }) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const [expanded, setExpanded] = useState(true);
  const { filter } = useSidebar();
  const { data: videos = [], isPending, isLoadingError, refetch } = useVisibleVideos();

  const authors = useMemo(() => {
    const map = new Map<string, { avatarUri: string | null }>();
    videos.forEach(v => {
      if (!v.author) return;
      if (!map.has(v.author)) {
        const avatarUri = v.authorAvatarPath
          ? getThumbnailUrl({ thumbnailPath: v.authorAvatarPath } as Parameters<typeof getThumbnailUrl>[0])
          : null;
        map.set(v.author, { avatarUri });
      }
    });
    return Array.from(map.entries())
      .map(([name, { avatarUri }]) => ({ name, avatarUri }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [videos]);

  const activeAuthor = filter?.type === 'author' ? filter.value : null;

  const handlePress = useCallback(
    (name: string) => {
      onSelectFilter(activeAuthor === name ? null : name);
    },
    [onSelectFilter, activeAuthor]
  );

  return (
    <View>
      <SectionHeader
        title={t('authors')}
        expanded={expanded}
        onToggle={() => setExpanded(v => !v)}
      />
      {expanded && (
        <View style={styles.sectionBody}>
          {authors.length === 0 ? (
            <SectionPlaceholder
              loading={isPending}
              failed={isLoadingError}
              onRetry={() => refetch()}
              emptyText={t('home:sidebarNoAuthors')}
            />
          ) : (
            authors.map(({ name, avatarUri }) => {
              const active = name === activeAuthor;
              return (
                <TouchableOpacity
                  key={name}
                  style={[styles.authorRow, active && styles.authorRowActive]}
                  onPress={() => handlePress(name)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={name}
                  accessibilityState={{ selected: active }}
                >
                  {avatarUri ? (
                    <Image source={{ uri: avatarUri }} style={styles.avatar} />
                  ) : (
                    <View style={[styles.avatar, styles.avatarFallback]}>
                      <Text style={styles.avatarInitial}>{name.charAt(0).toUpperCase()}</Text>
                    </View>
                  )}
                  <Text style={[styles.authorName, active && styles.authorNameActive]} numberOfLines={1}>
                    {name}
                  </Text>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      )}
    </View>
  );
}

// ─── Main sidebar ─────────────────────────────────────────────────────────────

export function HomeSidebar({ showFilters }: { showFilters: boolean }) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { isOpen, close, setFilter } = useSidebar();
  const slideAnim = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current;
  const backdropAnim = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 240,
          useNativeDriver: true,
        }),
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 240,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: -SIDEBAR_WIDTH,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(backdropAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        // Reopening interrupts this animation; the panel must stay mounted then.
        if (finished) setMounted(false);
      });
    }
  }, [isOpen, slideAnim, backdropAnim]);

  // Only while focused: another screen may be pushed on top with the sidebar still open.
  useFocusEffect(
    useCallback(() => {
      if (!isOpen) return undefined;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        close();
        return true;
      });
      return () => subscription.remove();
    }, [isOpen, close])
  );

  const handleTagFilter = useCallback(
    (tag: string | null) => {
      setFilter(tag ? { type: 'tag', value: tag } : null);
      close();
    },
    [setFilter, close]
  );

  const handleAuthorFilter = useCallback(
    (author: string | null) => {
      setFilter(author ? { type: 'author', value: author } : null);
      close();
    },
    [setFilter, close]
  );

  if (!mounted) return null;

  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="box-none">
      {/* Backdrop */}
      <Animated.View
        style={[styles.backdrop, { opacity: backdropAnim }]}
        pointerEvents={isOpen ? 'auto' : 'none'}
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFillObject}
          onPress={close}
          activeOpacity={1}
          accessibilityRole="button"
          accessibilityLabel={t('home:closeSidebar')}
        />
      </Animated.View>

      {/* Panel */}
      <Animated.View
        style={[styles.panel, { transform: [{ translateX: slideAnim }] }]}
      >
        <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
          <CollectionsSection onNavigate={close} />
          {showFilters && (
            <>
              <View style={styles.divider} />
              <TagsSection onSelectFilter={handleTagFilter} />
              <View style={styles.divider} />
              <AuthorsSection onSelectFilter={handleAuthorFilter} />
            </>
          )}
          <View style={styles.bottomSpacer} />
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    backdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: colors.scrimSidebar,
    },
    panel: {
      position: 'absolute',
      top: 0,
      left: 0,
      bottom: 0,
      width: SIDEBAR_WIDTH,
      backgroundColor: colors.surfacePanel,
      borderRightWidth: 1,
      borderRightColor: colors.border,
      elevation: 8,
      shadowColor: colors.shadow,
      shadowOffset: { width: 4, height: 0 },
      shadowOpacity: 0.4,
      shadowRadius: 8,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: colors.surfacePanelHeader,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '700',
      letterSpacing: 0.3,
      textTransform: 'uppercase',
    },
    chevron: {
      color: colors.textMuted,
      fontSize: 10,
    },
    sectionBody: {
      paddingVertical: 4,
    },
    emptyText: {
      color: colors.textSubtle,
      fontSize: 13,
      paddingHorizontal: 16,
      paddingVertical: 8,
    },
    // Collections
    collectionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 10,
      gap: 10,
    },
    folderIcon: {
      fontSize: 16,
    },
    collectionName: {
      flex: 1,
      color: colors.textSoft,
      fontSize: 14,
    },
    countBadge: {
      backgroundColor: colors.controlStrong,
      borderRadius: 10,
      minWidth: 22,
      height: 22,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 6,
    },
    countText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },
    // Tags
    tagsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      paddingHorizontal: 12,
      paddingVertical: 8,
      gap: 8,
    },
    tagChip: {
      backgroundColor: colors.control,
      borderRadius: 16,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
    tagChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.accent,
    },
    tagChipText: {
      color: colors.textBody,
      fontSize: 13,
    },
    tagChipTextActive: {
      color: colors.onPrimary,
      fontWeight: '600',
    },
    // Authors
    authorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 9,
      gap: 10,
      borderRadius: 6,
      marginHorizontal: 4,
    },
    authorRowActive: {
      backgroundColor: colors.selectedRow,
    },
    avatar: {
      width: 32,
      height: 32,
      borderRadius: 16,
    },
    avatarFallback: {
      backgroundColor: colors.controlStrong,
      justifyContent: 'center',
      alignItems: 'center',
    },
    avatarInitial: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '700',
    },
    authorName: {
      flex: 1,
      color: colors.textSoft,
      fontSize: 14,
    },
    authorNameActive: {
      color: colors.accent,
      fontWeight: '600',
    },
    bottomSpacer: {
      height: 32,
    },
    divider: {
      height: 1,
      backgroundColor: colors.borderSubtle,
      marginVertical: 2,
    },
  });
