import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { AdminAlbumCard, AdminChip, AdminListScreen } from '@/components/admin-list';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { Alert } from '@/lib/alert';
import { errorMessage } from '@/lib/errors';
import {
  rejectAlbumPublicRequest,
  setAlbumPublic,
  setAlbumPublicRank,
  useAdminAlbums,
  type AdminAlbumRow,
} from '@/lib/queries/admin';
import { useFocusRefetchStale } from '@/lib/use-focus-refetch';

// Gestión de álbumes públicos: los que ya están en el carrusel + las solicitudes
// pendientes (con su motivo). Se aprueban o descartan con botones; el switch saca
// del carrusel a los que ya son públicos. El RPC ordena las pendientes primero.
export default function AdminPublicScreen() {
  const { albums, isLoading, isRefetching, error, refetch } = useAdminAlbums();

  useFocusRefetchStale(['admin', 'albums']);

  const relevant = albums.filter(
    (a) => a.is_public || (!!a.public_requested_at && !a.is_public),
  );

  return (
    <AdminListScreen
      title="Álbumes públicos"
      intro="Álbumes en el carrusel del inicio + solicitudes pendientes (arriba, con su motivo). Solo álbumes publicados pueden ser públicos."
      error={error}
      loading={isLoading && albums.length === 0}
      refreshing={isRefetching}
      onRefresh={refetch}
      items={relevant}
      empty={{
        title: 'No hay públicos ni solicitudes.',
        body: 'Cuando un owner pida ser público, lo vas a ver acá.',
      }}
      renderItem={(a) => <PublicAlbumRow key={a.id} row={a} onChanged={refetch} />}
    />
  );
}

