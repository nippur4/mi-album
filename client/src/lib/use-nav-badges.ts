// Pendientes del jugador: sobres sin abrir, diarios reclamables y ofertas
// recibidas sin responder. Alimenta los numeritos de la navegación (tab bar y
// header web) y "Para hacer hoy" del Inicio. Mismas query keys que las
// pantallas: no suma consultas.

import { useMyPacksTabData } from '@/lib/queries/packs-tab';
import { useMyOffers } from '@/lib/queries/trades';

export function useNavBadges() {
  const { pending, playable } = useMyPacksTabData();
  const { received } = useMyOffers();
  const unopened = pending.reduce((acc, r) => acc + r.count, 0);
  const dailies = playable.filter((r) => r.daily.canClaim).length;
  return {
    packs: unopened + dailies,
    trades: received.filter((o) => o.status === 'pending').length,
    unopened,
    dailies,
    // Álbumes que tienen sobres sin abrir.
    packAlbumIds: pending.filter((r) => r.count > 0).map((r) => r.album_id),
  };
}
