/**
 * Subscription list/task endpoints per 06-state-and-polling.md.
 */

import { apiGet } from '../client';
import {
  SubscriptionListSchema,
  SubscriptionTaskListSchema,
  parseWithSchema,
} from '../schemas';
import type { Subscription, SubscriptionTask } from '../../../types';

export async function getSubscriptions(): Promise<Subscription[]> {
  const raw = await apiGet<unknown>('/subscriptions');
  return parseWithSchema(SubscriptionListSchema, raw, 'getSubscriptions');
}

export async function getSubscriptionTasks(): Promise<SubscriptionTask[]> {
  const raw = await apiGet<unknown>('/subscriptions/tasks');
  return parseWithSchema(
    SubscriptionTaskListSchema,
    raw,
    'getSubscriptionTasks'
  );
}
