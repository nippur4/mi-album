import Feather from '@expo/vector-icons/Feather';
import { useEffect } from 'react';
import { Modal, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { Button } from '@/components/button';
import { MediaBackground } from '@/components/media-background';
import { Colors, FontFamily, FontSize, Radius, Spacing, StickerHues } from '@/constants/theme';
import {
  dismissAlbumCelebration,
  useAlbumCelebration,
  type CompletedAlbum,
} from '@/lib/album-celebration';
import { useMyProfile } from '@/lib/queries/profile';
import { initSfx, playSfx } from '@/lib/sfx';

// Popup de felicitación al completar un álbum. Va montado UNA vez en el layout
// raíz; lo dispara celebrateIfCompleted().
export function AlbumCompletedHost() {
  const album = useAlbumCelebration();
  return (
    <Modal
      visible={!!album}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={dismissAlbumCelebration}
    >
      {album && <Celebration key={album.id} album={album} />}
    </Modal>
  );
}

// Secuencia: la carátula cae y rebota → se estampa el sello "COMPLETO" (ahí
// salen el confeti y la fanfarria) → entran los textos y el botón.
const T_STAMP = 620;
const T_TEXT = T_STAMP + 260;

const COVER_W = 168;
const COVER_H = 210;
const RAYS = 460;

function Celebration({ album }: { album: CompletedAlbum }) {
  const { profile } = useMyProfile();
  const { height } = useWindowDimensions();
  const name = profile?.display_name?.trim();

  const cover = useSharedValue(0);
  const stamp = useSharedValue(0);
  const thud = useSharedValue(0);
  const rays = useSharedValue(0);
  const spin = useSharedValue(0);
  const text = useSharedValue(0);
  const fall = useSharedValue(0);

  useEffect(() => {
    initSfx();
    cover.value = withSpring(1, { damping: 11, stiffness: 130 });
    stamp.value = withDelay(
      T_STAMP - 160,
      withTiming(1, { duration: 160, easing: Easing.in(Easing.quad) }),
    );
    // La carátula acusa el golpe del sello.
    thud.value = withDelay(
      T_STAMP,
      withSequence(withTiming(1, { duration: 60 }), withSpring(0, { damping: 6, stiffness: 220 })),
    );
    rays.value = withDelay(T_STAMP, withTiming(1, { duration: 500 }));
    spin.value = withRepeat(withTiming(360, { duration: 26000, easing: Easing.linear }), -1, false);
    text.value = withDelay(T_TEXT, withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) }));
    fall.value = withDelay(T_STAMP, withTiming(1, { duration: 4200, easing: Easing.linear }));

    const timers = [
      setTimeout(() => playSfx('paste', 0.9), T_STAMP),
      setTimeout(() => playSfx('albumComplete', 0.95), T_STAMP + 90),
    ];
    return () => timers.forEach(clearTimeout);
  }, [cover, stamp, thud, rays, spin, text, fall]);

  const coverStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, cover.value * 2),
    transform: [
      { translateY: (1 - cover.value) * -160 },
      { rotate: `${(1 - cover.value) * -14 - 3}deg` },
      { scale: 0.6 + cover.value * 0.4 - thud.value * 0.06 },
    ],
  }));
  const stampStyle = useAnimatedStyle(() => ({
    opacity: stamp.value,
    transform: [{ rotate: '-12deg' }, { scale: 2.6 - stamp.value * 1.6 }],
  }));
  const raysStyle = useAnimatedStyle(() => ({
    opacity: rays.value,
    transform: [{ rotate: `${spin.value}deg` }, { scale: 0.7 + rays.value * 0.3 }],
  }));
  const textStyle = useAnimatedStyle(() => ({
    opacity: text.value,
    transform: [{ translateY: (1 - text.value) * 18 }],
  }));

  return (
    <View style={styles.scrim}>
      {/* Scrollea solo si no entra (teléfono chico o apaisado). */}
      <ScrollView
        contentContainerStyle={[styles.content, { minHeight: height }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.stage}>
          <Animated.View style={[styles.rays, raysStyle]} pointerEvents="none">
            <Rays />
          </Animated.View>
          <Animated.View style={[styles.coverWrap, coverStyle]}>
            <View style={styles.cover}>
              <MediaBackground
                mediaKey={album.coverKey}
                fallback={
                  <View style={[StyleSheet.absoluteFill, styles.coverFallback]}>
                    <Text style={styles.coverInitial}>{album.name.trim()[0]?.toUpperCase() ?? '?'}</Text>
                  </View>
                }
              />
            </View>
            <Animated.View style={[styles.stamp, stampStyle]}>
              <Feather name="check" size={20} color={Colors.greenTextDark} />
              <Text style={styles.stampText}>COMPLETO</Text>
            </Animated.View>
          </Animated.View>
        </View>

        <Animated.View style={[styles.texts, textStyle]}>
          <Text style={styles.kicker}>¡ÁLBUM COMPLETO!</Text>
          <Text style={styles.title} numberOfLines={2} accessibilityRole="header">
            {name ? `¡Felicitaciones, ${name}!` : '¡Felicitaciones!'}
          </Text>
          <Text style={styles.body}>
            Pegaste {album.total === 1 ? 'la única figurita' : `las ${album.total} figuritas`} de{' '}
            <Text style={styles.bodyStrong}>{album.name}</Text>.
          </Text>
          <View style={styles.action}>
            <Button label="¡Genial!" variant="gold" onPress={dismissAlbumCelebration} />
          </View>
        </Animated.View>
      </ScrollView>
      <Confetti progress={fall} />
    </View>
  );
}

