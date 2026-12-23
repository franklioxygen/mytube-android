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
import { SubscriptionRepository, subscriptionQueryKeys } from '../../../core/repositories';
import { useCanPoll, usePollingQuery } from '../../../core/utils/polling';
import type { Subscription, SubscriptionTask } from '../../../types';

type NormalizedTaskStatus = 'active' | 'paused' | 'completed' | 'cancelled' | 'unknown';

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
  return item.playlistName ?? item.author ?? `Task ${item.id}`;
}

function getTaskProgress(item: SubscriptionTask): number | null {
  if (!item.totalVideos || item.currentVideoIndex == null) return null;
  return Math.min(100, Math.round((item.currentVideoIndex / item.totalVideos) * 100));
}

export function SubscriptionsScreen() {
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
  const refreshing = tasksQuery.isRefetching || subscriptionsQuery.isRefetching;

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

  const refreshAll = useCallback(() => {
    refetchTasks().catch(() => {});
    refetchSubscriptions().catch(() => {});
  }, [refetchTasks, refetchSubscriptions]);

  if (!tasksQuery.isFetched && !subscriptionsQuery.isFetched) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading subscriptions…</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refreshAll} tintColor="#0a7ea4" />
      }
    >
      {refreshError != null && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>Could not refresh: {refreshError.message}</Text>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Tasks</Text>
        {tasksQuery.data !== undefined && (
          <Text style={styles.sectionMeta}>
            active {summary.active} | paused {summary.paused} | completed {summary.completed} | cancelled {summary.cancelled} | unknown {summary.unknown}
          </Text>
        )}
        {tasksQuery.data === undefined ? (
          <Text style={tasksQuery.error != null ? styles.errorText : styles.emptyText}>
            {tasksQuery.error?.message ?? 'Loading…'}
          </Text>
        ) : tasks.length === 0 ? (
          <Text style={styles.emptyText}>No active subscription tasks.</Text>
        ) : (
          tasks.map((task, index) => {
            const status = normalizeTaskStatus(task.status);
            const updatedAt = formatTimestamp(task.updatedAt);
            const progress = getTaskProgress(task);
            const error = task.planningError?.message ?? task.error;
            return (
              <View key={`${task.id}-${index}`} style={styles.card}>
                <Text style={styles.cardTitle}>{getTaskLabel(task)}</Text>
                <Text style={styles.cardMeta}>Status: {status}</Text>
                {progress != null && (
                  <Text style={styles.cardMeta}>Progress: {progress}%</Text>
                )}
                {typeof task.failedCount === 'number' && (
                  <Text style={styles.cardMeta}>Failed: {task.failedCount}</Text>
                )}
                {updatedAt != null && <Text style={styles.cardMeta}>Updated: {updatedAt}</Text>}
                {error ? <Text style={styles.cardError}>{error}</Text> : null}
              </View>
            );
          })
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Subscriptions</Text>
        {subscriptionsQuery.data === undefined ? (
          <Text style={subscriptionsQuery.error != null ? styles.errorText : styles.emptyText}>
            {subscriptionsQuery.error?.message ?? 'Loading…'}
          </Text>
        ) : subscriptions.length === 0 ? (
          <Text style={styles.emptyText}>No subscriptions found.</Text>
        ) : (
          subscriptions.map((subscriptionItem, index) => (
            <View key={`${subscriptionItem.id}-${index}`} style={styles.card}>
              <Text style={styles.cardTitle}>{getSubscriptionLabel(subscriptionItem)}</Text>
              <Text style={styles.cardMeta}>Paused: {subscriptionItem.paused ? 'yes' : 'no'}</Text>
              {typeof subscriptionItem.downloadCount === 'number' && (
                <Text style={styles.cardMeta}>Downloaded: {subscriptionItem.downloadCount}</Text>
              )}
              {formatTimestamp(subscriptionItem.lastCheck) != null && (
                <Text style={styles.cardMeta}>
                  Last check: {formatTimestamp(subscriptionItem.lastCheck)}
                </Text>
              )}
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a1a',
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 24,
  },
  loadingText: {
    color: '#aaa',
    marginTop: 12,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 6,
  },
  sectionMeta: {
    color: '#888',
    fontSize: 13,
    marginBottom: 10,
  },
  emptyText: {
    color: '#888',
    fontSize: 14,
  },
  card: {
    backgroundColor: '#2a2a2a',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  cardTitle: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 4,
  },
  cardMeta: {
    color: '#aaa',
    fontSize: 13,
    marginBottom: 2,
  },
  cardError: {
    color: '#ff8b8b',
    fontSize: 13,
    marginTop: 4,
  },
  errorBox: {
    backgroundColor: '#332222',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  errorText: {
    color: '#ff8b8b',
    fontSize: 13,
  },
});
