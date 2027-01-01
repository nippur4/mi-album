import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Alert } from '@/lib/alert';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ImageUploadCard } from '@/components/image-upload-card';
import { RarityInfoLine } from '@/components/rarity-info-line';
import { RarityPills } from '@/components/rarity-pills';
import { proFeatureHint } from '@/lib/upsell-copy';
import { SpecialStickerToggle } from '@/components/special-sticker-toggle';
import { ScreenHeader } from '@/components/screen-header';
import { Stepper } from '@/components/stepper';
import { TextInput } from '@/components/text-input';
import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import { albumNumberStart, useAlbumDetail, type Sticker } from '@/lib/queries/albums';
import { cellAspectCrop } from '@/lib/page-config';
import { specialConfig } from '@/lib/queries/economy';
import { addSticker, cacheStickerAdded, setStickerQrOnly, type Rarity } from '@/lib/queries/stickers';
import { useIsPro } from '@/lib/queries/subscriptions';
import { uploadImage, type UploadedKeys } from '@/lib/queries/uploads';
import { qk } from '@/lib/query-client';
import { useDesktopCap } from '@/lib/use-is-desktop';
import { errorMessage } from '@/lib/errors';

export default function NewStickerScreen() {
  const desktopCap = useDesktopCap(560);
  const { albumId, number: numberParam } = useLocalSearchParams<{
    albumId: string;
    number?: string;
  }>();
  const router = useRouter();
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const { album, stickers } = useAlbumDetail(albumId);
  const { isPro } = useIsPro();

  // Set de números ya ocupados — el Stepper los saltará
  const usedNumbers = new Set(stickers.map((s) => s.number));
  // Primer número del álbum (1 salvo el especial que arranca en 0).
  const numberStart = album ? albumNumberStart(album) : 1;

  const [number, setNumber] = useState(() => {
    const fromParam = numberParam ? parseInt(numberParam, 10) : NaN;
    return Number.isFinite(fromParam) && fromParam >= 0 ? fromParam : 1;
  });
  const [name, setName] = useState('');
  const [rarity, setRarity] = useState<Rarity>('common');
  const [qrOnly, setQrOnly] = useState(false);
  const [keys, setKeys] = useState<UploadedKeys | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Cuando se cargan los stickers, si no llegó número por param,
  // ajustamos al próximo libre. Solo una vez (initialSetRef).
  const initialSetRef = useRef(false);
  useEffect(() => {
    if (initialSetRef.current) return;
    if (!album) return;
    if (numberParam) {
      initialSetRef.current = true;
      return;
    }
    const start = albumNumberStart(album);
    setNumber(nextFreeNumber(usedNumbers, start, start + album.total_stickers - 1));
    initialSetRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [album, stickers.length]);

  // Free no puede elegir rareza: forzamos a 'common'.
  useEffect(() => {
    if (!isPro && rarity !== 'common') setRarity('common');
  }, [isPro, rarity]);

  const canBeSpecial = isPro && specialConfig(album).enabled;
  const special = canBeSpecial && qrOnly;

  const max = album ? numberStart + album.total_stickers - 1 : 1;
  const numberTaken = usedNumbers.has(number);
  const canSubmit =
    !!albumId &&
    name.trim().length > 0 &&
    number >= numberStart &&
    number <= max &&
    !numberTaken &&
    !!keys &&
    !uploading &&
    !submitting;

  async function onPicked(asset: import('expo-image-picker').ImagePickerAsset) {
    if (!albumId) return;
    setUploading(true);
    try {
      const k = await uploadImage(albumId, 'sticker', asset);
      setKeys(k);
    } catch (err: any) {
      Alert.alert('Error', errorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit() {
    if (!albumId || !keys) return;
    Keyboard.dismiss();
    setSubmitting(true);
    const trimmed = name.trim();
    const { data, error } = await addSticker({
      album_id: albumId,
      number,
      name: trimmed,
      rarity,
      thumb_key: keys.thumb_key,
      large_key: keys.large_key,
    });
    if (error) {
      setSubmitting(false);
      Alert.alert('No se pudo cargar', errorMessage(error));
      return;
    }
    // La RPC devuelve el id de la fila nueva: con eso armamos la figurita y la
    // metemos en el cache de la grilla. Sin esto el owner volvía al álbum y la
    // figurita no aparecía hasta vencer el staleTime del detalle + re-enfocar.
    const newId = typeof data === 'string' ? data : null;
    // La marca de especial va en un segundo paso. Si falla, la figurita ya está
    // cargada (como común): se avisa en vez de dejar que la vuelva a cargar.
    let markedSpecial = false;
    if (special && newId) {
      const { error: markErr } = await setStickerQrOnly(newId, true);
      markedSpecial = !markErr;
      if (markErr) {
        Alert.alert(
          'La figurita quedó como común',
          `Se cargó, pero no se pudo marcar como especial: ${errorMessage(markErr)} Tocala en la grilla para volver a intentarlo.`,
        );
      }
    }
    setSubmitting(false);
    if (newId) {
      const row: Sticker = {
        id: newId,
        album_id: albumId,
        number,
        name: trimmed,
        rarity,
        thumb_key: keys.thumb_key,
        large_key: keys.large_key,
        traits: {},
        qr_only: markedSpecial,
        created_at: new Date().toISOString(),
      };
      cacheStickerAdded(qc, row);
    } else {
      // Sin id no podemos parchear: que el detalle se re-baje entero.
      qc.invalidateQueries({ queryKey: qk.albums.detail(albumId) });
    }
    router.back();
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={desktopCap}>
        <ScreenHeader title="Nueva figurita" back />
      </View>
      <ScrollView contentContainerStyle={[styles.scroll, desktopCap]} keyboardShouldPersistTaps="handled">
        <View style={styles.imageRow}>
          <View style={{ width: 180 }}>
            <ImageUploadCard
              thumbKey={keys?.thumb_key ?? null}
              largeKey={keys?.large_key ?? null}
              label="Foto"
              // El crop del picker sigue la proporción de figurita del álbum.
              aspect={cellAspectCrop(album?.page_cell_aspect)}
              onPicked={onPicked}
              busy={uploading}
            />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>NÚMERO</Text>
          <Stepper
            value={number}
            onChange={setNumber}
            min={numberStart}
            max={max}
            step={1}
            excluded={usedNumbers}
          />
          {numberTaken && (
            <Text style={styles.warn}>Ese número ya está cargado en este álbum.</Text>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>NOMBRE</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Glorp el Voraz"
            autoCapitalize="words"
            maxLength={60}
          />
        </View>

        {isPro ? (
          <View style={styles.field}>
            <Text style={styles.label}>RAREZA</Text>
            <RarityPills value={rarity} onChange={setRarity} />
            <RarityInfoLine rarity={rarity} album={album} stickers={stickers} special={special} />
          </View>
        ) : (
          <View style={styles.field}>
            <Text style={styles.label}>RAREZA</Text>
            <Text style={styles.proHint}>
              {proFeatureHint(
                'En el plan Free todas las figuritas son comunes. Las rarezas (rara, épica, legendaria) y la configuración de probabilidades son Pro.',
              )}
            </Text>
            <RarityInfoLine rarity="common" album={album} stickers={stickers} special={special} />
          </View>
        )}

        {canBeSpecial && <SpecialStickerToggle value={qrOnly} onChange={setQrOnly} />}
      </ScrollView>

      <View
        style={[
          styles.footer,
          // Arriba de la barra del sistema (3 botones Android / pill de gestos).
          { paddingBottom: Math.max(insets.bottom + Spacing.sm, Spacing.xl) },
        ]}
      >
        <Button
          label={submitting ? 'Guardando...' : 'Cargar figurita'}
          onPress={onSubmit}
          disabled={!canSubmit}
          loading={submitting}
        />
        {!keys && <Text style={styles.fineprint}>Primero subí una imagen.</Text>}
      </View>
    </SafeAreaView>
  );
}

function nextFreeNumber(used: Set<number>, from: number, to: number): number {
  for (let i = from; i <= to; i++) {
    if (!used.has(i)) return i;
  }
  return to;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.paper },
  scroll: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.md,
    paddingBottom: 200,
    gap: Spacing.xl,
  },
  imageRow: {
    alignItems: 'center',
  },
  field: { gap: Spacing.sm },
  label: {
    fontFamily: FontFamily.mono,
    fontSize: FontSize.monoLabelSmall,
    color: Colors.muted,
    letterSpacing: 1.5,
  },
  warn: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.caption,
    color: Colors.amberWarn,
  },
  proHint: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    color: Colors.inkSoft,
    backgroundColor: Colors.paper2,
    borderRadius: 12,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  footer: {
    paddingHorizontal: Spacing.screenX,
    paddingBottom: Spacing.xl,
    gap: Spacing.sm,
  },
  fineprint: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.caption,
    color: Colors.muted,
    textAlign: 'center',
  },
});
