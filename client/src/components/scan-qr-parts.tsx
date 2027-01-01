// Piezas compartidas del escáner de QR. Lo único distinto entre scan.tsx
// (expo-camera) y scan.web.tsx (getUserMedia + jsQR) es cómo se lee la cámara.

import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/screen-header';
import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import { Alert } from '@/lib/alert';
import { errorMessage } from '@/lib/errors';
import { redeemQrToken } from '@/lib/queries/qr';

// Canjea el QR leído y avisa. `onRetry` corre solo si el usuario elige
// reintentar: ahí cada escáner vuelve a habilitar la lectura.
export async function redeemScannedQr(
  token: string,
  router: ReturnType<typeof useRouter>,
  onRetry: () => void,
) {
  try {
    const result = await redeemQrToken(token);
    const extras = result.welcome_packs > 0 ? ` + ${result.welcome_packs} de bienvenida` : '';
    if (result.special) {
      Alert.alert(
        '¡Sobre especial!',
        `Te otorgamos ${result.packs} sobre${result.packs !== 1 ? 's especiales' : ' especial'}${extras}. Trae solo figuritas especiales del álbum.`,
        [
          {
            text: 'Abrir ahora',
            onPress: () => router.replace(`/pack/open?albumId=${result.album_id}&special=1`),
          },
        ],
      );
      return;
    }
    Alert.alert(
      '¡Sobres reclamados!',
      `Te otorgamos ${result.packs} sobre${result.packs !== 1 ? 's' : ''}${extras}.`,
      [{ text: 'Abrir ahora', onPress: () => router.replace(`/pack/open?albumId=${result.album_id}`) }],
    );
  } catch (err: any) {
    Alert.alert('No se pudo reclamar', errorMessage(err), [
      { text: 'Reintentar', onPress: onRetry },
      { text: 'Volver', onPress: () => router.back(), style: 'cancel' },
    ]);
  }
}

// Pantalla previa a tener cámara: cargando, pedir permiso, denegado, etc.
export function ScanMessage({
  title,
  body,
  children,
}: {
  title?: string;
  body: string;
  children?: React.ReactNode;
}) {
  return (
    <SafeAreaView style={styles.messageScreen} edges={['top']}>
      <ScreenHeader title="Escanear QR" back />
      <View style={styles.center}>
        {title != null && <Text style={styles.title}>{title}</Text>}
        <Text style={styles.body}>{body}</Text>
        {children}
      </View>
    </SafeAreaView>
  );
}

// Lo que va encima de la cámara: volver, visor con esquinas gold y ayuda.
export function ScanOverlay({ busy }: { busy: boolean }) {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.overlay} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Volver"
        >
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Text style={styles.topTitle}>ESCANEÁ EL QR DEL OWNER</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.viewfinderWrap}>
        <View style={styles.viewfinder}>
          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
        </View>
      </View>

      <View style={styles.hintBar}>
        <Text style={styles.hintText}>
          {busy ? 'Procesando…' : 'Apuntá al QR. Si no funciona, pedile al owner que lo regenere.'}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const VIEWFINDER = 240;
const CORNER = 28;
const CORNER_W = 3;

const styles = StyleSheet.create({
  // Fondo claro: los textos son oscuros (sobre el negro del escáner no se leían).
  messageScreen: { flex: 1, backgroundColor: Colors.paper },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.screenX,
    gap: Spacing.md,
  },
  title: {
    fontFamily: FontFamily.display,
    fontSize: FontSize.screenTitle,
    color: Colors.ink,
    textAlign: 'center',
  },
  body: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    color: Colors.inkSoft,
    textAlign: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenX,
    paddingVertical: Spacing.md,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: 20,
  },
  backText: {
    fontFamily: FontFamily.body,
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    lineHeight: 28,
  },
  topTitle: {
    fontFamily: FontFamily.mono,
    fontSize: 11,
    color: '#FFFFFF',
    letterSpacing: 1.5,
    fontWeight: '700',
  },
  viewfinderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewfinder: {
    width: VIEWFINDER,
    height: VIEWFINDER,
  },
  corner: {
    position: 'absolute',
    width: CORNER,
    height: CORNER,
    borderColor: Colors.gold,
  },
  tl: { top: 0, left: 0, borderTopWidth: CORNER_W, borderLeftWidth: CORNER_W },
  tr: { top: 0, right: 0, borderTopWidth: CORNER_W, borderRightWidth: CORNER_W },
  bl: { bottom: 0, left: 0, borderBottomWidth: CORNER_W, borderLeftWidth: CORNER_W },
  br: { bottom: 0, right: 0, borderBottomWidth: CORNER_W, borderRightWidth: CORNER_W },
  hintBar: {
    paddingHorizontal: Spacing.screenX,
    paddingVertical: Spacing.lg,
    alignItems: 'center',
  },
  hintText: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    color: '#FFFFFF',
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 8,
  },
});
