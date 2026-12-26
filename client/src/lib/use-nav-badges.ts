// Numeritos de la navegación: Sobres (sin abrir + diarios reclamables) y
// Cambios (ofertas recibidas sin responder). Los usan la tab bar nativa y el
// header web. Mismas query keys que las pantallas: no suman consultas.

import { useMyPacksTabData } from '@/lib/queries/packs-tab';
import { useMyOffers } from '@/lib/queries/trades';

export function useNavBadges() {
  const { pending, playable } = useMyPacksTabData();
  const { received } = useMyOffers();
  return {
    packs:
      pending.reduce((acc, r) => acc + r.count, 0) +
      playable.filter((r) => r.daily.canClaim).length,
    trades: received.filter((o) => o.status === 'pending').length,
  };
}
