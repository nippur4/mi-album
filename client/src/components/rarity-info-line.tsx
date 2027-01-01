import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import { computePackProbability, formatPackFrequency } from '@/lib/pack-probability';
import type { Album, Sticker } from '@/lib/queries/albums';
import { DEFAULT_PACK_CONFIG, specialConfig, type PackConfig } from '@/lib/queries/economy';
import type { Rarity } from '@/lib/queries/stickers';
import { RARITY_LABEL } from '@/lib/rarity';

interface Props {
  rarity: Rarity;
  album: Album | null;
  stickers: Sticker[];
  // La figurita que se está editando: ya está en `stickers` con su rareza
  // guardada, hay que contarla una sola vez y con la elegida ahora.
  editingId?: string;
  // Especial: compite solo contra las demás especiales, en su propio sobre.
  special?: boolean;
}

// Qué implica la rareza elegida: cada cuántos sobres sale ESTA figurita y cada
// cuántos sale alguna de su rareza. Sale del mismo sorteo que usa open_pack, con
// las figuritas cargadas, así que cambia a medida que se completa el álbum.
export function RarityInfoLine({ rarity, album, stickers, editingId, special = false }: Props) {
  const packConfig = album?.pack_config as Partial<PackConfig> | null | undefined;
  const packSize = special
    ? specialConfig(album).packSize
    : packConfig?.pack_size ?? DEFAULT_PACK_CONFIG.pack_size!;
  const total = album?.total_stickers ?? 0;

  const { row, loaded } = useMemo(() => {
    const others = stickers.filter((s) => s.id !== editingId);
    const pool = [...others.filter((s) => !!s.qr_only === special), { rarity }];
    return {
      row: computePackProbability(pool, packSize).byRarity[rarity],
      loaded: others.length + 1,
    };
  }, [stickers, editingId, rarity, packSize, special]);

  // Sin el álbum todavía, el número saldría de una sola figurita.
  if (!album) return null;

  return (
    <View style={styles.box}>
      <Text style={styles.text}>
        Esta figurita: <Text style={styles.strong}>{formatPackFrequency(row.probSpecific, special)}</Text>
      </Text>
      {row.count > 1 && (
        <Text style={styles.text}>
          Alguna {RARITY_LABEL[rarity].toLowerCase()}:{' '}
          <Text style={styles.strong}>{formatPackFrequency(row.probAny, special)}</Text>
        </Text>
      )}
      {loaded < total && (
        <Text style={styles.dim}>
          Contando esta, con {loaded} de {total} figuritas. Va a cambiar a medida que cargues más.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: Colors.paper2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.sm,
    gap: 2,
  },
  text: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    color: Colors.inkSoft,
    lineHeight: 18,
  },
  strong: {
    fontFamily: FontFamily.mono,
    fontWeight: '800',
    color: Colors.ink,
  },
  dim: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.caption,
    marginTop: 2,
    color: Colors.muted,
  },
});
