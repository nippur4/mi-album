import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminChip } from '@/components/admin-list';
import { AlbumModActions } from '@/components/album-mod-actions';
import { EmptyState } from '@/components/empty-state';
import { MediaThumb } from '@/components/media-thumb';
import { ScreenHeader } from '@/components/screen-header';
import { StatusBadge } from '@/components/status-badge';
import { StickerCell } from '@/components/sticker-cell';
import { StickerZoomModal } from '@/components/sticker-zoom-modal';
import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import { errorMessage } from '@/lib/errors';
import { useAdminAlbumReview, type AdminAlbumReview } from '@/lib/queries/admin';
import type { Sticker } from '@/lib/queries/albums';
import { r2Url } from '@/lib/storage';
import { useDesktopCap, useIsDesktop } from '@/lib/use-is-desktop';

// Revisión de un álbum para moderar: carátula, sobre y TODAS las figuritas a la
// vista (la vista de jugador muestra siluetas), sin necesidad de unirse.
export default function AdminAlbumReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const desktopCap = useDesktopCap(960);
  const columns = useIsDesktop() ? 6 : 3;
  const { album, error, isRefetching, refetch } = useAdminAlbumReview(id);
  const [zoomUrl, setZoomUrl] = useState<string | null>(null);

  // Las listas de donde se vino quedaron viejas.
  function refreshLists() {
    qc.invalidateQueries({ queryKey: ['admin', 'albums'] });
    qc.invalidateQueries({ queryKey: ['admin', 'reports'] });
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={desktopCap}>
        <ScreenHeader title="Revisar álbum" back />
      </View>

      {!album ? (
        <View style={styles.center}>
          {error ? (
            <Text style={styles.error}>{errorMessage(error)}</Text>
          ) : (
            <ActivityIndicator color={Colors.red} />
          )}
        </View>
      ) : (
        <FlatList
          // numColumns no puede cambiar sobre la misma lista.
          key={columns}
          data={album.stickers}
          numColumns={columns}
          keyExtractor={(s) => s.id}
          contentContainerStyle={[styles.scroll, desktopCap]}
          columnWrapperStyle={styles.gridRow}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={Colors.red} />
          }
          ListHeaderComponent={
            <ReviewHeader
              album={album}
              onChanged={() => {
                refetch();
                refreshLists();
              }}
              onDeleted={() => {
                refreshLists();
                if (router.canGoBack()) router.back();
                else router.replace('/admin');
              }}
            />
          }
          ListEmptyComponent={<EmptyState title="No tiene figuritas cargadas." />}
          renderItem={({ item }) => (
            <View style={[styles.cell, { maxWidth: `${100 / columns}%` }]}>
              <StickerCell
                // La celda solo usa id, número, rareza e imágenes.
                sticker={item as Sticker}
                onPress={() => setZoomUrl(r2Url(item.large_key) ?? null)}
              />
              <Text style={styles.cellName} numberOfLines={1}>{item.name}</Text>
            </View>
          )}
        />
      )}

      {zoomUrl && (
        <StickerZoomModal visible url={zoomUrl} onClose={() => setZoomUrl(null)} />
      )}
    </SafeAreaView>
  );
}

function ReviewHeader({
  album,
  onChanged,
  onDeleted,
}: {
  album: AdminAlbumReview;
  onChanged: () => void;
  onDeleted: () => void;
}) {
  return (
    <View style={styles.header}>
      <Text style={styles.name}>{album.name}</Text>
      <View style={styles.chips}>
        <StatusBadge variant={album.status as any} />
        {album.is_public && <AdminChip tone="green" label="PÚBLICO" />}
        {!!album.blocked_at && <AdminChip tone="red" label="BLOQUEADO" />}
      </View>
      <Text style={styles.meta}>
        {album.owner_name ? `@${album.owner_name}` : 'Sin dueño'} · {album.member_count} jugando ·{' '}
        {album.stickers.length} de {album.total_stickers} figuritas
      </Text>
      <View style={styles.media}>
        <View style={styles.mediaCol}>
          <MediaThumb mediaKey={album.cover_thumb_key} seed={album.name} width={120} aspect={4 / 5} borderRadius={10} />
          <Text style={styles.label}>CARÁTULA</Text>
        </View>
        <View style={styles.mediaCol}>
          <MediaThumb mediaKey={album.pack_thumb_key} seed={album.name} width={112} aspect={3 / 4} borderRadius={10} />
          <Text style={styles.label}>SOBRE</Text>
        </View>
      </View>
      <AlbumModActions
        albumId={album.id}
        blocked={!!album.blocked_at}
        onChanged={onChanged}
        onDeleted={onDeleted}
        hideView
      />
      <Text style={styles.label}>FIGURITAS</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.paper },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.screenX },
  error: { fontFamily: FontFamily.body, fontSize: FontSize.body, color: Colors.red, textAlign: 'center' },
  scroll: { paddingHorizontal: Spacing.screenX, paddingBottom: Spacing.xxl },
  header: { gap: Spacing.md, paddingBottom: Spacing.md },
  name: { fontFamily: FontFamily.display, fontSize: 26, color: Colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
  meta: { fontFamily: FontFamily.body, fontSize: FontSize.bodySmall, color: Colors.inkSoft },
  media: { flexDirection: 'row', gap: Spacing.lg },
  mediaCol: { gap: Spacing.xs },
  label: {
    fontFamily: FontFamily.mono,
    fontSize: FontSize.monoLabelSmall,
    fontWeight: '700',
    color: Colors.muted,
    letterSpacing: 1.5,
  },
  gridRow: { marginHorizontal: -Spacing.xs },
  cell: { flex: 1, padding: Spacing.xs, gap: 2 },
  cellName: { fontFamily: FontFamily.body, fontSize: FontSize.caption, color: Colors.inkSoft },
});
