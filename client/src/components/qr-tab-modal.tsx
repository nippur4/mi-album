import Feather from '@expo/vector-icons/Feather';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { BottomSheet } from '@/components/bottom-sheet';
import { QrPosterModal } from '@/components/qr-poster-modal';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { useMyOwnedAlbums, type Album } from '@/lib/queries/albums';
import { specialConfig, type PackConfig } from '@/lib/queries/economy';
import type { QrKind } from '@/lib/queries/qr';
import { useIsPro } from '@/lib/queries/subscriptions';

// Un QR para mostrar. Un álbum puede tener dos: el común y el especial.
interface QrEntry {
  album: Album;
  kind: QrKind;
}

interface Props {
  visible: boolean;
  onClose: () => void;
}

// Modal accionado desde la tab "QR". Ofrece:
//   - Escanear QR (siempre): navega a /pack/scan.
//   - Mostrar QR (solo si pro y tiene >=1 QR activo, común o especial):
//       1 QR → abre QrPosterModal directo
//       N QR → muestra chooser inline
export function QrTabModal({ visible, onClose }: Props) {
  const router = useRouter();
  const { isPro } = useIsPro();
  const { albums } = useMyOwnedAlbums();
  const [posterFor, setPosterFor] = useState<QrEntry | null>(null);
  const [choosing, setChoosing] = useState(false);

  const qrEntries = useMemo(
    () =>
      albums
        .filter((a) => a.status === 'published')
        .flatMap((album): QrEntry[] => [
          ...((album.pack_config as Partial<PackConfig> | null)?.qr?.enabled === true
            ? [{ album, kind: 'common' as const }]
            : []),
          ...(specialConfig(album).enabled ? [{ album, kind: 'special' as const }] : []),
        ]),
    [albums],
  );

  function handleScan() {
    onClose();
    router.push('/pack/scan');
  }

  function handleShow() {
    if (!isPro || qrEntries.length === 0) return;
    if (qrEntries.length === 1) {
      setPosterFor(qrEntries[0]);
      return;
    }
    setChoosing(true);
  }

  function handleClose() {
    setChoosing(false);
    setPosterFor(null);
    onClose();
  }

  const showDisabled = !isPro || qrEntries.length === 0;
  const showHint = !isPro
    ? 'Para generar QR necesitás suscripción Pro.'
    : qrEntries.length === 0
      ? 'Primero activá QR en algún álbum publicado.'
      : qrEntries.length === 1
        ? `Mostrar ${qrEntries[0].kind === 'special' ? 'el QR especial' : 'QR'} de ${qrEntries[0].album.name}.`
        : `Elegí cuál de tus ${qrEntries.length} QR mostrar.`;

  return (
    <>
      <BottomSheet
        visible={visible && posterFor === null}
        onClose={handleClose}
        title="QR"
        maxHeight="80%"
      >
        {!choosing ? (
          <>
            <Pressable
              onPress={handleScan}
              style={({ pressed }) => [styles.option, pressed && styles.pressed]}
            >
              <View style={[styles.iconBox, { backgroundColor: Colors.ink }]}>
                <Feather name="camera" size={22} color={Colors.paper} />
              </View>
              <View style={styles.optionText}>
                <Text style={styles.optionTitle}>Escanear QR</Text>
                <Text style={styles.optionSub}>
                  Escaneá el QR de un owner para sumar sobres.
                </Text>
              </View>
              <Feather name="chevron-right" size={20} color={Colors.muted} />
            </Pressable>

            <Pressable
              onPress={handleShow}
              disabled={showDisabled}
              style={({ pressed }) => [
                styles.option,
                pressed && styles.pressed,
                showDisabled && styles.disabled,
              ]}
            >
              <View style={[styles.iconBox, { backgroundColor: Colors.gold }]}>
                <Feather name="grid" size={22} color={Colors.ink} />
              </View>
              <View style={styles.optionText}>
                <Text style={styles.optionTitle}>Mostrar QR</Text>
                <Text style={styles.optionSub}>{showHint}</Text>
              </View>
              {!showDisabled && (
                <Feather name="chevron-right" size={20} color={Colors.muted} />
              )}
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.chooseLabel}>ELEGÍ EL QR</Text>
            <ScrollView style={styles.chooseList}>
              {qrEntries.map((entry) => (
                <Pressable
                  key={`${entry.album.id}-${entry.kind}`}
                  onPress={() => {
                    setChoosing(false);
                    setPosterFor(entry);
                  }}
                  style={({ pressed }) => [styles.albumRow, pressed && styles.pressed]}
                >
                  <Avatar source={entry.album.name} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.albumName} numberOfLines={1}>{entry.album.name}</Text>
                    <Text style={styles.optionSub}>
                      {entry.kind === 'special' ? '★ Sobres especiales' : 'Sobres comunes'}
                    </Text>
                  </View>
                  <Feather name="chevron-right" size={20} color={Colors.muted} />
                </Pressable>
              ))}
            </ScrollView>
            <Pressable onPress={() => setChoosing(false)} style={styles.cancelRow}>
              <Text style={styles.cancelText}>Volver</Text>
            </Pressable>
          </>
        )}
      </BottomSheet>

      {posterFor && (
        <QrPosterModal
          visible={posterFor !== null}
          albumId={posterFor.album.id}
          albumName={posterFor.album.name}
          kind={posterFor.kind}
          onClose={() => {
            setPosterFor(null);
            onClose();
          }}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.paper2,
    borderRadius: Radius.cardLg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.55 },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: Radius.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: { flex: 1, gap: 2 },
  optionTitle: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    fontWeight: '700',
    color: Colors.ink,
  },
  optionSub: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    color: Colors.inkSoft,
  },
  chooseLabel: {
    fontFamily: FontFamily.mono,
    fontSize: FontSize.monoLabelSmall,
    color: Colors.muted,
    letterSpacing: 1.5,
    marginBottom: Spacing.sm,
  },
  chooseList: {
    maxHeight: 320,
  },
  albumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.paper2,
    borderRadius: Radius.cardLg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  albumName: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    fontWeight: '700',
    color: Colors.ink,
  },
  cancelRow: {
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  cancelText: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    color: Colors.muted,
    fontWeight: '700',
  },
});
