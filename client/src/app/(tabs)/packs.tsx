import Feather from '@expo/vector-icons/Feather';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';

import { DailyAlbumRow } from '@/components/daily-album-row';
import { EmptyState } from '@/components/empty-state';
import { HeaderAvatar } from '@/components/header-avatar';
import { MediaThumb } from '@/components/media-thumb';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { errorMessage } from '@/lib/errors';
import { claimAdPack, useAdPackSummary } from '@/lib/queries/packs';
import { useMyPacksTabData } from '@/lib/queries/packs-tab';
import { ADS_SUPPORTED, showRewardedAd } from '@/lib/rewarded-ad';
import { useDesktopCap, useIsDesktop } from '@/lib/use-is-desktop';
import { useFocusRefetchStale } from '@/lib/use-focus-refetch';

export default function PacksTab() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const desktopCap = useDesktopCap(1080);
  const qc = useQueryClient();
  // Bundle: pending packs + playable albums (con daily status) en 1 sola RPC.
  // Antes eran 4 queries (pending + owned + joined + daily batch).
  const { pending, playable, refetch } = useMyPacksTabData();
  // Solo álbumes con daily habilitado: DailyAlbumRow renderiza null para los
  // apagados, pero su wrapper dejaba huecos en el grid desktop.
  const dailyRows = playable.filter((r) => r.daily.enabled);

  // Sobre extra por publicidad (álbumes especiales, solo Android): resumen
  // batch con qué álbumes califican + cupo global del día.
  const { adSummary, refetchAdSummary } = useAdPackSummary(ADS_SUPPORTED);
  const [adBusyAlbum, setAdBusyAlbum] = useState<string | null>(null);

  async function onWatchAd(albumId: string) {
    if (adBusyAlbum) return;
    setAdBusyAlbum(albumId);
    try {
      const rewarded = await showRewardedAd();
      if (!rewarded) return;
      const { error } = await claimAdPack(albumId);
      if (error) {
        Alert.alert('No se pudo', errorMessage(error));
        return;
      }
      // El sobre nuevo entra a "sin abrir" y baja el cupo del día.
      refetch();
      refetchAdSummary();
      qc.invalidateQueries({ queryKey: ['ad-packs'] });
      qc.invalidateQueries({ queryKey: ['player-album', 'sidedata', albumId] });
    } finally {
      setAdBusyAlbum(null);
    }
  }

  useFocusRefetchStale(['packs-tab']);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={[styles.scroll, desktopCap]}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.kicker}>SOBRES</Text>
            <Text style={styles.title}>POR ABRIR</Text>
          </View>
          <HeaderAvatar size={44} />
        </View>

        {/* Acceso rápido a escanear QR de owner */}
        <Pressable
          onPress={() => router.push('/pack/scan')}
          style={({ pressed }) => [styles.scanRow, pressed && styles.pressed]}
        >
          <Feather name="camera" size={20} color={Colors.paper} />
          <View style={{ flex: 1 }}>
            <Text style={styles.scanTitle}>Escanear QR del owner</Text>
            <Text style={styles.scanSub}>Sumá sobres extra escaneando un QR.</Text>
          </View>
          <Feather name="chevron-right" size={20} color={Colors.paper} />
        </Pressable>

        {/* Sobres pendientes (sin abrir) por álbum */}
        {pending.length === 0 ? (
          <EmptyState
            style={styles.empty}
            title="No tenés sobres pendientes."
            body="Reclamá tu sobre diario o escaneá el QR de un álbum."
          />
        ) : (
          <View style={[styles.rowList, isDesktop && styles.rowGrid]}>
            {pending.map((row) => (
              <Pressable
                key={row.album_id}
                style={({ pressed }) => [
                  styles.pendingRow,
                  isDesktop && styles.rowGridItem,
                  pressed && styles.pressed,
                ]}
                onPress={() => router.push(`/pack/open?albumId=${row.album_id}`)}
              >
                <MediaThumb
                  mediaKey={row.pack_thumb_key}
                  seed={row.album_name}
                  width={42}
                  aspect={3 / 4}
                  borderRadius={8}
                />
                <View style={styles.center}>
                  <Text style={styles.name} numberOfLines={1}>{row.album_name}</Text>
                  <Text style={styles.subPending}>
                    {row.count} sobre{row.count > 1 ? 's' : ''} sin abrir
                  </Text>
                  {row.specialCount > 0 && (
                    <Text style={styles.subSpecial}>
                      {row.specialCount === row.count
                        ? row.count === 1 ? 'Es especial' : 'Son especiales'
                        : `Incluye ${row.specialCount} especial${row.specialCount > 1 ? 'es' : ''}`}
                    </Text>
                  )}
                </View>
                <View style={styles.actionRed}>
                  <Text style={styles.actionLabelLight}>Abrir</Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}

        {/* Sobre diario por álbum jugable */}
        {dailyRows.length > 0 && (
          <View style={{ gap: Spacing.sm }}>
            <Text style={styles.sectionLabel}>SOBRE DIARIO GRATIS</Text>
            <View style={[styles.rowList, isDesktop && styles.rowGrid]}>
              {dailyRows.map((row) => (
                <View key={row.album_id} style={isDesktop ? styles.rowGridItem : undefined}>
                  <DailyAlbumRow
                    album={{
                      id: row.album_id,
                      name: row.album_name,
                      pack_thumb_key: row.pack_thumb_key,
                    }}
                    status={row.daily}
                    onClaimed={() => {
                      // Se refresca igual, por si vuelve sin abrirlo.
                      refetch();
                      qc.invalidateQueries({
                        queryKey: ['player-album', 'sidedata', row.album_id],
                      });
                      router.push(`/pack/open?albumId=${row.album_id}`);
                    }}
                    adAvailable={
                      !!adSummary &&
                      adSummary.albumIds.has(row.album_id) &&
                      adSummary.remaining > 0
                    }
                    adBusy={adBusyAlbum === row.album_id}
                    onWatchAd={() => onWatchAd(row.album_id)}
                  />
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.paper },
  scroll: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxl,
    gap: Spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  headerText: { gap: Spacing.xs, flex: 1 },
  kicker: {
    fontFamily: FontFamily.mono,
    fontSize: FontSize.monoLabelSmall,
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  title: {
    fontFamily: FontFamily.display,
    fontSize: 32,
    color: Colors.ink,
    letterSpacing: 1,
  },
  sectionLabel: {
    fontFamily: FontFamily.mono,
    fontSize: FontSize.monoLabelSmall,
    color: Colors.muted,
    letterSpacing: 1.5,
  },
  rowList: {
    gap: Spacing.listGap,
  },
  // Desktop: filas en 2 columnas.
  rowGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  rowGridItem: {
    flexBasis: '48%',
    flexGrow: 1,
    maxWidth: 540,
  },
  // Va entre secciones del tab, no al tope de la pantalla.
  empty: { paddingTop: Spacing.lg },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.paper2,
    borderRadius: Radius.cardLg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  pressed: { opacity: 0.85 },
  center: { flex: 1, gap: 2 },
  name: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    fontWeight: '700',
    color: Colors.ink,
  },
  subPending: {
    fontFamily: FontFamily.mono,
    fontSize: 10,
    color: Colors.red,
    letterSpacing: 1.2,
    fontWeight: '700',
  },
  subSpecial: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.caption,
    fontWeight: '700',
    color: Colors.goldDarker,
  },
  actionRed: {
    backgroundColor: Colors.red,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  actionLabelLight: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    fontWeight: '800',
    color: Colors.paper,
    letterSpacing: 0.5,
  },
  scanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.ink,
    borderRadius: Radius.cardLg,
    padding: Spacing.md,
  },
  scanTitle: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    fontWeight: '700',
    color: Colors.paper,
  },
  scanSub: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.caption,
    color: Colors.muted,
    marginTop: 2,
  },
});
