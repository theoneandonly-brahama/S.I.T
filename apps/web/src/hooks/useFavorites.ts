import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addFavorite,
  getFavoritesDelta,
  listFavorites,
  removeFavorite,
  type FavoriteTargetType,
} from '../api/client.ts';
import type { StoredSession } from '../auth/session.ts';

type Fav = {
  id: string;
  targetType: FavoriteTargetType;
  targetId: string;
  deletedAt: string | null;
  updatedAt: string;
};
export function useFavorites(session: StoredSession | null) {
  const [items, setItems] = useState<Fav[]>([]);
  const [loading, setLoading] = useState(false);
  const token = session?.tokens.accessToken;
  const refresh = useCallback(async () => {
    if (!token) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const res = await listFavorites(token, { limit: 100, offset: 0 });
      setItems(
        res.data.map((f) => ({
          id: f.id,
          targetType: f.targetType as FavoriteTargetType,
          targetId: f.targetId,
          deletedAt: f.deletedAt,
          updatedAt: f.updatedAt,
        }))
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const syncDelta = useCallback(async () => {
    if (!token || items.length === 0) {
      await refresh();
      return;
    }
    const since = items.reduce(
      (max, f) => (f.updatedAt > max ? f.updatedAt : max),
      items[0].updatedAt
    );
    try {
      const delta = await getFavoritesDelta(token, since);
      setItems((prev) => {
        const map = new Map(prev.map((f) => [f.id, f]));
        for (const f of delta.data)
          map.set(f.id, {
            id: f.id,
            targetType: f.targetType as FavoriteTargetType,
            targetId: f.targetId,
            deletedAt: f.deletedAt,
            updatedAt: f.updatedAt,
          });
        return Array.from(map.values()).filter((f) => !f.deletedAt);
      });
    } catch {
      await refresh();
    }
  }, [token, items, refresh]);

  useEffect(() => {
    const onFocus = () => {
      void syncDelta();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [syncDelta]);

  const active = useMemo(() => items.filter((f) => !f.deletedAt), [items]);
  const isFavorite = useCallback(
    (targetType: FavoriteTargetType, targetId: string) =>
      active.some(
        (f) => f.targetType === targetType && f.targetId === targetId
      ),
    [active]
  );
  const toggle = useCallback(
    async (targetType: FavoriteTargetType, targetId: string) => {
      if (!token) return;
      const existing = active.find(
        (f) => f.targetType === targetType && f.targetId === targetId
      );
      if (existing) {
        const res = await removeFavorite(token, existing.id);
        setItems((prev) =>
          prev.map((f) =>
            f.id === existing.id
              ? { ...f, deletedAt: res.deletedAt, updatedAt: res.updatedAt }
              : f
          )
        );
      } else {
        const res = await addFavorite(token, { targetType, targetId });
        setItems((prev) => [
          ...prev.filter((f) => f.id !== res.id),
          {
            id: res.id,
            targetType: res.targetType as FavoriteTargetType,
            targetId: res.targetId,
            deletedAt: res.deletedAt,
            updatedAt: res.updatedAt,
          },
        ]);
      }
    },
    [token, active]
  );

  return { favorites: active, loading, refresh, syncDelta, isFavorite, toggle };
}
