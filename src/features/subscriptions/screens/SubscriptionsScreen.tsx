/**
 * Subscriptions + task state with lifecycle-aware polling.
 * Implements 06-state-and-polling.md intervals and compatibility handling.
 */

import React, { useCallback, useMemo } from 'react';
import {
  ScrollView,
  RefreshControl,
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { SubscriptionRepository, subscriptionQueryKeys } from '../../../core/repositories';
import { useCanPoll, usePollingQuery } from '../../../core/utils/polling';
import { useManualRefresh } from '../../../hooks/useManualRefresh';
import { i18n } from '../../../app/i18n';
import { useAppTheme, useThemedStyles, type AppColors } from '../../../app/theme';
import type { Subscription, SubscriptionTask } from '../../../types';

type NormalizedTaskStatus = 'active' | 'paused' | 'completed' | 'cancelled' | 'unknown';

const STATUS_LABEL_KEYS = {
  active: 'subscriptions:statusActive',
  paused: 'subscriptions:statusPaused',
  completed: 'subscriptions:statusCompleted',
  cancelled: 'subscriptions:statusCancelled',
  unknown: 'subscriptions:statusUnknown',
} as const satisfies Record<NormalizedTaskStatus, string>;

function normalizeTaskStatus(status?: string): NormalizedTaskStatus {
  if (status === 'active') return 'active';
  if (status === 'paused') return 'paused';
  if (status === 'completed') return 'completed';
  if (status === 'cancelled') return 'cancelled';
  return 'unknown';
}

function formatTimestamp(ts?: number | null): string | null {
  if (typeof ts !== 'number' || Number.isNaN(ts) || ts <= 0) return null;
  const ms = ts < 1_000_000_000_000 ? ts * 1000 : ts;
  return new Date(ms).toLocaleString();
}

function getSubscriptionLabel(item: Subscription): string {
  return item.author ?? item.authorUrl ?? item.id;
}

function getTaskLabel(item: SubscriptionTask): string {
  return (
    item.playlistName ??
    item.author ??
    i18n.t('subscriptions:untitledTask', { id: item.id })
  );
}

function getTaskProgress(item: SubscriptionTask): number | null {
  if (!item.totalVideos || item.currentVideoIndex == null) return null;
  return Math.min(100, Math.round((item.currentVideoIndex / item.totalVideos) * 100));
}

export function SubscriptionsScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { colors } = useAppTheme();
  const canPoll = useCanPoll();

  const tasksQuery = usePollingQuery({
    queryKey: subscriptionQueryKeys.tasks,
    queryFn: () => SubscriptionRepository.getTasks(),
    canPoll,
    getIntervalMs: data => {
      const hasLiveTask = (data ?? []).some(task => {
        const status = normalizeTaskStatus(task.status);
        return status === 'active' || status === 'paused';
      });
      return hasLiveTask ? 10000 : 60000;
    },
  });

  const subscriptionsQuery = usePollingQuery({
    queryKey: subscriptionQueryKeys.all,
    queryFn: () => SubscriptionRepository.getSubscriptions(),
    canPoll,
    getIntervalMs: () => 30000,
  });
  const refetchTasks = tasksQuery.refetch;
  const refetchSubscriptions = subscriptionsQuery.refetch;

  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const subscriptions = useMemo(
    () => subscriptionsQuery.data ?? [],
    [subscriptionsQuery.data]
  );

  const summary = useMemo(() => {
    const result = {
      active: 0,
      paused: 0,
      completed: 0,
      cancelled: 0,
      unknown: 0,
    };
    for (const task of tasks) {
      result[normalizeTaskStatus(task.status)] += 1;
    }
    return result;
  }, [tasks]);

  // Without data the section itself shows the error.
  const refreshError =
    (tasksQuery.isRefetchError ? tasksQuery.error : null) ??
    (subscriptionsQuery.isRefetchError ? subscriptionsQuery.error : null);

  const { refreshing, onRefresh } = useManualRefresh(
    useCallback(
      () => Promise.all([refetchTasks(), refetchSubscriptions()]),
      [refetchTasks, refetchSubscriptions]
    )
  );

  if (!tasksQuery.isFetched && !subscriptionsQuery.isFetched) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>{t('subscriptions:loading')}</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
      }
    >
      {refreshError != null && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>
            {t('refreshFailed', { message: refreshError.message })}
          </Text>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('subscriptions:tasks')}</Text>
        {tasksQuery.data !== undefined && (
          <Text style={styles.sectionMeta}>
            {t('subscriptions:taskSummary', summary)}
          </Text>
        )}
        {tasksQuery.data === undefined ? (
          <Text style={tasksQuery.error != null ? styles.errorText : styles.emptyText}>
            {tasksQuery.error?.message ?? t('loading')}
          </Text>
        ) : tasks.length === 0 ? (
          <Text style={styles.emptyText}>{t('subscriptions:emptyTasks')}</Text>
        ) : (
          tasks.map((task, index) => {
            const status = normalizeTaskStatus(task.status);
            const updatedAt = formatTimestamp(task.updatedAt);
            const progress = getTaskProgress(task);
            const error = task.planningError?.message ?? task.error;
            return (
              <View key={`${task.id}-${index}`} style={styles.card}>
                <Text style={styles.cardTitle}>{getTaskLabel(task)}</Text>
                <Text style={styles.cardMeta}>
                  {t('subscriptions:status', { status: t(STATUS_LABEL_KEYS[status]) })}
                </Text>
                {progress != null && (
                  <Text style={styles.cardMeta}>
                    {t('subscriptions:progress', { percent: progress })}
                  </Text>
                )}
                {typeof task.failedCount === 'number' && (
                  <Text style={styles.cardMeta}>
                    {t('subscriptions:failed', { failed: task.failedCount })}
                  </Text>
                )}
                {updatedAt != null && (
                  <Text style={styles.cardMeta}>
                    {t('subscriptions:updated', { time: updatedAt })}
                  </Text>
                )}
                {error ? <Text style={styles.cardError}>{error}</Text> : null}
              </View>
            );
          })
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('subscriptions')}</Text>
        {subscriptionsQuery.data === undefined ? (
          <Text style={subscriptionsQuery.error != null ? styles.errorText : styles.emptyText}>
            {subscriptionsQuery.error?.message ?? t('loading')}
          </Text>
        ) : subscriptions.length === 0 ? (
          <Text style={styles.emptyText}>{t('subscriptions:emptySubscriptions')}</Text>
        ) : (
          subscriptions.map((subscriptionItem, index) => (
            <View key={`${subscriptionItem.id}-${index}`} style={styles.card}>
              <Text style={styles.cardTitle}>{getSubscriptionLabel(subscriptionItem)}</Text>
              <Text style={styles.cardMeta}>
                {subscriptionItem.paused
                  ? t('subscriptions:pausedYes')
                  : t('subscriptions:pausedNo')}
              </Text>
              {typeof subscriptionItem.downloadCount === 'number' && (
                <Text style={styles.cardMeta}>
                  {t('subscriptions:downloaded', { downloaded: subscriptionItem.downloadCount })}
                </Text>
              )}
              {formatTimestamp(subscriptionItem.lastCheck) != null && (
                <Text style={styles.cardMeta}>
                  {t('subscriptions:lastCheck', {
                    time: formatTimestamp(subscriptionItem.lastCheck),
                  })}
                </Text>
              )}
            </View>
          ))
        )}
      </View>
    </ScrollView>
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
    section: {
      marginBottom: 20,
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
