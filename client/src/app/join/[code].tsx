import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ScreenHeader } from '@/components/screen-header';
import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';
import { useSession } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { errorMessage } from '@/lib/errors';

export default function JoinScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const [status, setStatus] = useState<'joining' | 'error'>('joining');
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const qc = useQueryClient();
  const { session } = useSession();
  const uid = session?.user.id;

  useEffect(() => {
    // Sin sesión no se intenta: el layout raíz guarda el código y va al login.
    if (!code || !uid) return;
    (async () => {
      const { data, error } = await supabase.rpc('fn_join_album', { p_share_code: code });
      if (error) {
        setStatus('error');
        setErrMsg(errorMessage(error));
        return;
      }
      const result = data as unknown as { album_id: string; joined: boolean; welcome_packs: number };
      // Inicio, Sobres y la membresía pueden estar cacheados de antes de unirse.
      qc.invalidateQueries({ queryKey: ['home-bundle'] });
      qc.invalidateQueries({ queryKey: ['packs-tab'] });
      qc.invalidateQueries({ queryKey: ['albums', 'membership', result.album_id] });
      router.replace(`/album/${result.album_id}`);
    })();
  }, [code, uid, attempt, qc, router]);

  if (status === 'joining') {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScreenHeader title="Uniéndote..." back />
        <View style={styles.center}>
          <ActivityIndicator color={Colors.red} size="large" />
          <Text style={styles.label}>CÓDIGO</Text>
          <Text style={styles.code}>{code}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="No pudimos unirte" back />
      <View style={styles.center}>
        <Text style={styles.label}>CÓDIGO</Text>
        <Text style={styles.code}>{code}</Text>
        <Text style={styles.error}>{errMsg}</Text>
        <Button
          label="Reintentar"
          onPress={() => {
            setStatus('joining');
            setAttempt((n) => n + 1);
          }}
        />
        <Button label="Ir al inicio" variant="outline" onPress={() => router.replace('/(tabs)')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.paper },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.screenX,
    gap: Spacing.md,
  },
  label: {
    fontFamily: FontFamily.mono,
    fontSize: FontSize.monoLabelSmall,
    color: Colors.muted,
    letterSpacing: 2,
    marginTop: Spacing.xl,
  },
  code: {
    fontFamily: FontFamily.display,
    fontSize: 42,
    color: Colors.ink,
    letterSpacing: 4,
  },
  error: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    color: Colors.red,
    textAlign: 'center',
    marginTop: Spacing.lg,
  },
});
