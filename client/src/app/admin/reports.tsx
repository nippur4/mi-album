import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AdminAlbumCard, AdminChip, AdminListScreen, ReportCountChip } from '@/components/admin-list';
import { AlbumModActions } from '@/components/album-mod-actions';
import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import { Alert } from '@/lib/alert';
import { errorMessage } from '@/lib/errors';
import { resolveAlbumReports, useAdminReports, type AdminReportRow } from '@/lib/queries/admin';
import { useFocusRefetchStale } from '@/lib/use-focus-refetch';

// Álbumes reportados por usuarios: motivo + detalle de cada reporte + acciones
// (ver / bloquear / eliminar / descartar los reportes).
export default function AdminReportsScreen() {
  const { reports, isLoading, isRefetching, error, refetch } = useAdminReports();

  useFocusRefetchStale(['admin', 'reports']);

  return (
    <AdminListScreen
      title="Reportes"
      intro="Álbumes reportados por los usuarios. Revisá el motivo, moderá si corresponde, y descartá los reportes cuando ya los resolviste."
      error={error}
      loading={isLoading && reports.length === 0}
      refreshing={isRefetching}
      onRefresh={refetch}
      items={reports}
      empty={{
        title: 'No hay reportes pendientes. 🎉',
        body: 'Cuando alguien reporte un álbum, aparece acá.',
      }}
      renderItem={(r) => <ReportCard key={r.album_id} row={r} onChanged={refetch} />}
    />
  );
}

function ReportCard({ row, onChanged }: { row: AdminReportRow; onChanged: () => void }) {
  const [resolving, setResolving] = useState(false);

  async function onResolve() {
    setResolving(true);
    const { error } = await resolveAlbumReports(row.album_id);
    setResolving(false);
    if (error) {
      Alert.alert('No se pudo', errorMessage(error));
      return;
    }
    onChanged();
  }

  return (
    <AdminAlbumCard
      name={row.album_name}
      status={row.status}
      meta={`@${row.owner_name}`}
      chips={
        <>
          {!!row.blocked_at && <AdminChip tone="red" label="BLOQUEADO" />}
          <ReportCountChip count={row.report_count} />
        </>
      }
    >
      <View style={styles.reports}>
        {row.reports.map((rep, i) => (
          <View key={i} style={styles.reportItem}>
            <Text style={styles.reportReason}>{rep.reason}</Text>
            {!!rep.details && <Text style={styles.reportDetails}>{rep.details}</Text>}
            <Text style={styles.reportMeta}>
              {rep.reporter ?? 'Anónimo'} · {formatDate(rep.created_at)}
            </Text>
          </View>
        ))}
      </View>

      <AlbumModActions albumId={row.album_id} blocked={!!row.blocked_at} onChanged={onChanged} />

      <Pressable
        onPress={onResolve}
        disabled={resolving}
        hitSlop={8}
        style={({ pressed }) => [styles.resolveBtn, pressed && { opacity: 0.6 }]}
      >
        <Text style={styles.resolveText}>
          {resolving ? '...' : 'Descartar reportes (ya resuelto)'}
        </Text>
      </Pressable>
    </AdminAlbumCard>
  );
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

const styles = StyleSheet.create({
  reports: {
    gap: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
  },
  reportItem: { gap: 2 },
  reportReason: { fontFamily: FontFamily.body, fontSize: FontSize.bodySmall, fontWeight: '700', color: Colors.ink },
  reportDetails: { fontFamily: FontFamily.body, fontSize: FontSize.bodySmall, color: Colors.inkSoft },
  reportMeta: { fontFamily: FontFamily.mono, fontSize: 9, color: Colors.muted, letterSpacing: 0.8 },
  resolveBtn: { alignSelf: 'flex-start', paddingVertical: Spacing.xs },
  resolveText: {
    fontFamily: FontFamily.mono, fontSize: FontSize.monoLabelSmall, color: Colors.muted,
    letterSpacing: 1, textTransform: 'uppercase', fontWeight: '700', textDecorationLine: 'underline',
  },
});
