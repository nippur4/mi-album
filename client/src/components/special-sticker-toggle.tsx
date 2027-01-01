import { StyleSheet, Switch, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Spacing } from '@/constants/theme';

interface Props {
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}

// Interruptor del editor de figurita: marca esta figurita como especial.
export function SpecialStickerToggle({ value, onChange, disabled }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text style={styles.title}>Solo en sobres especiales</Text>
        <Text style={styles.hint}>
          Se consigue escaneando el QR especial. No sale en los demás sobres.
        </Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        accessibilityLabel="Solo en sobres especiales"
        trackColor={{ true: Colors.green, false: Colors.paper3 }}
        thumbColor={value ? Colors.paper : Colors.paper2}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.paper2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.gold,
    padding: Spacing.md,
  },
  text: { flex: 1, gap: 2 },
  title: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    fontWeight: '700',
    color: Colors.ink,
  },
  hint: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.caption,
    color: Colors.inkSoft,
  },
});