// Haces de luz detrás de la carátula: 12 cuñas que se desvanecen hacia afuera.
function Rays() {
  const c = RAYS / 2;
  const half = (Math.PI * 2) / 48;
  const d = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    const p = (ang: number) => `${c + Math.cos(ang) * c} ${c + Math.sin(ang) * c}`;
    return `M${c} ${c} L${p(a - half)} L${p(a + half)} Z`;
  }).join(' ');
  return (
    <Svg width={RAYS} height={RAYS}>
      <Defs>
        <RadialGradient id="album-complete-rays" cx={c} cy={c} r={c} gradientUnits="userSpaceOnUse">
          <Stop offset="0.25" stopColor={Colors.gold} stopOpacity="0.75" />
          <Stop offset="1" stopColor={Colors.gold} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Path d={d} fill="url(#album-complete-rays)" />
    </Svg>
  );
}

const CONFETTI_COLORS = [
  Colors.gold,
  Colors.red,
  StickerHues.teal.fg,
  StickerHues.blue.fg,
  StickerHues.pink.fg,
  Colors.green,
];

// Pseudo-azar por índice (no Math.random): estable entre renders.
const rnd = (i: number, salt: number) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const PIECES = Array.from({ length: 44 }, (_, i) => ({
  x: rnd(i, 1),
  delay: rnd(i, 2) * 0.4,
  sway: 14 + rnd(i, 3) * 30,
  turns: (rnd(i, 4) > 0.5 ? 1 : -1) * (1 + rnd(i, 4) * 3),
  size: 7 + rnd(i, 5) * 6,
  round: rnd(i, 6) > 0.7,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
}));

function Confetti({ progress }: { progress: SharedValue<number> }) {
  const { width, height } = useWindowDimensions();
  return (
    <View style={styles.confetti} pointerEvents="none">
      {PIECES.map((p, i) => (
        <Piece key={i} spec={p} progress={progress} width={width} height={height} />
      ))}
    </View>
  );
}

function Piece({
  spec,
  progress,
  width,
  height,
}: {
  spec: (typeof PIECES)[number];
  progress: SharedValue<number>;
  width: number;
  height: number;
}) {
  const style = useAnimatedStyle(() => {
    // Cada papelito cae durante el 60% de la línea de tiempo, desfasado.
    const t = Math.max(0, Math.min(1, (progress.value - spec.delay) / 0.6));
    return {
      opacity: t <= 0 || t >= 1 ? 0 : 1,
      transform: [
        { translateX: Math.sin(t * Math.PI * 4) * spec.sway },
        { translateY: -20 + t * (height + 40) },
        { rotate: `${t * spec.turns * 360}deg` },
        // El giro sobre su eje: es lo que lo hace leerse como papel.
        { scaleY: Math.cos(t * Math.PI * 8) },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.piece,
        {
          left: spec.x * width,
          width: spec.size,
          height: spec.round ? spec.size : spec.size * 1.6,
          borderRadius: spec.round ? spec.size / 2 : 1.5,
          backgroundColor: spec.color,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(28,19,13,0.94)' },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.screenX,
    paddingVertical: Spacing.xxl,
    overflow: 'hidden',
  },
  stage: { height: COVER_H + 90, alignItems: 'center', justifyContent: 'center' },
  rays: { position: 'absolute', width: RAYS, height: RAYS },
  coverWrap: { width: COVER_W, height: COVER_H, alignItems: 'center' },
  cover: {
    ...StyleSheet.absoluteFill,
    borderRadius: Radius.cardLg,
    borderWidth: 4,
    borderColor: Colors.gold,
    backgroundColor: Colors.paper2,
    overflow: 'hidden',
  },
  coverFallback: {
    backgroundColor: Colors.goldDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverInitial: { fontFamily: FontFamily.display, fontSize: 80, color: Colors.paper },
  stamp: {
    position: 'absolute',
    bottom: -14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.green,
    borderWidth: 3,
    borderColor: Colors.paper,
    borderRadius: Radius.button,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  stampText: {
    fontFamily: FontFamily.display,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: 1.5,
    color: Colors.greenTextDark,
  },
  texts: { width: '100%', maxWidth: 380, alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.sm },
  kicker: {
    fontFamily: FontFamily.mono,
    fontSize: FontSize.caption,
    fontWeight: '700',
    letterSpacing: 2.5,
    color: Colors.gold,
  },
  title: {
    fontFamily: FontFamily.display,
    fontSize: 32,
    lineHeight: 42,
    color: Colors.paper,
    textAlign: 'center',
  },
  body: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.body,
    lineHeight: 22,
    color: Colors.paper3,
    textAlign: 'center',
  },
  bodyStrong: { fontWeight: '800', color: Colors.paper },
  action: { alignSelf: 'stretch', marginTop: Spacing.lg },
  confetti: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  piece: { position: 'absolute', top: 0 },
});
