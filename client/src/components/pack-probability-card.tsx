// Card en la vista owner que muestra la probabilidad de cada rareza por sobre.
// Sirve para que el owner vea qué tan bien queda su distribución de figuritas
// dado el algoritmo del backend (peso por figurita, ver lib/pack-probability).
//
// Tap → abre un modal con el detalle figurita-por-figurita: prob por sobre y
// sobres esperados para conseguir una copia.

import Feather from '@expo/vector-icons/Feather';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { Button } from '@/components/button';
import { Colors, FontFamily, FontSize, Radius, RarityFrame, Spacing } from '@/constants/theme';
import type { Sticker } from '@/lib/queries/albums';
import {
  computePackProbability,
  type PackProbability,
  type Rarity,
} from '@/lib/pack-probability';
import { RARITY_LABEL, RARITY_ORDER } from '@/lib/rarity';
import { padStickerNumber } from '@/lib/text';

interface Props {
  stickers: Sticker[];
  packSize: number;
  // Sobre especial: `stickers` trae solo las especiales.
  special?: boolean;
}

export function PackProbabilityCard({ stickers, packSize, special }: Props) {
  const [detailOpen, setDetailOpen] = useState(false);
  const prob = useMemo(() => computePackProbability(stickers, packSize), [stickers, packSize]);

  // Sin figuritas cargadas no hay nada que calcular.
  if (stickers.length === 0) return null;

  return (
    <>
      <Pressable
        onPress={() => setDetailOpen(true)}
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      >
        <View style={styles.head}>
          <Text style={styles.label}>{special ? 'QUÉ ESPERAR EN CADA SOBRE ESPECIAL' : 'QUÉ ESPERAR EN CADA SOBRE'}</Text>
          <Feather name="chevron-right" size={18} color={Colors.muted} />
        </View>
        <View style={styles.rows}>
          {RARITY_ORDER.map((r) => {
            const row = prob.byRarity[r];
            const zero = row.count === 0;
            return (
              <View key={r} style={styles.row}>
                <View style={[styles.pill, { backgroundColor: RarityFrame[r] }]}>
                  <Text style={styles.pillText}>{RARITY_LABEL[r].toUpperCase()}</Text>
                </View>
                <Text style={[styles.rowValue, zero && styles.rowValueDisabled]}>
                  {zero
                    ? '—'
                    : `${row.expectedPerPack.toFixed(row.expectedPerPack < 1 ? 2 : 1)}`}
                </Text>
                <Text style={styles.rowUnit}>por sobre</Text>
              </View>
            );
          })}
        </View>
        <Text style={styles.footer}>Tocá para ver el detalle por figurita</Text>
      </Pressable>

      <DetailModal
        visible={detailOpen}
        onClose={() => setDetailOpen(false)}
        stickers={stickers}
        packSize={packSize}
        special={special}
        prob={prob}
      />
    </>
  );
}

// Modal con la tabla completa por figurita. Ordenado por rareza (legendarias
// primero) y dentro de cada rareza por número.
function DetailModal({
  visible,
  onClose,
  stickers,
  packSize,
  special,
  prob,
}: {
  visible: boolean;
  onClose: () => void;
  stickers: Sticker[];
  packSize: number;
  special?: boolean;
  prob: PackProbability;
}) {
  const rows = useMemo(() => {
    const rarityRank: Record<Rarity, number> = { legendary: 0, epic: 1, rare: 2, common: 3 };
    return [...stickers].sort((a, b) => {
      const dr = rarityRank[a.rarity as Rarity] - rarityRank[b.rarity as Rarity];
      if (dr !== 0) return dr;
      return a.number - b.number;
    });
  }, [stickers]);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Probabilidad por figurita"
      maxHeight="92%"
      footer={<Button label="Cerrar" onPress={onClose} />}
    >
          <Text style={styles.subtitle}>
            En cada sobre {special ? 'especial ' : ''}de {packSize}, esta es la chance de que aparezca cada figurita, y cuántos sobres necesitás en promedio para verla.
          </Text>

          <View style={styles.header}>
            <Text style={[styles.headerCell, { flex: 2 }]}>FIGURITA</Text>
            <Text style={[styles.headerCell, { flex: 1, textAlign: 'right' }]}>POR SOBRE</Text>
            <Text style={[styles.headerCell, { flex: 1, textAlign: 'right' }]}>≈ SOBRES</Text>
          </View>

          <FlatList
            data={rows}
            keyExtractor={(s) => s.id}
            initialNumToRender={20}
            renderItem={({ item }) => {
              const rarity = item.rarity as Rarity;
              const inPack = prob.byRarity[rarity].probSpecific;
              const expected = 1 / inPack;
              return (
                <View style={styles.detailRow}>
                  <View style={[{ flex: 2 }, styles.stickerCell]}>
                    <View style={[styles.rarityDot, { backgroundColor: RarityFrame[rarity] }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.stickerName} numberOfLines={1}>
                        #{padStickerNumber(item.number)} {item.name}
                      </Text>
                      <Text style={styles.stickerRarity}>{RARITY_LABEL[rarity]}</Text>
                    </View>
                  </View>
                  <Text style={[styles.numCell, { flex: 1 }]}>
                    {(inPack * 100).toFixed(inPack < 0.01 ? 2 : 1)}%
                  </Text>
                  <Text style={[styles.numCell, { flex: 1 }]}>
                    {Number.isFinite(expected) ? expected.toFixed(expected < 10 ? 1 : 0) : '—'}
                  </Text>
                </View>
              );
            }}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            contentContainerStyle={{ paddingBottom: Spacing.md }}
            style={{ flexShrink: 1 }}
          />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.paper2,
    borderRadius: Radius.cardLg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  cardPressed: { opacity: 0.85 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontFamily: FontFamily.mono,
    fontSize: FontSize.monoLabelSmall,
    color: Colors.muted,
    letterSpacing: 1.5,
    fontWeight: '700',
  },
  rows: { gap: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  pill: {
    minWidth: 92,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    alignItems: 'center',
  },
  pillText: {
    fontFamily: FontFamily.mono,
    fontSize: 9,
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  rowValue: {
    fontFamily: FontFamily.display,
    fontSize: 22,
    color: Colors.ink,
    minWidth: 44,
  },
  rowValueDisabled: {
    color: Colors.muted,
  },
  rowUnit: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    color: Colors.inkSoft,
  },
  footer: {
    fontFamily: FontFamily.mono,
    fontSize: FontSize.monoLabelSmall,
    color: Colors.muted,
    letterSpacing: 1,
    fontWeight: '700',
    marginTop: 4,
  },

  // Modal
  subtitle: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    color: Colors.inkSoft,
    marginBottom: Spacing.sm,
  },
  header: {
    flexDirection: 'row',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerCell: {
    fontFamily: FontFamily.mono,
    fontSize: FontSize.monoLabelSmall,
    color: Colors.muted,
    letterSpacing: 1.2,
    fontWeight: '700',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  stickerCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  rarityDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  stickerName: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    color: Colors.ink,
    fontWeight: '700',
  },
  stickerRarity: {
    fontFamily: FontFamily.mono,
    fontSize: 9,
    color: Colors.muted,
    letterSpacing: 1,
  },
  numCell: {
    fontFamily: FontFamily.mono,
    fontSize: FontSize.bodySmall,
    color: Colors.ink,
    textAlign: 'right',
    fontWeight: '700',
  },
  separator: {
    height: 1,
    backgroundColor: Colors.border,
  },
});
