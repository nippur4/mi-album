import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { redeemScannedQr, ScanMessage, ScanOverlay } from '@/components/scan-qr-parts';
import { Colors } from '@/constants/theme';

// Escáner nativo. La versión web está en scan.web.tsx; lo compartido, en
// scan-qr-parts.tsx.
export default function ScanQrScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  // Para evitar que el scanner dispare el mismo QR muchas veces en milisegundos.
  const [lastScanned, setLastScanned] = useState<string | null>(null);

  if (!permission) return <ScanMessage body="Cargando cámara..." />;

  if (!permission.granted) {
    return (
      <ScanMessage
        title="Necesitamos acceso a la cámara"
        body="Para escanear el QR del owner, dale permiso a la cámara."
      >
        <Button label="Dar permiso" onPress={requestPermission} />
      </ScanMessage>
    );
  }

  async function onScanned(token: string) {
    if (busy || token === lastScanned) return;
    setLastScanned(token);
    setBusy(true);
    await redeemScannedQr(token, router, () => setLastScanned(null));
    setBusy(false);
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={busy ? undefined : (e) => onScanned(e.data)}
      />
      <ScanOverlay busy={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.ink },
});
