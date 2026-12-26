import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AlbumCompletedHost } from '@/components/album-completed-modal';
import { DesktopHeader } from '@/components/desktop-header';
import { useAppFonts } from '@/lib/fonts';
import { useSession, useDeepLinkAuth, useJoinDeepLink } from '@/lib/auth';
import { useNotificationTapResponder, useRegisterPushToken } from '@/lib/notifications';
import { usePurchasesIdentity } from '@/lib/use-purchases-identity';
import { ProfileProvider } from '@/lib/queries/profile';
import { ensurePwaHead } from '@/lib/pwa-head';
import { queryClient, persister, PERSIST_MAX_AGE, PERSIST_BUSTER } from '@/lib/query-client';
import { Colors } from '@/constants/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Inyecta los meta/link tags PWA al cargar la página en web. Es idempotente,
// no hace nada en mobile.
ensurePwaHead();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useAppFonts();
  useDeepLinkAuth();
  useJoinDeepLink();
  useRegisterPushToken();
  useNotificationTapResponder();
  usePurchasesIdentity();
  const { session, isLoading } = useSession();
  const segments = useSegments();
  const router = useRouter();

  const ready = (fontsLoaded || fontError) && !isLoading;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const inAuthGroup = segments[0] === '(auth)';
    if (!session && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (session && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [ready, session, segments, router]);

  if (!ready) return null;

  const inAuthGroup = segments[0] === '(auth)';
  // La nav de arriba aparece en TODO web (mobile incluido) — en la app nativa
  // la nav va abajo (tab bar). Solo en pantallas autenticadas: en login no
  // tiene sentido mostrarla.
  const showTopNav = Platform.OS === 'web' && !!session && !inAuthGroup;

  return (
    <GestureHandlerRootView style={styles.root}>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{ persister, maxAge: PERSIST_MAX_AGE, buster: PERSIST_BUSTER }}
      >
      <ProfileProvider>
        <StatusBar style="dark" />
        {showTopNav && <DesktopHeader />}
        <View style={styles.body}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.paper } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="album" />
            <Stack.Screen name="sticker" />
            <Stack.Screen name="join" />
            <Stack.Screen name="pack" />
            <Stack.Screen name="trade" />
            <Stack.Screen name="admin" />
            <Stack.Screen name="paywall" />
          </Stack>
        </View>
        <AlbumCompletedHost />
      </ProfileProvider>
      </PersistQueryClientProvider>
    </GestureHandlerRootView>
  );
}

// El cap de ancho en desktop ya no vive acá: cada grupo de rutas se capea a
// su medida con <DesktopCapped> en su _layout (tabs 1080, album 760, forms
// más angostos). Así las pantallas de listado aprovechan el ancho real y las
// de detalle/formulario no quedan estiradas.
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.paper },
  body: { flex: 1 },
});
