// Card del dueño para las figuritas y sobres especiales (Pro). Dos estados:
//   - Borrador: activar, elegir cuántas trae el sobre especial, desactivar.
//   - Publicado: mostrar el QR especial y pasar todo a sobres comunes, que es lo
//     único que el server permite después de publicar (migración 0093).
// Marcar cada figurita se hace desde su editor.

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { errorMessage } from '@/lib/errors';
import type { Album, Sticker } from '@/lib/queries/albums';
import {
  releaseAlbumSpecials,
  setAlbumSpecial,
  SPECIAL_PACK_SIZE_OPTIONS,
  specialConfig,
} from '@/lib/queries/economy';
import { proFeatureHint } from '@/lib/upsell-copy';

interface Props {
  album: Album;
  stickers: Sticker[];
  isPro: boolean;
  onShowQr: () => void;
  onChanged: () => Promise<unknown> | void;
}

export function SpecialStickersCard({ album, stickers, isPro, onShowQr, onChanged }: Props) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { enabled, packSize } = specialConfig(album);
  const marked = stickers.filter((s) => s.qr_only).length;
  const isDraft = album.status === 'draft';

  // Publicado sin especiales no hay nada para hacer: ya no se pueden sumar.
  if (!isDraft && !(album.status === 'published' && enabled)) return null;

  async function run(action: () => PromiseLike<{ error: unknown }>) {
    setError(null);
    setBusy(true);
    try {
      const { error: rpcErr } = await action();
      if (rpcErr) {
        setError(errorMessage(rpcErr));
        return;
      }
      setConfirming(false);
      await onChanged();
      // Copias sueltas de lo que acaba de cambiar: la figurita abierta en
      // grande, los álbumes del modal de QR y la vista de jugador del dueño.
      qc.invalidateQueries({ queryKey: ['stickers', 'one'] });
      qc.invalidateQueries({ queryKey: ['albums', 'owned'] });
      qc.invalidateQueries({ queryKey: ['player-album', 'sidedata', album.id] });
      qc.invalidateQueries({ queryKey: ['packs-tab'] });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function onToggle(on: boolean) {
    // Desactivar desmarca todas: si hay marcadas, se confirma antes.
    if (!on && marked > 0) {
      setConfirming(true);
      return;
    }
    run(() => setAlbumSpecial(album.id, on, packSize));
  }

  const plural = marked === 1 ? 'figurita especial' : 'figuritas especiales';

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.label}>FIGURITAS Y SOBRES ESPECIALES</Text>
        {isDraft && !isPro ? (
          <Text style={styles.proBadge}>PRO</Text>
        ) : isDraft ? (
          <Switch
            value={enabled}
            onValueChange={onToggle}
            disabled={busy || confirming}
            accessibilityLabel="Usar figuritas y sobres especiales"
            trackColor={{ true: Colors.green, false: Colors.paper3 }}
            thumbColor={enabled ? Colors.paper : Colors.paper2}
          />
        ) : null}
      </View>

      {isDraft ? (
        <>
          <Text style={styles.hint}>
            {isPro
              ? 'Elegí figuritas que solo salgan en sobres especiales. Esos sobres se consiguen escaneando un QR propio, distinto del común.'
              : proFeatureHint(
                  'Elegí figuritas que solo salgan en sobres especiales, que se consiguen con un QR propio.',
                )}
          </Text>
          {enabled && isPro && !confirming && (
            <>
              <Text style={styles.fieldLabel}>FIGURITAS POR SOBRE ESPECIAL</Text>
              <View style={styles.chips}>
                {SPECIAL_PACK_SIZE_OPTIONS.map((n) => (
                  <Pressable
                    key={n}
                    onPress={() => n !== packSize && run(() => setAlbumSpecial(album.id, true, n))}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityState={{ selected: n === packSize }}
                    style={[styles.chip, n === packSize && styles.chipSelected]}
                  >
                    <Text style={[styles.chipText, n === packSize && styles.chipTextSelected]}>
                      {n}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.strong}>
                {marked === 0
                  ? 'Todavía no marcaste ninguna. Tocá una figurita y activá "Solo en sobres especiales".'
                  : `${marked} ${plural}. Para cambiarlas, tocá cada figurita.`}
              </Text>
              {marked > 0 && marked === stickers.length && (
                <Text style={styles.warn}>
                  Para publicar tiene que quedar al menos una figurita común.
                </Text>
              )}
              <Text style={styles.fineprint}>
                Al publicar queda fijo: después solo vas a poder pasarlas todas a sobres comunes.
              </Text>
            </>
          )}
          {/* Se venció el Pro con el borrador a medias: sin esto no podría
              publicar ni desactivarlas. */}
          {enabled && !isPro && !confirming && (
            <Button
              label="Desactivar especiales"
              variant="outline"
              onPress={() => onToggle(false)}
              loading={busy}
            />
          )}
          {confirming && (
            <Confirm
              text={`Vas a desmarcar ${marked} ${plural}. Van a salir en los sobres comunes.`}
              action="Sí, desactivar"
              busy={busy}
              onCancel={() => setConfirming(false)}
              onConfirm={() => run(() => setAlbumSpecial(album.id, false, packSize))}
            />
          )}
        </>
      ) : (
        <>
          <Text style={styles.hint}>
            {marked} {plural}. Solo {marked === 1 ? 'sale' : 'salen'} en sobres especiales, que tus
            jugadores consiguen escaneando este QR.
          </Text>
          {confirming ? (
            <Confirm
              text="Van a poder salir en cualquier sobre y el QR especial deja de funcionar. Las figuritas y sus rarezas no cambian. No se puede deshacer."
              action="Sí, pasar todas"
              busy={busy}
              onCancel={() => setConfirming(false)}
              onConfirm={() => run(() => releaseAlbumSpecials(album.id))}
            />
          ) : (
            <>
              <Button label="Mostrar QR especial" variant="gold" onPress={onShowQr} />
              <Button
                label="Pasar todas a sobres comunes"
                variant="outline"
                onPress={() => {
                  setError(null);
                  setConfirming(true);
                }}
              />
            </>
          )}
        </>
      )}

      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

// Confirmación en la misma card (y no Alert) para que se lea igual en la web.
function Confirm({
  text,
  action,
  busy,
  onCancel,
  onConfirm,
}: {
  text: string;
  action: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <View style={styles.confirm}>
      <Text style={styles.strong}>{text}</Text>
      <Button label={action} onPress={onConfirm} loading={busy} />
      <Button label="Cancelar" variant="outline" onPress={onCancel} disabled={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.paper2,
    borderRadius: Radius.cardLg,
    borderWidth: 1,
    borderColor: Colors.gold,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  label: {
    flex: 1,
    fontFamily: FontFamily.mono,
    fontSize: FontSize.monoLabelSmall,
    color: Colors.muted,
    letterSpacing: 1.5,
    fontWeight: '700',
  },
  proBadge: {
    fontFamily: FontFamily.mono,
    fontSize: 9,
    color: Colors.ink,
    backgroundColor: Colors.gold,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    letterSpacing: 1.5,
    fontWeight: '800',
  },
  hint: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    color: Colors.inkSoft,
  },
  strong: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    color: Colors.ink,
    fontWeight: '700',
  },
  warn: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.caption,
    color: Colors.amberWarn,
  },
  fineprint: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.caption,
    color: Colors.inkSoft,
  },
  error: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    color: Colors.red,
  },
  fieldLabel: {
    fontFamily: FontFamily.mono,
    fontSize: FontSize.monoLabelSmall,
    color: Colors.muted,
    letterSpacing: 1.2,
  },
  chips: { flexDirection: 'row', gap: Spacing.sm },
  chip: {
    minWidth: 60,
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.paper2,
  },
  chipSelected: { backgroundColor: Colors.ink, borderColor: Colors.ink },
  chipText: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    fontWeight: '700',
    color: Colors.ink,
  },
  chipTextSelected: { color: Colors.paper },
  confirm: { gap: Spacing.md },
});
