import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';

import { Avatar } from '@/components/avatar';
import { CountBadge } from '@/components/count-badge';
import { useSession } from '@/lib/auth';
import { useIsDesktop } from '@/lib/use-is-desktop';
import { useAdminPending } from '@/lib/queries/admin';
import { useMyProfile } from '@/lib/queries/profile';

interface Props {
  size?: number;
}

// Avatar del usuario logueado, en todas las pantallas de tab. Tap lleva a /profile.
// Resuelve el display_name de profile → user_metadata → mail antes del @.
//
// En desktop web devuelve null: el DesktopHeader ya tiene su propio avatar,
// no queremos duplicarlo dentro de cada tab.
export function HeaderAvatar({ size = 40 }: Props) {
  const router = useRouter();
  const { session } = useSession();
  const { profile } = useMyProfile();
  const isDesktop = useIsDesktop();
  // Solo admins: para el resto es 0 y no consulta.
  const { total: adminPending } = useAdminPending();

  if (isDesktop) return null;

  const displayName =
    profile?.display_name ??
    (session?.user.user_metadata?.display_name as string | undefined) ??
    session?.user.email?.split('@')[0] ??
    'Vos';

  return (
    <Pressable
      onPress={() => router.push('/profile')}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Abrir perfil"
    >
      <Avatar
        source={displayName}
        size={size}
        imageKey={profile?.avatar_thumb_key ?? null}
      />
      <CountBadge count={adminPending} floating />
    </Pressable>
  );
}
