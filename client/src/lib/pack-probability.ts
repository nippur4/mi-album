// Cálculo de probabilidades del sorteo de sobres.
//
// IMPORTANTE: estos pesos DEBEN coincidir con supabase/functions/open_pack/index.ts.
// Si cambia uno, cambiar el otro y redeploy de la Edge Function. La aritmética
// es intencional: mostrar en la UI los mismos números que el backend calcula.

import type { Rarity } from '@/lib/queries/stickers';

// Re-exportado por comodidad de los callers de este módulo. El tipo sale del
// enum generado de la DB (antes acá había una unión escrita a mano que podía
// desincronizarse si el enum sumaba una rareza).
export type { Rarity };

export const STICKER_WEIGHTS: Record<Rarity, number> = {
  common: 40,
  rare: 25,
  epic: 18,
  legendary: 12,
};

const RARITIES: Rarity[] = ['common', 'rare', 'epic', 'legendary'];

export interface RarityBreakdown {
  rarity: Rarity;
  count: number;              // cuántas figus hay de esta rareza
  expectedPerPack: number;    // cuántas de esta rareza trae un sobre en promedio
  probAny: number;            // 0..1: que el sobre traiga al menos una de esta rareza
  probSpecific: number;       // 0..1: que el sobre traiga UNA figurita puntual de esta rareza
}

export interface PackProbability {
  packSize: number;
  byRarity: Record<Rarity, RarityBreakdown>;
}

// Probabilidad exacta de un sobre. open_pack no repite figuritas dentro del
// sobre, así que cada extracción depende de las anteriores: recorremos el sobre
// extracción por extracción guardando la probabilidad de cada combinación
// "cuántas salieron de cada rareza". Con 10 extracciones y 4 rarezas son a lo
// sumo 286 combinaciones por paso.
export function computePackProbability(
  stickers: { rarity: Rarity }[],
  packSize: number,
): PackProbability {
  const counts = RARITIES.map((r) => stickers.filter((s) => s.rarity === r).length);
  const weights = RARITIES.map((r) => STICKER_WEIGHTS[r]);
  const draws = Math.min(packSize, stickers.length);

  let states = new Map<string, { drawn: number[]; p: number }>();
  states.set('0,0,0,0', { drawn: [0, 0, 0, 0], p: 1 });
  for (let d = 0; d < draws; d++) {
    const next: typeof states = new Map();
    for (const { drawn, p } of states.values()) {
      const left = counts.map((c, i) => (c - drawn[i]) * weights[i]);
      const total = left.reduce((a, b) => a + b, 0);
      left.forEach((w, i) => {
        if (w <= 0) return;
        const after = drawn.map((n, j) => (j === i ? n + 1 : n));
        const key = after.join(',');
        const prob = (p * w) / total;
        const seen = next.get(key);
        if (seen) seen.p += prob;
        else next.set(key, { drawn: after, p: prob });
      });
    }
    states = next;
  }

  const breakdown = (i: number): RarityBreakdown => {
    let expectedPerPack = 0;
    let probAny = 0;
    for (const { drawn, p } of states.values()) {
      expectedPerPack += drawn[i] * p;
      if (drawn[i] > 0) probAny += p;
    }
    return {
      rarity: RARITIES[i],
      count: counts[i],
      expectedPerPack,
      probAny: Math.min(1, probAny),
      probSpecific: counts[i] > 0 ? Math.min(1, expectedPerPack / counts[i]) : 0,
    };
  };

  return {
    packSize,
    byRarity: {
      common: breakdown(0),
      rare: breakdown(1),
      epic: breakdown(2),
      legendary: breakdown(3),
    },
  };
}

// "1 de cada ~33 sobres"; si sale casi siempre, el porcentaje dice más.
export function formatPackFrequency(prob: number, special = false): string {
  const packsLabel = special ? 'sobres especiales' : 'sobres';
  if (prob <= 0) return `no sale en los ${packsLabel}`;
  if (prob > 0.995) return `en todos los ${packsLabel}`;
  if (prob > 2 / 3) return `en el ${Math.round(prob * 100)}% de los ${packsLabel}`;
  const packs = 1 / prob;
  const n = packs < 10 ? packs.toFixed(1).replace('.0', '').replace('.', ',') : String(Math.round(packs));
  return `1 de cada ~${n} ${packsLabel}`;
}
