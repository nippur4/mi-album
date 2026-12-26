// Sheet para elegir uno de mis álbumes (los que juego). Lo usa el botón
// "Proponer cambio" del tab Cambios: ahí no hay álbum en contexto, así que
// primero se elige y después se entra a Coincidencias de ese álbum. Cada fila
// muestra cuántas coincidencias hay y cuántos cambios quedan.

import Feather from '@expo/vector-icons/Feather';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { EmptyState } from '@/components/empty-state';
import { MediaThumb } from '@/components/media-thumb';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { MATCHES_LIMIT, type AlbumTradeSummary } from '@/lib/queries/trades';

// Shape mínimo que renderiza la lista — le sirve un HomeAlbum o cualquier
// objeto con estos campos.
export interface AlbumForPicker {
  id: string;
  name: string;
  cover_thumb_key: string | null;
  total_stickers?: number;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  albums: AlbumForPicker[];
  isLoading?: boolean;
  // undefined = todavía cargando (o falló): la fila cae al total de figuritas.
  summary?: AlbumTradeSummary[];
  summaryLoading?: boolean;
  title?: string;
  emptyTitle?: string;
  emptyBody?: string;
  onSelect: (albumId: string) => void;
}

const PERIOD_TEXT = { day: 'día', week: 'semana', month: 'mes' } as const;

function matchesText(n: number): string {
  if (n === 0) return 'Sin coincidencias';
  if (n >= MATCHES_LIMIT) return `Más de ${MATCHES_LIMIT - 1} coincidencias`;
  return n === 1 ? '1 coincidencia' : `${n} coincidencias`;
}

function quotaText({ trade_limit: l }: AlbumTradeSummary): string {
  if (l.unlimited) return 'Cambios sin límite';
  const left = l.remaining ?? 0;
  const per = `${l.count ?? 0} por ${PERIOD_TEXT[l.period ?? 'day']}`;
  if (left === 0) return `No te quedan cambios (${per})`;
  return `Te queda${left === 1 ? '' : 'n'} ${left} cambio${left === 1 ? '' : 's'} de ${per}`;
}

function TradeInfo({ info }: { info: AlbumTradeSummary }) {
  if (!info.trade_limit.enabled) {
    return <Text style={styles.rowQuota}>Cambios desactivados</Text>;
  }
  const exhausted = !info.trade_limit.unlimited && (info.trade_limit.remaining ?? 0) === 0;
  return (
    <>
      <Text style={[styles.rowMatches, info.matches === 0 && styles.rowMatchesNone]}>
        {matchesText(info.matches)}
      </Text>
      <Text style={[styles.rowQuota, exhausted && styles.rowQuotaOut]}>{quotaText(info)}</Text>
    </>
  );
}

export function AlbumPickerSheet({
  visible,
  onClose,
  albums,
  isLoading,
  summary,
  summaryLoading,
  title = 'Elegí un álbum',
  emptyTitle = 'No estás jugando ningún álbum.',
  emptyBody = 'Unite a un álbum con un código o QR para empezar a cambiar figuritas.',
  onSelect,
}: Props) {
  const infoById = new Map((summary ?? []).map((s) => [s.album_id, s]));

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title} maxHeight="85%">
      {isLoading && albums.length === 0 ? (
        <View style={styles.center}><ActivityIndicator color={Colors.red} /></View>
      ) : albums.length === 0 ? (
        <EmptyState title={emptyTitle} body={emptyBody} style={styles.empty} />
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
          {albums.map((a) => (
            <Pressable
              key={a.id}
              onPress={() => {
                // Cerramos primero: el Modal tiene que desmontarse antes de
                // navegar, si no queda el backdrop sobre la pantalla nueva.
                onClose();
                onSelect(a.id);
              }}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <MediaThumb
                mediaKey={a.cover_thumb_key}
                seed={a.name}
                width={42}
                aspect={4 / 5}
                borderRadius={8}
              />
              <View style={styles.rowText}>
                <Text style={styles.rowName} numberOfLines={1}>{a.name}</Text>
                {infoById.has(a.id) ? (
                  <TradeInfo info={infoById.get(a.id)!} />
                ) : summaryLoading ? (
                  <Text style={styles.rowQuota}>Buscando coincidencias…</Text>
                ) : a.total_stickers != null && a.total_stickers > 0 ? (
                  <Text style={styles.rowMeta}>{a.total_stickers} FIGURITAS</Text>
                ) : null}
              </View>
              <Feather name="chevron-right" size={18} color={Colors.muted} />
            </Pressable>
          ))}
        </ScrollView>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: '100%' },
  list: { gap: Spacing.sm, paddingBottom: Spacing.sm },
  center: { paddingVertical: Spacing.xl, alignItems: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.paper2,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  pressed: { opacity: 0.85 },
  rowText: { flex: 1, gap: 2 },
  rowName: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    fontWeight: '700',
    color: Colors.ink,
  },
  rowMatches: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    fontWeight: '700',
    color: Colors.red,
  },
  rowMatchesNone: { color: Colors.inkSoft, fontWeight: '400' },
  rowQuota: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.caption,
    color: Colors.inkSoft,
  },
  rowQuotaOut: { color: Colors.amberWarn },
  rowMeta: {
    fontFamily: FontFamily.mono,
    fontSize: 10,
    color: Colors.muted,
    letterSpacing: 1.5,
    fontWeight: '700',
  },
  // Dentro de un sheet el vacío no va al tope de la pantalla: menos aire
  // arriba que el default y simétrico. Explícito arriba/abajo porque en RN
  // paddingTop le gana a paddingVertical y el orden de las claves no importa.
  empty: { paddingTop: Spacing.xl, paddingBottom: Spacing.xl },
});
