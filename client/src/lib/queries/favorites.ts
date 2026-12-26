// Usuarios favoritos: lista privada y unidireccional (el otro no se entera ni
// tiene que aceptar) para encontrar rápido con quién cambiar. No da acceso a
// los álbumes de nadie. Ver migración 0088.

import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession } from '@/lib/auth';
import { toAppError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export interface UserLite {
  user_id: string;
  display_name: string;
  avatar_thumb_key: string | null;
}

export interface FavoriteTrade {
  user_id: string;
  album_id: string;
  album_name: string;
  matches: number;
}

export const SEARCH_MIN = 2;

const favoritesKey = (uid: string | undefined) => ['favorites', uid ?? 'anon'] as const;

export function useMyFavorites() {
  const { session } = useSession();
  const uid = session?.user.id;
  const q = useQuery({
    queryKey: favoritesKey(uid),
    enabled: !!uid,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fn_my_favorites');
      if (error) throw toAppError(error);
      return (data ?? []) as UserLite[];
    },
  });
  return {
    favorites: q.data ?? [],
    isLoading: q.isLoading,
    error: q.error,
    isRefetching: q.isRefetching,
    refetch: q.refetch,
  };
}

export function useFavoriteIds(): Set<string> {
  const { favorites } = useMyFavorites();
  return useMemo(() => new Set(favorites.map((f) => f.user_id)), [favorites]);
}

// Bajo 'trades': bloquear a alguien o cambiar las preferencias ya invalida ese
// prefijo.
export function useFavoriteTrades() {
  const { session } = useSession();
  const uid = session?.user.id;
  const q = useQuery({
    queryKey: ['trades', 'favorites', uid ?? 'anon'] as const,
    enabled: !!uid,
    staleTime: 15_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fn_favorite_trades');
      if (error) throw toAppError(error);
      return (data ?? []) as FavoriteTrade[];
    },
  });
  return { trades: q.data, isLoading: q.isLoading, refetch: q.refetch };
}

export function useUserSearch(query: string) {
  const { session } = useSession();
  const uid = session?.user.id;
  const term = query.trim();
  const enabled = !!uid && term.length >= SEARCH_MIN;
  const q = useQuery({
    queryKey: ['user-search', uid ?? 'anon', term.toLowerCase()] as const,
    enabled,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fn_search_users', { p_query: term });
      if (error) throw toAppError(error);
      return (data ?? []) as UserLite[];
    },
  });
  return { results: q.data ?? [], isLoading: enabled && q.isLoading, error: q.error };
}

// La estrella cambia al instante y se revierte si el server falla. No refresca
// las coincidencias a propósito: reordenaría la lista justo debajo del dedo.
export function useToggleFavorite() {
  const qc = useQueryClient();
  const { session } = useSession();
  const uid = session?.user.id;

  return async function setFavorite(user: UserLite, on: boolean) {
    const key = favoritesKey(uid);
    await qc.cancelQueries({ queryKey: key });
    const apply = (value: boolean) =>
      qc.setQueryData<UserLite[]>(key, (prev) => {
        const rest = (prev ?? []).filter((f) => f.user_id !== user.user_id);
        return value ? [...rest, user] : rest;
      });
    apply(on);
    const { error } = await supabase.rpc('fn_set_favorite', { p_user: user.user_id, p_on: on });
    if (error) {
      apply(!on);
      return { error };
    }
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ['trades', 'favorites'] });
    return { error: null };
  };
}
