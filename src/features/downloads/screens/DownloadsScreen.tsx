/**
 * Downloads: queue status + history with lifecycle-aware polling.
 * Implements 06-state-and-polling.md behavior for mobile.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  SectionList,
  RefreshControl,
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { DownloadRepository, downloadQueryKeys } from '../../../core/repositories';
import { useCanPoll, usePollingQuery } from '../../../core/utils/polling';
import { useManualRefresh } from '../../../hooks/useManualRefresh';
import { i18n } from '../../../app/i18n';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';
import type { DownloadHistoryItem, DownloadInfo } from '../../../types';

/** The backend reports progress as a percentage, so 0.5 means 0.5%. */
function formatProgress(progress?: number): string | null {
  if (typeof progress !== 'number' || Number.isNaN(progress)) return null;
  const clamped = Math.max(0, Math.min(100, progress));
  return `${Math.round(clamped * 10) / 10}%`;
}

/**
 * A download saved with gaps carries a JSON note in `error` instead of text.
 * Returns the number of skipped fragments, or null for a plain error.
 */
function getSkippedFragments(error: string): number | null {
  if (!error.startsWith('{')) return null;
  try {
    const note = JSON.parse(error) as { kind?: unknown; skippedFragments?: unknown };
    return note.kind === 'incomplete_download' && typeof note.skippedFragments === 'number'
      ? note.skippedFragments
      : null;
  } catch {
    return null;
  }
}

function formatTimestamp(ts?: number): string | null {
  if (typeof ts !== 'number' || Number.isNaN(ts) || ts <= 0) return null;
  const ms = ts < 1_000_000_000_000 ? ts * 1000 : ts;
  return new Date(ms).toLocaleString();
}

function getDownloadTitle(item: DownloadInfo | DownloadHistoryItem): string {
  return item.title ?? i18n.t('downloads:untitled', { id: item.id });
}

const STATUS_LABEL_KEYS = {
  active: 'downloads:statusActive',
  queued: 'downloads:statusQueued',
  success: 'downloads:statusSuccess',
  failed: 'downloads:statusFailed',
  partial: 'downloads:statusPartial',
  skipped: 'downloads:statusSkipped',
  deleted: 'downloads:statusDeleted',
  pending_retry: 'downloads:statusPendingRetry',
  unknown: 'downloads:statusUnknown',
} as const;

/** A status this app does not know yet is shown as the backend sent it. */
function getStatusLabel(status: string): string {
  return Object.hasOwn(STATUS_LABEL_KEYS, status)
    ? i18n.t(STATUS_LABEL_KEYS[status as keyof typeof STATUS_LABEL_KEYS])
    : status;
}

function getItemKey(item: ListItem, index: number): string {
  return item.id ? `${item.id}-${index}` : `download-item-${index}`;
}

const PAGE_SIZE = 20;

type QueueKind = 'active' | 'queued';
type QueueItem = DownloadInfo & { _kind: QueueKind };
type ListItem = QueueItem | DownloadHistoryItem;
type SectionKind = 'queue' | 'history';
type Section = {
  kind: SectionKind;
  title: string;
  data: ListItem[];
  total: number;
  loaded: boolean;
  errorMessage?: string;
  /** Shown instead of the data when it is not for this user. */
  notice?: string;
};

