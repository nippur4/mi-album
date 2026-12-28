// Marco y tarjeta que comparten las pantallas de administración de álbumes
// (públicos, reportes, moderar).

import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { EmptyState } from '@/components/empty-state';
import { ScreenHeader } from '@/components/screen-header';
import { StatusBadge } from '@/components/status-badge';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { errorMessage } from '@/lib/errors';
import { useDesktopCap } from '@/lib/use-is-desktop';

// Encabezado + explicación + lista con pull-to-refresh y sus estados (error,
// cargando, vacía). `loading` es solo la primera carga, sin datos todavía.
export function AdminListScreen<T>({
  title,
  intro,
  error,
  loading,
  refreshing,
  onRefresh,
  items,
  empty,
  renderItem,
  children,
}: {
  title: string;
  intro: string;
  error: string | null;
  loading: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  items: T[];
  empty: { title: string; body?: string };
  // Tiene que devolver el elemento con su `key`.
  renderItem: (item: T) => React.ReactElement;
  // Va arriba de la lista (ej. el buscador).
  children?: React.ReactNode;
}) {
  const desktopCap = useDesktopCap(960);
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={desktopCap}>
        <ScreenHeader title={title} back />
        <View style={styles.intro}>
          <Text style={styles.introText}>{intro}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, desktopCap]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.red} />
        }
      >
        {children}
        {error ? (
          <Text style={styles.errorText}>{errorMessage({ message: error })}</Text>
        ) : loading ? (
          <View style={styles.center}><ActivityIndicator color={Colors.red} /></View>
        ) : items.length === 0 ? (
          <EmptyState title={empty.title} body={empty.body} />
        ) : (
          <View style={{ gap: Spacing.listGap }}>{items.map(renderItem)}</View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// Tarjeta de un álbum: avatar, nombre, estado + chips y línea de datos.
export function AdminAlbumCard({
  name,
  status,
  meta,
  chips,
  right,
  children,
}: {
  name: string;
  status: string;
  meta: string;
  chips?: React.ReactNode;
  // Control a la derecha del encabezado (ej. el switch de público).
  right?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Avatar source={name} size={42} />
        <View style={styles.headText}>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          <View style={styles.badgeRow}>
            <StatusBadge variant={status as any} />
            {chips}
          </View>
          <Text style={styles.meta}>{meta}</Text>
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

const CHIP_TONES = {
  green: { color: Colors.paper, backgroundColor: Colors.green },
  red: { color: Colors.paper, backgroundColor: Colors.red },
  gold: { color: Colors.ink, backgroundColor: Colors.gold },
} as const;

export function AdminChip({ label, tone }: { label: string; tone: keyof typeof CHIP_TONES }) {
  return <Text style={[styles.chip, CHIP_TONES[tone]]}>{label}</Text>;
}

export function ReportCountChip({ count }: { count: number }) {
  return <AdminChip tone="gold" label={`${count} reporte${count > 1 ? 's' : ''}`} />;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.paper },
  intro: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.sm, paddingBottom: Spacing.md },
  introText: { fontFamily: FontFamily.body, fontSize: FontSize.bodySmall, color: Colors.inkSoft, lineHeight: 18 },
  scroll: { paddingHorizontal: Spacing.screenX, paddingBottom: Spacing.xxl, gap: Spacing.md },
  center: { paddingTop: Spacing.xxl, alignItems: 'center' },
  errorText: { fontFamily: FontFamily.body, fontSize: FontSize.body, color: Colors.red, textAlign: 'center' },
  card: {
    backgroundColor: Colors.paper2,
    borderRadius: Radius.cardLg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  headText: { flex: 1, gap: 4 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginVertical: 2 },
  name: { fontFamily: FontFamily.body, fontSize: FontSize.body, fontWeight: '700', color: Colors.ink },
  meta: { fontFamily: FontFamily.mono, fontSize: 10, color: Colors.muted, letterSpacing: 0.8 },
  chip: {
    fontFamily: FontFamily.mono,
    fontSize: 9,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    letterSpacing: 1,
    fontWeight: '800',
  },
});