function PublicAlbumRow({ row, onChanged }: { row: AdminAlbumRow; onChanged: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [optimistic, setOptimistic] = useState<boolean>(row.is_public);
  const [rank, setRank] = useState<number>(row.public_rank);
  const [rankBusy, setRankBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);

  const canToggle = row.status === 'published';
  const isPending = !!row.public_requested_at && !optimistic;

  async function onToggle(next: boolean) {
    setOptimistic(next);
    setBusy(true);
    const { error } = await setAlbumPublic(row.id, next);
    setBusy(false);
    if (error) {
      setOptimistic(row.is_public);
      Alert.alert('No se pudo cambiar', errorMessage(error));
      return;
    }
    onChanged();
  }

  async function onReject() {
    setRejecting(true);
    const { error } = await rejectAlbumPublicRequest(row.id);
    setRejecting(false);
    if (error) {
      Alert.alert('No se pudo descartar', errorMessage(error));
      return;
    }
    onChanged();
  }

  async function changeRank(delta: number) {
    const next = Math.max(0, rank + delta);
    if (next === rank) return;
    const prev = rank;
    setRank(next);
    setRankBusy(true);
    const { error } = await setAlbumPublicRank(row.id, next);
    setRankBusy(false);
    if (error) {
      setRank(prev);
      Alert.alert('No se pudo cambiar el orden', errorMessage(error));
      return;
    }
    onChanged();
  }

  return (
    <AdminAlbumCard
      name={row.name}
      status={row.status}
      meta={`${row.total_stickers} figus · @${row.owner_name} · ${row.member_count} jugando`}
      chips={isPending && <AdminChip tone="gold" label="PENDIENTE" />}
      right={isPending ? undefined : (
        <Switch
          value={optimistic}
          onValueChange={onToggle}
          disabled={busy || !canToggle}
          trackColor={{ true: Colors.green, false: Colors.paper3 }}
          thumbColor={optimistic ? Colors.paper : Colors.paper2}
        />
      )}
    >
      {isPending && (
        <View style={styles.pendingBox}>
          <Text style={styles.pendingLabel}>MOTIVO DE LA SOLICITUD</Text>
          <Text style={styles.pendingNote}>
            {row.public_request_note?.trim() || '(sin motivo)'}
          </Text>
          <View style={styles.pendingActions}>
            <Pressable
              onPress={() => router.push(`/admin/album/${row.id}` as any)}
              hitSlop={8}
              style={({ pressed }) => [styles.rejectBtn, pressed && { opacity: 0.6 }]}
            >
              <Text style={styles.rejectBtnText}>Ver álbum</Text>
            </Pressable>
            <Pressable
              onPress={onReject}
              disabled={rejecting || busy}
              hitSlop={8}
              style={({ pressed }) => [styles.rejectBtn, pressed && { opacity: 0.6 }]}
            >
              <Text style={styles.rejectBtnText}>{rejecting ? '...' : 'Descartar'}</Text>
            </Pressable>
            <Pressable
              onPress={() => onToggle(true)}
              disabled={busy || rejecting || !canToggle}
              hitSlop={8}
              style={({ pressed }) => [
                styles.rejectBtn,
                styles.approveBtn,
                (!canToggle || pressed) && { opacity: 0.6 },
              ]}
            >
              <Text style={[styles.rejectBtnText, styles.approveBtnText]}>Aprobar</Text>
            </Pressable>
          </View>
          {!canToggle && (
            <Text style={styles.pendingHint}>
              No está publicado: no se puede aprobar hasta que lo esté.
            </Text>
          )}
        </View>
      )}

      {optimistic && (
        <View style={styles.rankRow}>
          <Text style={styles.rankLabel}>ORDEN EN EL CARRUSEL</Text>
          <View style={styles.rankControl}>
            <Pressable
              onPress={() => changeRank(-1)}
              disabled={rankBusy || rank === 0}
              hitSlop={8}
              style={({ pressed }) => [
                styles.rankBtn,
                (rankBusy || rank === 0) && styles.rankBtnDisabled,
                pressed && { opacity: 0.6 },
              ]}
            >
              <Feather name="minus" size={16} color={Colors.ink} />
            </Pressable>
            <Text style={styles.rankValue}>{rank}</Text>
            <Pressable
              onPress={() => changeRank(1)}
              disabled={rankBusy}
              hitSlop={8}
              style={({ pressed }) => [styles.rankBtn, pressed && { opacity: 0.6 }]}
            >
              <Feather name="plus" size={16} color={Colors.ink} />
            </Pressable>
          </View>
        </View>
      )}
    </AdminAlbumCard>
  );
}

const styles = StyleSheet.create({
  pendingBox: {
    backgroundColor: Colors.amberWarnBg,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Colors.gold,
    padding: Spacing.md,
    gap: 6,
  },
  pendingLabel: { fontFamily: FontFamily.mono, fontSize: FontSize.monoLabelSmall, color: Colors.goldDark, letterSpacing: 1.2, fontWeight: '700' },
  pendingNote: { fontFamily: FontFamily.body, fontSize: FontSize.bodySmall, color: Colors.ink },
  pendingActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm, marginTop: 4 },
  pendingHint: { fontFamily: FontFamily.body, fontSize: FontSize.caption, color: Colors.inkSoft },
  rejectBtn: { paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radius.pill, borderWidth: 1, borderColor: Colors.borderStrong, backgroundColor: Colors.paper },
  rejectBtnText: { fontFamily: FontFamily.body, fontSize: FontSize.bodySmall, fontWeight: '700', color: Colors.ink },
  approveBtn: { backgroundColor: Colors.ink, borderColor: Colors.ink },
  approveBtnText: { color: Colors.paper },
  rankRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: Spacing.sm },
  rankLabel: { fontFamily: FontFamily.mono, fontSize: FontSize.monoLabelSmall, color: Colors.muted, letterSpacing: 1.2 },
  rankControl: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  rankBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: Colors.paper, borderWidth: 1, borderColor: Colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  rankBtnDisabled: { opacity: 0.35 },
  rankValue: { fontFamily: FontFamily.mono, fontSize: FontSize.body, fontWeight: '700', color: Colors.ink, minWidth: 24, textAlign: 'center' },
});