export function DownloadsScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { colors } = useAppTheme();
  const canPoll = useCanPoll();

  const statusQuery = usePollingQuery({
    queryKey: downloadQueryKeys.status,
    queryFn: () => DownloadRepository.getDownloadStatus(),
    canPoll,
    getIntervalMs: data =>
      data?.activeDownloads?.length || data?.queuedDownloads?.length ? 2000 : false,
  });

  const activeDownloads = useMemo(
    () => statusQuery.data?.activeDownloads ?? [],
    [statusQuery.data?.activeDownloads]
  );
  const queuedDownloads = useMemo(
    () => statusQuery.data?.queuedDownloads ?? [],
    [statusQuery.data?.queuedDownloads]
  );
  const hasQueueWork = activeDownloads.length > 0 || queuedDownloads.length > 0;

  const historyQuery = usePollingQuery({
    queryKey: downloadQueryKeys.history,
    queryFn: () => DownloadRepository.getDownloadHistory(),
    canPoll,
    getIntervalMs: () => (hasQueueWork ? 5000 : 30000),
  });
  const refetchStatus = statusQuery.refetch;
  const refetchHistory = historyQuery.refetch;

  const history = useMemo(() => historyQuery.data ?? [], [historyQuery.data]);
  // Backends from v1.11.32 on keep the history from visitors.
  const isHistoryForbidden = historyQuery.error?.code === 'FORBIDDEN';

  const queueItems = useMemo<QueueItem[]>(
    () => [
      ...activeDownloads.map(item => ({ ...item, _kind: 'active' as const })),
      ...queuedDownloads.map(item => ({ ...item, _kind: 'queued' as const })),
    ],
    [activeDownloads, queuedDownloads]
  );

  const [queueVisible, setQueueVisible] = useState(PAGE_SIZE);
  const [historyVisible, setHistoryVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    setQueueVisible(prev => Math.min(Math.max(prev, PAGE_SIZE), Math.max(PAGE_SIZE, queueItems.length)));
  }, [queueItems.length]);

  useEffect(() => {
    setHistoryVisible(prev => Math.min(Math.max(prev, PAGE_SIZE), Math.max(PAGE_SIZE, history.length)));
  }, [history.length]);

  const sections = useMemo<Section[]>(
    () => [
      {
        kind: 'queue',
        title: t('sectionQueue'),
        data: queueItems.slice(0, queueVisible),
        total: queueItems.length,
        loaded: statusQuery.data !== undefined,
        errorMessage: statusQuery.error?.message,
      },
      {
        kind: 'history',
        title: t('sectionHistory'),
        data: history.slice(0, historyVisible),
        total: history.length,
        loaded: historyQuery.data !== undefined,
        errorMessage: isHistoryForbidden ? undefined : historyQuery.error?.message,
        notice: isHistoryForbidden ? t('downloads:historyAdminOnly') : undefined,
      },
    ],
    [
      queueItems,
      queueVisible,
      history,
      historyVisible,
      statusQuery.data,
      statusQuery.error,
      historyQuery.data,
      historyQuery.error,
      isHistoryForbidden,
      t,
    ]
  );

  const loadMore = useCallback(() => {
    if (queueVisible < queueItems.length) {
      setQueueVisible(prev => Math.min(prev + PAGE_SIZE, queueItems.length));
    } else if (historyVisible < history.length) {
      setHistoryVisible(prev => Math.min(prev + PAGE_SIZE, history.length));
    }
  }, [queueVisible, queueItems.length, historyVisible, history.length]);

  // Without data the section itself shows the error.
  const refreshError =
    (statusQuery.isRefetchError ? statusQuery.error : null) ??
    (historyQuery.isRefetchError ? historyQuery.error : null);

  const { refreshing, onRefresh } = useManualRefresh(
    useCallback(
      () => Promise.all([refetchStatus(), refetchHistory()]),
      [refetchStatus, refetchHistory]
    )
  );

  if (!statusQuery.isFetched && !historyQuery.isFetched) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>{t('loadingDownloads')}</Text>
      </View>
    );
  }

  return (
    <SectionList<ListItem, Section>
      sections={sections}
      style={styles.container}
      contentContainerStyle={styles.content}
      keyExtractor={(item, index) => getItemKey(item, index)}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
      }
      ListHeaderComponent={
        refreshError != null ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>
              {t('refreshFailed', { message: refreshError.message })}
            </Text>
          </View>
        ) : null
      }
      renderSectionHeader={({ section }) => {
        const s = section as Section;
        return (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{s.title}</Text>
            {s.kind === 'queue' && s.loaded && (
              <Text style={styles.sectionMeta}>
                {t('downloads:queueSummary', {
                  active: activeDownloads.length,
                  queued: queuedDownloads.length,
                })}
              </Text>
            )}
            {!s.loaded && (
              <Text style={s.errorMessage != null ? styles.errorText : styles.emptyText}>
                {s.notice ?? s.errorMessage ?? t('loading')}
              </Text>
            )}
            {s.loaded && s.total === 0 && (
              <Text style={styles.emptyText}>
                {s.kind === 'queue'
                  ? t('emptyDownloadQueue')
                  : t('emptyDownloadHistory')}
              </Text>
            )}
          </View>
        );
      }}
      renderSectionFooter={({ section }) => {
        const s = section as Section;
        const shown = s.data.length;
        if (s.total > shown) {
          return (
            <Text style={styles.sectionFooter}>
              {t('downloads:showing', { shown, total: s.total })}
            </Text>
          );
        }
        return null;
      }}
      renderItem={({ item, section }) => {
        const s = section as Section;
        if (s.kind === 'queue') {
          const queueItem = item as QueueItem;
          const progress = formatProgress(queueItem.progress);
          return (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{getDownloadTitle(queueItem)}</Text>
              <Text style={styles.cardMeta}>
                {t('downloads:status', { status: getStatusLabel(queueItem._kind) })}
              </Text>
              {queueItem._kind === 'active' && progress != null && (
                <Text style={styles.cardMeta}>{t('downloads:progress', { progress })}</Text>
              )}
              {queueItem._kind === 'active' && queueItem.speed != null && (
                <Text style={styles.cardMeta}>
                  {t('downloads:speed', { speed: queueItem.speed })}
                </Text>
              )}
            </View>
          );
        }
        const historyItem = item as DownloadHistoryItem;
        const at = formatTimestamp(historyItem.finishedAt);
        const { error } = historyItem;
        const skippedFragments = error != null ? getSkippedFragments(error) : null;
        return (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{getDownloadTitle(historyItem)}</Text>
            <Text style={styles.cardMeta}>
              {t('downloads:status', {
                status: getStatusLabel(historyItem.status ?? 'unknown'),
              })}
            </Text>
            {at != null && (
              <Text style={styles.cardMeta}>{t('downloads:finished', { time: at })}</Text>
            )}
            {error != null && (
              <Text style={styles.cardError}>
                {skippedFragments != null
                  ? t('downloadIncomplete', { count: skippedFragments })
                  : error}
              </Text>
            )}
          </View>
        );
      }}
      stickySectionHeadersEnabled={false}
      onEndReached={loadMore}
      onEndReachedThreshold={0.4}
      initialNumToRender={PAGE_SIZE}
    />
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      padding: 16,
      paddingBottom: 32,
    },
    centered: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.background,
      padding: 24,
    },
    loadingText: {
      color: colors.textSecondary,
      marginTop: 12,
    },
    sectionHeader: {
      backgroundColor: colors.background,
      paddingTop: 8,
      paddingBottom: 4,
    },
    sectionFooter: {
      color: colors.textMuted,
      fontSize: 12,
      paddingVertical: 8,
      textAlign: 'center',
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '600',
      marginBottom: 6,
    },
    sectionMeta: {
      color: colors.textMuted,
      fontSize: 13,
      marginBottom: 10,
    },
    emptyText: {
      color: colors.textMuted,
      fontSize: 14,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 10,
      padding: 12,
      marginBottom: 8,
    },
    cardTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '600',
      marginBottom: 4,
    },
    cardMeta: {
      color: colors.textSecondary,
      fontSize: 13,
      marginBottom: 2,
    },
    cardError: {
      color: colors.onErrorSurface,
      fontSize: 13,
      marginTop: 4,
    },
    errorBox: {
      backgroundColor: colors.errorSurface,
      borderRadius: 8,
      padding: 12,
      marginBottom: 12,
    },
    errorText: {
      color: colors.onErrorSurface,
      fontSize: 13,
    },
  });
