// "Para hacer hoy" del Inicio: lo que el jugador tiene pendiente, a un toque.
// Sin pendientes no ocupa lugar.

import Feather from '@expo/vector-icons/Feather';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { useNavBadges } from '@/lib/use-nav-badges';

export function TodayCard() {
  const router = useRouter();
  const { unopened, dailies, trades, packAlbumIds } = useNavBadges();
  if (unopened + dailies + trades === 0) return null;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>PARA HACER HOY</Text>
      <View style={styles.card}>
        {unopened > 0 && (
          <Row
            icon="mail"
            text={unopened === 1 ? '1 sobre para abrir' : `${unopened} sobres para abrir`}
            // Todos del mismo álbum: directo a abrirlos. Si no, a elegir.
            onPress={() =>
              packAlbumIds.length === 1
                ? router.push(`/pack/open?albumId=${packAlbumIds[0]}`)
                : router.navigate('/packs')
            }
          />
        )}
        {dailies > 0 && (
          <Row
            icon="gift"
            text={
              dailies === 1 ? '1 sobre diario para reclamar' : `${dailies} sobres diarios para reclamar`
            }
            onPress={() => router.navigate('/packs')}
          />
        )}
        {trades > 0 && (
          <Row
            icon="repeat"
            text={trades === 1 ? '1 cambio por responder' : `${trades} cambios por responder`}
            onPress={() => router.navigate('/trades')}
          />
        )}
      </View>
    </View>
  );
}

function Row({
  icon,
  text,
  onPress,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  text: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      <Feather name={icon} size={18} color={Colors.red} />
      <Text style={styles.text}>{text}</Text>
      <Feather name="chevron-right" size={18} color={Colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.sm },
  label: {
    fontFamily: FontFamily.mono,
    fontSize: FontSize.monoLabelSmall,
    fontWeight: '700',
    color: Colors.muted,
    letterSpacing: 1.5,
  },
  card: {
    backgroundColor: Colors.paper2,
    borderRadius: Radius.cardLg,
    borderWidth: 1,
    borderColor: Colors.gold,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 44,
  },
  text: {
    flex: 1,
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    fontWeight: '700',
    color: Colors.ink,
  },
});
