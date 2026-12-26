// Mis favoritos: buscar usuarios para agregar y ver, por cada favorito, en qué
// álbumes que comparten hay cambios posibles. Tocar un álbum abre sus
// Coincidencias ya filtradas por esa persona.

import Feather from '@expo/vector-icons/Feather';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { CardSearchField } from '@/components/card-search-field';
import { EmptyState } from '@/components/empty-state';
import { FavoriteButton } from '@/components/favorite-button';
import { ScreenHeader } from '@/components/screen-header';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { errorMessage } from '@/lib/errors';
import {
  SEARCH_MIN,
  useFavoriteTrades,
  useMyFavorites,
  useUserSearch,
  type FavoriteTrade,
  type UserLite,
} from '@/lib/queries/favorites';
import { useDesktopCap } from '@/lib/use-is-desktop';

export default function FavoritesScreen() {
  const router = useRouter();
  const desktopCap = useDesktopCap(720);
  const [query, setQuery] = useState('');
  // La búsqueda va al server: esperamos a que deje de tipear.
  const [term, setTerm] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setTerm(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  const { favorites, isLoading, error, isRefetching, refetch } = useMyFavorites();
  const { trades, isLoading: tradesLoading, refetch: refetchTrades } = useFavoriteTrades();
  const { results, isLoading: searching, error: searchError } = useUserSearch(term);

  const typing = query.trim().length > 0;
  const pendingSearch = searching || query.trim() !== term;

  function openAlbum(t: FavoriteTrade) {
    router.push(`/trade/matches?albumId=${t.album_id}&tab=matches&user=${t.user_id}`);
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={desktopCap}>
        <ScreenHeader title="Mis favoritos" back />
      </View>
      <ScrollView
        contentContainerStyle={[styles.inner, desktopCap]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetch();
              refetchTrades();
            }}
            tintColor={Colors.red}
          />
        }
      >
        <CardSearchField value={query} onChange={setQuery} placeholder="Buscar un usuario por su nombre" />

        {typing ? (
          query.trim().length < SEARCH_MIN ? (
            <Text style={styles.note}>Escribí al menos {SEARCH_MIN} letras.</Text>
          ) : pendingSearch ? (
            <ActivityIndicator color={Colors.red} style={styles.spinner} />
          ) : searchError ? (
            <Text style={styles.error}>{errorMessage(searchError)}</Text>
          ) : results.length === 0 ? (
            <EmptyState title="No encontramos a nadie." body="Buscá por cómo empieza su nombre de usuario." />
          ) : (
            results.map((u) => (
              <View key={u.user_id} style={styles.card}>
                <UserRow user={u} />
              </View>
            ))
          )
        ) : isLoading ? (
          <ActivityIndicator color={Colors.red} style={styles.spinner} />
        ) : error && favorites.length === 0 ? (
          <Text style={styles.error}>{errorMessage(error)}</Text>
        ) : favorites.length === 0 ? (
          <EmptyState
            title="Todavía no tenés favoritos."
            body="Buscá a alguien por su nombre o tocá la estrella en una coincidencia o una oferta. Es tu lista privada: nadie se entera."
          />
        ) : (
          favorites.map((u) => {
            const albums = (trades ?? []).filter((t) => t.user_id === u.user_id);
            return (
              <View key={u.user_id} style={styles.card}>
                <UserRow user={u} />
                {albums.map((t) => (
                  <Pressable
                    key={t.album_id}
                    onPress={() => openAlbum(t)}
                    style={({ pressed }) => [styles.albumRow, pressed && styles.pressed]}
                  >
                    <Feather name="repeat" size={14} color={Colors.red} />
                    <View style={styles.albumText}>
                      <Text style={styles.albumName} numberOfLines={1}>{t.album_name}</Text>
                      <Text style={styles.albumCount}>
                        {t.matches === 1 ? '1 cambio posible' : `${t.matches} cambios posibles`}
                      </Text>
                    </View>
                    <Feather name="chevron-right" size={16} color={Colors.muted} />
                  </Pressable>
                ))}
                {albums.length === 0 && (
                  <Text style={styles.note}>
                    {tradesLoading
                      ? 'Buscando cambios…'
                      : trades
                        ? 'Por ahora no hay cambios posibles.'
                        : 'No pudimos buscar los cambios.'}
                  </Text>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function UserRow({ user }: { user: UserLite }) {
  return (
    <View style={styles.userRow}>
      <Avatar source={user.display_name || '?'} imageKey={user.avatar_thumb_key} size={40} />
      <Text style={styles.name} numberOfLines={1}>{user.display_name}</Text>
      <FavoriteButton userId={user.user_id} name={user.display_name} avatarKey={user.avatar_thumb_key} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.paper },
  inner: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxl,
    gap: Spacing.md,
  },
  spinner: { marginTop: Spacing.xl },
  card: {
    backgroundColor: Colors.paper2,
    borderRadius: Radius.cardLg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  name: {
    flex: 1,
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    fontWeight: '700',
    color: Colors.ink,
  },
  albumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.paper,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pressed: { opacity: 0.85 },
  albumText: { flex: 1, gap: 2 },
  albumName: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    fontWeight: '700',
    color: Colors.ink,
  },
  albumCount: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.caption,
    fontWeight: '700',
    color: Colors.red,
  },
  note: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.caption,
    color: Colors.inkSoft,
  },
  error: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    color: Colors.red,
  },
});
