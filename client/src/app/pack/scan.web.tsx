// Versión web del scanner de QR. expo-camera no funciona en browser; usamos
// getUserMedia + un <canvas> oculto + jsQR. Misma UX que la mobile: viewfinder
// con esquinas gold, hint debajo, mismo flow de redeemQrToken al detectar.
//
// Expo Router carga este archivo solo en web (resolution por extensión .web.tsx).
// La versión nativa está en scan.tsx; lo compartido, en scan-qr-parts.tsx.

import jsQR from 'jsqr';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { redeemScannedQr, ScanMessage, ScanOverlay } from '@/components/scan-qr-parts';
import { Colors } from '@/constants/theme';

type Permission = 'idle' | 'requesting' | 'granted' | 'denied' | 'unsupported';

const SCAN_INTERVAL_MS = 200;

export default function ScanQrScreen() {
  const router = useRouter();
  const videoRef = useRef<any>(null);
  const canvasRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastScannedRef = useRef<string | null>(null);
  const busyRef = useRef(false);

  const [permission, setPermission] = useState<Permission>('idle');
  const [busy, setBusy] = useState(false);

  // Cleanup del stream al desmontar (importante: si el user navega lejos, la
  // cámara debe apagarse para liberar el indicador del browser).
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  const onScanned = useCallback(async (token: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    // busy queda en true hasta que el user toca Reintentar (sino loop infinito
    // de alerts si el QR sigue en cámara).
    await redeemScannedQr(token, router, () => {
      lastScannedRef.current = null;
      busyRef.current = false;
      setBusy(false);
    });
  }, [router]);

  // Loop de escaneo: cada 200ms tomamos un frame del <video>, lo dibujamos en
  // el <canvas> oculto, y pasamos los pixels a jsQR. Si detecta y es un token
  // nuevo, disparamos onScanned.
  useEffect(() => {
    if (permission !== 'granted') return;

    let timer: any = null;

    function tick() {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === 4 && !busyRef.current) {
        const w = video.videoWidth;
        const h = video.videoHeight;
        if (w > 0 && h > 0) {
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(video, 0, 0, w, h);
          const data = ctx.getImageData(0, 0, w, h);
          const code = jsQR(data.data, data.width, data.height, {
            inversionAttempts: 'dontInvert',
          });
          if (code?.data && code.data !== lastScannedRef.current) {
            lastScannedRef.current = code.data;
            onScanned(code.data);
          }
        }
      }
      timer = setTimeout(tick, SCAN_INTERVAL_MS);
    }

    timer = setTimeout(tick, SCAN_INTERVAL_MS);
    return () => { if (timer) clearTimeout(timer); };
  }, [permission, onScanned]);

  async function requestCameraPermission() {
    // Verificación de soporte: Safari iOS <11 y algunos browsers viejos no
    // tienen mediaDevices o getUserMedia. También requiere HTTPS (Safari
    // bloquea en HTTP no-localhost).
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setPermission('unsupported');
      return;
    }
    setPermission('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      // Esperamos que el video element esté montado antes de asignar srcObject.
      // El effect siguiente se dispara cuando permission cambia a granted.
      setPermission('granted');
      // Asignamos en el próximo tick (después del render que monta el <video>).
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setPermission('denied');
    }
  }

  if (permission === 'idle' || permission === 'requesting') {
    return (
      <ScanMessage
        title="Escanear QR del owner"
        body="Necesitamos acceso a la cámara para leer el código."
      >
        <Button
          label={permission === 'requesting' ? 'Pidiendo permiso…' : 'Activar cámara'}
          onPress={requestCameraPermission}
          disabled={permission === 'requesting'}
        />
      </ScanMessage>
    );
  }

  if (permission === 'denied') {
    return (
      <ScanMessage
        title="Permiso denegado"
        body="Habilitá el acceso a la cámara desde los ajustes del navegador y recargá la página."
      >
        <Button label="Reintentar" onPress={requestCameraPermission} />
      </ScanMessage>
    );
  }

  if (permission === 'unsupported') {
    return (
      <ScanMessage
        title="Cámara no disponible"
        body="Tu navegador no soporta acceso a la cámara, o estás en una conexión sin HTTPS. Probá desde Chrome o Safari en HTTPS, o descargá la app Android."
      />
    );
  }

  // permission === 'granted' — render del scanner
  return (
    <View style={styles.container}>
      {/* Stream de cámara: video HTML directo (RN-Web no tiene equivalente). */}
      {React.createElement('video', {
        ref: videoRef,
        playsInline: true,
        muted: true,
        autoPlay: true,
        style: {
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
        },
      })}
      {/* Canvas oculto para captura de frames */}
      {React.createElement('canvas', {
        ref: canvasRef,
        style: { display: 'none' },
      })}

      <ScanOverlay busy={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.ink },
});
