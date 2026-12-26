import { useState } from 'react';

import { AdminAlbumCard, AdminChip, AdminListScreen, ReportCountChip } from '@/components/admin-list';
import { AlbumModActions } from '@/components/album-mod-actions';
import { CardSearchField } from '@/components/card-search-field';
import { useAdminAlbums, type AdminAlbumRow } from '@/lib/queries/admin';
import { normalize } from '@/lib/text';
import { useFocusRefetchStale } from '@/lib/use-focus-refetch';

// Todos los álbumes con buscador (nombre u owner) + acciones de moderación.
export default function AdminModerateScreen() {
  const { albums, isLoading, isRefetching, error, refetch } = useAdminAlbums();
  const [query, setQuery] = useState('');

  useFocusRefetchStale(['admin', 'albums']);

  const q = normalize(query);
  const filtered = q
    ? albums.filter((a) => normalize(a.name).includes(q) || normalize(a.owner_name).includes(q))
    : albums;

  return (
    <AdminListScreen
      title="Moderar álbumes"
      intro="Todos los álbumes. Bloquear es reversible (lo saca del carrusel y frena nuevos jugadores); eliminar es definitivo."
      error={error}
      loading={isLoading && albums.length === 0}
      refreshing={isRefetching}
      onRefresh={refetch}
      items={filtered}
      empty={{ title: albums.length === 0 ? 'No hay álbumes.' : 'Nada coincide con la búsqueda.' }}
      renderItem={(a) => <ModerateRow key={a.id} row={a} onChanged={refetch} />}
    >
      <CardSearchField value={query} onChange={setQuery} placeholder="Buscar por álbum o creador…" />
    </AdminListScreen>
  );
}

function ModerateRow({ row, onChanged }: { row: AdminAlbumRow; onChanged: () => void }) {
  return (
    <AdminAlbumCard
      name={row.name}
      status={row.status}
      meta={`${row.total_stickers} figus · @${row.owner_name} · ${row.member_count} jugando`}
      chips={
        <>
          {row.is_public && <AdminChip tone="green" label="PÚBLICO" />}
          {!!row.blocked_at && <AdminChip tone="red" label="BLOQUEADO" />}
          {row.report_count > 0 && <ReportCountChip count={row.report_count} />}
        </>
      }
    >
      <AlbumModActions albumId={row.id} blocked={!!row.blocked_at} onChanged={onChanged} />
    </AdminAlbumCard>
  );
}
