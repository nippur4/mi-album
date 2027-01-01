import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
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
import { SpecialStickerToggle } from '@/components/special-sticker-toggle';
import { ScreenHeader } from '@/components/screen-header';
import { TextInput } from '@/components/text-input';
import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import { useAlbumDetail, type Sticker } from '@/lib/queries/albums';
import { specialConfig } from '@/lib/queries/economy';
import {
  cacheStickerRemoved,
  cacheStickerUpdated,
  deleteSticker,
  setStickerQrOnly,
  updateSticker,
  type Rarity,
} from '@/lib/queries/stickers';
import { useIsPro } from '@/lib/queries/subscriptions';
import { uploadImage, type UploadedKeys } from '@/lib/queries/uploads';
import { useDesktopCap } from '@/lib/use-is-desktop';
import { errorMessage } from '@/lib/errors';

interface Props {
  sticker: Sticker;
}

// Vista de edición de figurita para el owner del álbum (solo en draft).
export function EditStickerView({ sticker }: Props) {
  const router = useRouter();
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const desktopCap = useDesktopCap(560);
  const { isPro } = useIsPro();
  const { album, stickers } = useAlbumDetail(sticker.album_id);

  const [name, setName] = useState('');
  const [rarity, setRarity] = useState<Rarity>('common');
  const [qrOnly, setQrOnly] = useState(false);
  const [pendingKeys, setPendingKeys] = useState<UploadedKeys | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // Confirm de borrado inline (dos toques). Antes era Alert.alert, que es
  // no-op en react-native-web → en web el botón no hacía nada.
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setName(sticker.name);
    setRarity(sticker.rarity);
    setQrOnly(!!sticker.qr_only);
  }, [sticker]);

  useEffect(() => {
    if (!isPro && rarity !== 'common') setRarity('common');
  }, [isPro, rarity]);

  const currentThumbKey = pendingKeys?.thumb_key ?? sticker.thumb_key;
  const canSave = name.trim().length > 0 && !uploading && !saving && !deleting;

  async function onPicked(asset: import('expo-image-picker').ImagePickerAsset) {
    setUploading(true);
    try {
      const keys = await uploadImage(sticker.album_id, 'sticker', asset);
      setPendingKeys(keys);
    } catch (err: any) {
      Alert.alert('Error', errorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  async function onSave() {
    Keyboard.dismiss();
    setSaving(true);
    const trimmed = name.trim();
    const { error } = await updateSticker({
      sticker_id: sticker.id,
      name: trimmed,
      rarity,
      thumb_key: pendingKeys?.thumb_key,
      large_key: pendingKeys?.large_key,
    });
    if (error) {
      setSaving(false);
      Alert.alert('No se pudo guardar', errorMessage(error));
      return;
    }
    const saved: Sticker = {
      ...sticker,
      name: trimmed,
      rarity,
      thumb_key: pendingKeys?.thumb_key ?? sticker.thumb_key,
      large_key: pendingKeys?.large_key ?? sticker.large_key,
    };
    // La marca de especial es otra RPC: si falla, el resto ya quedó guardado.
    if (qrOnly !== !!sticker.qr_only) {
      const { error: markErr } = await setStickerQrOnly(sticker.id, qrOnly);
      if (markErr) {
        setSaving(false);
        cacheStickerUpdated(qc, saved);
        Alert.alert(
          'Falta un paso',
          `Guardamos los demás cambios, pero no si es especial: ${errorMessage(markErr)}`,
        );
        return;
      }
      saved.qr_only = qrOnly;
    }
    setSaving(false);
    // Parche del cache con lo que acabamos de guardar: si no, al volver la
    // grilla seguía mostrando el nombre/rareza/imagen viejos hasta que el
    // detalle venciera su staleTime y la pantalla recuperara el foco.
    cacheStickerUpdated(qc, saved);
    router.back();
  }

  async function onDelete() {
    setDeleteError(null);
    setDeleting(true);
    const { error } = await deleteSticker(sticker.id);
    setDeleting(false);
    if (error) {
      setConfirmingDelete(false);
      setDeleteError(errorMessage(error));
      return;
    }
    cacheStickerRemoved(qc, sticker.album_id, sticker.id);
    router.back();
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={desktopCap}>
        <ScreenHeader title={`Figurita #${sticker.number}`} back />
      </View>
      <ScrollView contentContainerStyle={[styles.scroll, desktopCap]} keyboardShouldPersistTaps="handled">
        <View style={styles.imageRow}>
          <View style={{ width: 180 }}>
            <ImageUploadCard
              thumbKey={currentThumbKey}
              largeKey={pendingKeys?.large_key ?? sticker.large_key}
              label="Foto"
              aspect={[4, 5]}
              onPicked={onPicked}
              busy={uploading}
            />
          </View>
          {pendingKeys && (
            <Text style={styles.pendingHint}>
              Nueva foto subida. Tocá &quot;Guardar cambios&quot; para aplicarla.
            </Text>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>NOMBRE</Text>
          <TextInput value={name} onChangeText={setName} maxLength={60} />
        </View>

        {isPro ? (
          <View style={styles.field}>
            <Text style={styles.label}>RAREZA</Text>
            <RarityPills value={rarity} onChange={setRarity} />
            <RarityInfoLine rarity={rarity} album={album} stickers={stickers} editingId={sticker.id} special={qrOnly} />
          </View>
        ) : (
          <View style={styles.field}>
            <Text style={styles.label}>RAREZA</Text>
            <Text style={styles.proHint}>
              En el plan Free todas las figuritas son comunes.
            </Text>
            <RarityInfoLine rarity="common" album={album} stickers={stickers} editingId={sticker.id} special={qrOnly} />
          </View>
        )}

        {/* Sin Pro solo se puede desmarcar una que ya era especial. */}
        {specialConfig(album).enabled && (isPro || sticker.qr_only) && (
          <SpecialStickerToggle
            value={qrOnly}
            onChange={setQrOnly}
            disabled={saving || (!isPro && !qrOnly)}
          />
        )}
      </ScrollView>

      <View
        style={[
          styles.footer,
          // Arriba de la barra del sistema (3 botones Android / pill de gestos).
          { paddingBottom: Math.max(insets.bottom + Spacing.sm, Spacing.xl) },
        ]}
      >
        <Button
          label={saving ? 'Guardando...' : 'Guardar cambios'}
          onPress={onSave}
          disabled={!canSave}
          loading={saving}
        />
        {confirmingDelete ? (
          <View style={styles.confirmBox}>
            <Text style={styles.confirmText}>
              ¿Borrar la #{sticker.number}? Esta acción no se puede deshacer.
            </Text>
            <View style={styles.confirmRow}>
              <View style={{ flex: 1 }}>
                <Button
                  label="Cancelar"
                  variant="outline"
                  onPress={() => setConfirmingDelete(false)}
                  disabled={deleting}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label={deleting ? 'Eliminando...' : 'Sí, eliminar'}
                  onPress={onDelete}
                  loading={deleting}
                  disabled={deleting}
                />
              </View>
            </View>
          </View>
        ) : (
          <Button
            label="Eliminar figurita"
            variant="outline"
            onPress={() => {
              setDeleteError(null);
              setConfirmingDelete(true);
            }}
            disabled={uploading || saving}
          />
        )}
        {deleteError && <Text style={styles.deleteError}>{deleteError}</Text>}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.paper },
  scroll: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.md,
    paddingBottom: 220,
    gap: Spacing.xl,
  },
  imageRow: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  pendingHint: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.caption,
    color: Colors.green,
    textAlign: 'center',
  },
  field: { gap: Spacing.sm },
  label: {
    fontFamily: FontFamily.mono,
    fontSize: FontSize.monoLabelSmall,
    color: Colors.muted,
    letterSpacing: 1.5,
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
  confirmBox: {
    gap: Spacing.sm,
    backgroundColor: Colors.paper2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.red,
    padding: Spacing.md,
  },
  confirmText: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    color: Colors.ink,
    lineHeight: 19,
  },
  confirmRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  deleteError: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    color: Colors.red,
    textAlign: 'center',
  },
});
