import { useCallback, useState } from 'react';

/**
 * State of a pull-to-refresh control that follows only the user's own refreshes. A
 * query's `isRefetching` is also true during polls, which would flash the spinner.
 */
export function useManualRefresh(refresh: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } catch {
      // The queries report their own errors.
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);
  return { refreshing, onRefresh };
}
