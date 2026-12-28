// Numerito rojo de pendientes. `floating` lo cuelga de la esquina superior
// derecha del elemento que lo contiene (ej. el avatar). En 0 no se dibuja.

import { StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily } from '@/constants/theme';

export function CountBadge({ count, floating }: { count: number; floating?: boolean }) {
  if (count <= 0) return null;
  return (
    <View pointerEvents="none" style={[styles.badge, floating && styles.floating]}>
      <Text style={styles.text}>{count > 99 ? '99+' : count}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: Colors.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floating: { position: 'absolute', top: -4, right: -4 },
  text: {
    fontFamily: FontFamily.mono,
    fontSize: 10,
    fontWeight: '700',
    color: Colors.paper,
  },
});
