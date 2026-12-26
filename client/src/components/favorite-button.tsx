// Estrella para agregar o quitar a un usuario de favoritos. Va en las
// coincidencias, las ofertas y la pantalla Mis favoritos.

import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Colors } from '@/constants/theme';
import { Alert } from '@/lib/alert';
import { errorMessage } from '@/lib/errors';
import { useFavoriteIds, useToggleFavorite } from '@/lib/queries/favorites';

// Estrella de Feather, en SVG porque el ícono de fuente no se puede rellenar.
const STAR =
  'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z';

interface Props {
  userId: string;
  name: string;
  avatarKey?: string | null;
}

export function FavoriteButton({ userId, name, avatarKey = null }: Props) {
  const isFavorite = useFavoriteIds().has(userId);
  const setFavorite = useToggleFavorite();
  const [busy, setBusy] = useState(false);

  async function onPress() {
    if (busy) return;
    setBusy(true);
    const { error } = await setFavorite(
      { user_id: userId, display_name: name, avatar_thumb_key: avatarKey },
      !isFavorite,
    );
    setBusy(false);
    if (error) Alert.alert('No se pudo', errorMessage(error));
  }

  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityState={{ selected: isFavorite }}
      accessibilityLabel={
        isFavorite ? `Quitar a ${name} de favoritos` : `Agregar a ${name} a favoritos`
      }
      style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
    >
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Path
          d={STAR}
          fill={isFavorite ? Colors.gold : 'none'}
          stroke={isFavorite ? Colors.gold : Colors.muted}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { padding: 2 },
  pressed: { opacity: 0.6 },
});
