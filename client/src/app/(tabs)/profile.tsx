import Feather from '@expo/vector-icons/Feather';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { AvatarPickerModal } from '@/components/avatar-picker-modal';
import { Button } from '@/components/button';
import { CountBadge } from '@/components/count-badge';
import { DeleteAccountModal } from '@/components/delete-account-modal';
import { EditNameModal } from '@/components/edit-name-modal';
import { StatusBadge } from '@/components/status-badge';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { signOut, useSession } from '@/lib/auth';
import { useAdminPending, useIsAdmin } from '@/lib/queries/admin';
import { useIsPro } from '@/lib/queries/subscriptions';
import { updateAvatar, useMyProfile } from '@/lib/queries/profile';
import { useIsDesktop } from '@/lib/use-is-desktop';
import { errorMessage } from '@/lib/errors';

export default function ProfileTab() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const { session } = useSession();
  const { profile, refetch } = useMyProfile();
  const { isAdmin } = useIsAdmin();
  const { total: adminPending } = useAdminPending();
  const { isPro } = useIsPro();
  const [editingName, setEditingName] = useState(false);
  const [pickingAvatar, setPickingAvatar] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const displayName = profile?.display_name ?? session?.user.email?.split('@')[0] ?? 'Vos';
  const avatarKey = profile?.avatar_thumb_key ?? null;

  async function onAvatarSelected(thumbKey: string | null) {
    const { error } = await updateAvatar(thumbKey);
    if (error) {
      Alert.alert('No se pudo cambiar', errorMessage(error));
      return;
    }
    await refetch();
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={[styles.inner, isDesktop && styles.innerDesktop]}>
        <Text style={styles.title}>Perfil</Text>

        {/* Avatar grande + tap para cambiar */}
        <View style={styles.avatarWrap}>
          <Pressable onPress={() => setPickingAvatar(true)} style={styles.avatarBtn}>
            <Avatar source={displayName} imageKey={avatarKey} size={120} />
            <View style={styles.editBadge}>
              <Feather name="edit-2" size={14} color={Colors.paper} />
            </View>
          </Pressable>
          {isPro && <StatusBadge variant="pro" />}
          <Text style={styles.avatarHint}>Tocá para cambiar tu avatar</Text>
        </View>

        {/* Nombre público (editable) */}
        <Pressable
          onPress={() => setEditingName(true)}
          style={({ pressed }) => [styles.editableRow, pressed && styles.pressed]}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>NOMBRE PÚBLICO</Text>
            <Text style={styles.value}>{profile?.display_name ?? '—'}</Text>
          </View>
          <Feather name="edit-2" size={16} color={Colors.muted} />
        </Pressable>

        {/* Email (no editable) */}
        <View style={styles.staticRow}>
          <Text style={styles.label}>EMAIL</Text>
          <Text style={styles.value}>{session?.user.email ?? '—'}</Text>
        </View>

        {/* Suscripción Pro: entrada permanente. El paywall resuelve el estado
            (comprar / ya sos Pro / gestionar). */}
        <Pressable
          onPress={() => router.push('/paywall' as any)}
          style={({ pressed }) => [styles.proRow, pressed && styles.pressed]}
        >
          <Feather name="award" size={18} color={Colors.ink} />
          <Text style={styles.proLabel}>{isPro ? 'Gestionar suscripción Pro' : 'Mejorar a Pro'}</Text>
          <Feather name="chevron-right" size={20} color={Colors.ink} />
        </Pressable>

        {/* Logros del jugador (sobres abiertos, álbumes completados/creados). */}
        <Pressable
          onPress={() => router.push('/achievements' as any)}
          style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
        >
          <Feather name="star" size={18} color={Colors.ink} />
          <Text style={styles.linkLabel}>Ver logros</Text>
          <Feather name="chevron-right" size={20} color={Colors.muted} />
        </Pressable>

        {/* Gestión de usuarios bloqueados (moderación). */}
        <Pressable
          onPress={() => router.push('/blocked' as any)}
          style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
        >
          <Feather name="slash" size={18} color={Colors.ink} />
          <Text style={styles.linkLabel}>Usuarios bloqueados</Text>
          <Feather name="chevron-right" size={20} color={Colors.muted} />
        </Pressable>

        {isAdmin && (
          <Pressable
            onPress={() => router.push('/admin')}
            style={({ pressed }) => [styles.adminRow, pressed && styles.pressed]}
          >
            <Feather name="shield" size={18} color={Colors.ink} />
            <Text style={styles.adminLabel}>Panel admin</Text>
            <CountBadge count={adminPending} />
            <Feather name="chevron-right" size={20} color={Colors.muted} />
          </Pressable>
        )}

        <View style={{ flex: 1 }} />

        <Button label="Cerrar sesión" variant="outline" onPress={signOut} />

        <Pressable
          onPress={() => setDeletingAccount(true)}
          hitSlop={8}
          style={({ pressed }) => [styles.deleteLink, pressed && { opacity: 0.6 }]}
        >
          <Feather name="trash-2" size={14} color={Colors.red} />
          <Text style={styles.deleteLinkText}>Eliminar cuenta</Text>
        </Pressable>
      </ScrollView>

      <EditNameModal
        visible={editingName}
        currentName={profile?.display_name ?? ''}
        onClose={() => setEditingName(false)}
        onSaved={refetch}
      />

      <AvatarPickerModal
        visible={pickingAvatar}
        currentName={displayName}
        currentThumbKey={avatarKey}
        onClose={() => setPickingAvatar(false)}
        onSelect={onAvatarSelected}
      />

      <DeleteAccountModal
        visible={deletingAccount}
        onClose={() => setDeletingAccount(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.paper },
  inner: {
    flexGrow: 1,
    paddingHorizontal: Spacing.screenX,
    paddingVertical: Spacing.xxl,
    gap: Spacing.md,
  },
  // Desktop: el perfil es un formulario — capeado angosto y centrado.
  innerDesktop: {
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  title: {
    fontFamily: FontFamily.display,
    fontSize: FontSize.screenTitle,
    color: Colors.ink,
    marginBottom: Spacing.md,
  },
  avatarWrap: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  avatarBtn: {
    position: 'relative',
  },
  editBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: Colors.paper,
  },
  avatarHint: {
    fontFamily: FontFamily.mono,
    fontSize: FontSize.monoLabelSmall,
    color: Colors.muted,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  editableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.paper2,
    borderRadius: Radius.cardLg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pressed: { opacity: 0.85 },
  staticRow: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  label: {
    fontFamily: FontFamily.mono,
    fontSize: FontSize.monoLabelSmall,
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginBottom: Spacing.xs,
  },
  value: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    fontWeight: '700',
    color: Colors.ink,
  },
  proRow: {
    marginTop: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.gold,
    borderRadius: Radius.cardLg,
  },
  proLabel: {
    flex: 1,
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    fontWeight: '700',
    color: Colors.ink,
  },
  adminRow: {
    marginTop: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.paper2,
    borderRadius: Radius.cardLg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  adminLabel: {
    flex: 1,
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    fontWeight: '700',
    color: Colors.ink,
  },
  linkRow: {
    marginTop: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.paper2,
    borderRadius: Radius.cardLg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  linkLabel: {
    flex: 1,
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    fontWeight: '700',
    color: Colors.ink,
  },
  deleteLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.md,
    marginTop: Spacing.xs,
  },
  deleteLinkText: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    color: Colors.red,
    fontWeight: '700',
  },
});
