import Feather from '@expo/vector-icons/Feather';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { CardSearchField } from '@/components/card-search-field';
import { EmptyState } from '@/components/empty-state';
import { FavoriteButton } from '@/components/favorite-button';
import { Pager } from '@/components/pager';
import { ScreenHeader } from '@/components/screen-header';
import { SegmentedControl } from '@/components/segmented-control';
import { StickerCell } from '@/components/sticker-cell';
import { StickerMini } from '@/components/sticker-mini';
import { FilterChips, TradeFilterPanel } from '@/components/trade-filter-panel';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { useAlbumDetail } from '@/lib/queries/albums';
import { useFavoriteIds } from '@/lib/queries/favorites';
import { usePlayerAlbumSideData } from '@/lib/queries/player-album';
import { setTradePrefs, useAlbumMatches, useTradeLimitStatus, type TradeLimitStatus } from '@/lib/queries/trades';
import {
  cardMatches,
  EMPTY_SEARCH,
  PAGE_SIZE,
  RESULTS_CAP,
  userMatches,
  type TradeSearch,
} from '@/lib/trade-filter';
import { errorMessage } from '@/lib/errors';
import { queryClient } from '@/lib/query-client';
import { useDesktopCap } from '@/lib/use-is-desktop';

type Tab = 'repes' | 'matches';

// Valor del filtro "Con quién" para ver a todos los favoritos juntos; cualquier
// otro valor es el id de un usuario.
const ALL_FAVORITES = 'favorites';

export default function TradeMatchesScreen() {
  // give=<stickerId>: al entrar desde una figurita, abrimos Coincidencias ya
  // filtrando por esa figurita.
  // tab=matches: lo usa "Proponer cambio" del tab Cambios, que entra acá
  // justamente para elegir a quién ofrecerle.
  // user=<id>: desde Mis favoritos, filtra por esa persona.
  const { albumId, give, tab: tabParam, user: userParam } = useLocalSearchParams<{
    albumId: string;
    give?: string;
    tab?: string;
    user?: string;
  }>();
  const router = useRouter();
  const desktopCap = useDesktopCap(720);
  const [tab, setTab] = useState<Tab>(give || tabParam === 'matches' ? 'matches' : 'repes');
  const [giveFilter, setGiveFilter] = useState<string | null>(give ?? null);
  const [whoFilter, setWhoFilter] = useState<string | null>(userParam ?? null);
  const favoriteIds = useFavoriteIds();
  const [search, setSearch] = useState<TradeSearch>(EMPTY_SEARCH);
  const [page, setPage] = useState(0);
  // Solapa "Para cambiar": buscador por nombre/número + paginado de a 50.
  const [repesQuery, setRepesQuery] = useState('');
  const [repesPage, setRepesPage] = useState(0);

  const { album, stickers } = useAlbumDetail(albumId);
  const {
    collection,
    tradeWhenComplete,
    acceptOwned,
    refetch: refetchSide,
  } = usePlayerAlbumSideData(albumId);
  const { matches, isLoading } = useAlbumMatches(albumId);
  const { status: tradeLimit } = useTradeLimitStatus(albumId);
  // Default a habilitado mientras carga, para no ocultar acciones de más.
  const tradeEnabled = tradeLimit?.enabled !== false;
  // Con el cupo de la ventana agotado tampoco se pueden CREAR ofertas
  // (gate server-side en fn_create_trade_offer desde 0060); el banner de
  // arriba ya explica cuántos quedan.
  const canOffer =
    tradeEnabled &&
    (tradeLimit == null || tradeLimit.unlimited || (tradeLimit.remaining ?? 1) > 0);

  // ¿Completé este álbum? (pegadas >= total) — para el hint de las settings.
  const pastedCount = useMemo(
    () => [...collection.values()].filter((e) => e.pasted).length,
    [collection],
  );
  const isComplete = !!album && album.total_stickers > 0 && pastedCount >= album.total_stickers;

  // Figuritas que puedo cambiar: stock = quantity - (pasted?1:0) > 0. Incluye
  // dos casos distintos que NO hay que confundir:
  //   - Repe real: la tengo pegada y me sobran copias (repeCount = quantity - 1 > 0).
  //   - Sin pegar: la tengo pero no la pegué (aunque sea una sola). Es cambiable,
  //     pero NO es "repe" — sólo está sin pegar. Se muestra con estado to_paste.
  const tradables = useMemo(() => {
    const stickerById = new Map(stickers.map((s) => [s.id, s]));
    const out: { sticker: any; repeCount: number; pasted: boolean }[] = [];
    for (const entry of collection.values()) {
      const sticker = stickerById.get(entry.sticker_id);
      if (!sticker) continue;
      const tradable = entry.quantity - (entry.pasted ? 1 : 0);
      if (tradable > 0) {
        out.push({ sticker, repeCount: Math.max(0, entry.quantity - 1), pasted: entry.pasted });
      }
    }
    out.sort((a, b) => a.sticker.number - b.sticker.number);
    return out;
  }, [collection, stickers]);

  const filteredTradables = repesQuery
    ? tradables.filter((t) => cardMatches(repesQuery, [t.sticker]))
    : tradables;
  const REPES_PAGE_SIZE = 50;
  const repesPageCount = Math.max(1, Math.ceil(filteredTradables.length / REPES_PAGE_SIZE));
  const repesSafePage = Math.min(repesPage, repesPageCount - 1);
  const pagedTradables = filteredTradables.slice(
    repesSafePage * REPES_PAGE_SIZE,
    (repesSafePage + 1) * REPES_PAGE_SIZE,
  );

  // Solo las figuritas mías con coincidencia (i_give), así cada chip da resultados.
  const giveOptions = useMemo(() => {
    const m = new Map<string, { number: number; name: string }>();
    for (const mt of matches) {
      if (!m.has(mt.i_give_sticker_id))
        m.set(mt.i_give_sticker_id, { number: mt.i_give_sticker_number, name: mt.i_give_sticker_name });
    }
    return [...m]
      .map(([key, v]) => ({ key, label: `#${v.number} · ${v.name}`, number: v.number }))
      .sort((a, b) => a.number - b.number);
  }, [matches]);

  // "Con quién": tus favoritos que tienen alguna coincidencia. El elegido queda
  // aunque le saques la estrella, para poder destildarlo.
  const whoOptions = useMemo(() => {
    const m = new Map<string, string>();
    for (const mt of matches) {
      if (favoriteIds.has(mt.other_user_id) || mt.other_user_id === whoFilter)
        m.set(mt.other_user_id, mt.other_user_name || 'Usuario');
    }
    const people = [...m].map(([key, label]) => ({ key, label }));
    if (people.length > 1 || whoFilter === ALL_FAVORITES)
      return [{ key: ALL_FAVORITES, label: 'Favoritos' }, ...people];
    return people;
  }, [matches, favoriteIds, whoFilter]);

  const filteredMatches = useMemo(
    () =>
      matches.filter((m) => {
        if (giveFilter && m.i_give_sticker_id !== giveFilter) return false;
        if (whoFilter === ALL_FAVORITES) {
          if (!favoriteIds.has(m.other_user_id)) return false;
        } else if (whoFilter && m.other_user_id !== whoFilter) return false;
        if (
          search.card &&
          !cardMatches(search.card, [
            { name: m.i_give_sticker_name, number: m.i_give_sticker_number },
            { name: m.they_give_sticker_name, number: m.they_give_sticker_number },
          ])
        )
          return false;
        if (search.user && !userMatches(search.user, [m.other_user_name])) return false;
        return true;
      }),
    [matches, giveFilter, whoFilter, favoriteIds, search],
  );

  const cappedMatches = filteredMatches.slice(0, RESULTS_CAP);
  const matchesOverflowed = filteredMatches.length > RESULTS_CAP;
  const matchPageCount = Math.max(1, Math.ceil(cappedMatches.length / PAGE_SIZE));
  const matchSafePage = Math.min(page, matchPageCount - 1);
  const pagedMatches = cappedMatches.slice(
    matchSafePage * PAGE_SIZE,
    (matchSafePage + 1) * PAGE_SIZE,
  );

  function goMatchPage(p: number) {
    setPage(Math.max(0, Math.min(matchPageCount - 1, p)));
  }
  function applySearch(s: TradeSearch) {
    setSearch(s);
    setPage(0);
  }
  function goWho(k: string | null) {
    setWhoFilter(k);
    setPage(0);
  }
  function goGive(k: string | null) {
    setGiveFilter(k);
    setPage(0);
  }

  if (!album) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScreenHeader title="Cambios" back />
        {isLoading && <View style={styles.center}><ActivityIndicator color={Colors.red} /></View>}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={desktopCap}>
        <ScreenHeader title="Cambios" back />
        <View style={styles.subhead}>
          <Text style={styles.subheadAlbum}>{album.name.toUpperCase()}</Text>
        </View>
      </View>

      <View style={styles.body}>
        <View style={desktopCap}>
        <TradeRuleBanner status={tradeLimit} />
        <SegmentedControl
          options={[
            { key: 'repes', label: 'Para cambiar', count: tradables.length },
            { key: 'matches', label: 'Coincidencias', count: matches.length },
          ]}
          value={tab}
          onChange={(k) => setTab(k as Tab)}
        />
        </View>

        <ScrollView contentContainerStyle={[styles.scroll, desktopCap]}>
          {/* Arriba de todo y en las dos solapas: al final de la lista no la
              encontraba nadie. */}
          <TradePrefsSection
            albumId={albumId!}
            tradeWhenComplete={tradeWhenComplete}
            acceptOwned={acceptOwned}
            isComplete={isComplete}
            onSaved={() => {
              refetchSide();
              // Las preferencias cambian qué coincidencias devuelve el server.
              queryClient.invalidateQueries({ queryKey: ['trades', 'matches', albumId] });
            }}
          />

          {tab === 'repes' ? (
            tradables.length === 0 ? (
              <EmptyState
                title="Aún no tenés figuritas para cambiar."
                body="Cuando te sobren repetidas o tengas figuritas sin pegar las vas a poder cambiar."
              />
            ) : (
              <View style={{ gap: Spacing.md }}>
                {tradables.length > 12 && (
                  <CardSearchField
                    value={repesQuery}
                    onChange={(v) => {
                      setRepesQuery(v);
                      setRepesPage(0);
                    }}
                  />
                )}
                {filteredTradables.length === 0 ? (
                  <EmptyState title="Nada coincide con la búsqueda." />
                ) : (
                  <>
                    <View style={styles.repesGrid}>
                      {pagedTradables.map(({ sticker, repeCount, pasted }) => (
                        <View key={sticker.id} style={styles.repeCell}>
                          {/* Repe real (pegada + sobran) → "REPE ×N". Sin pegar →
                              to_paste (gold), NO se marca como repe. */}
                          <StickerCell
                            sticker={sticker}
                            state={pasted ? 'pasted' : 'to_paste'}
                            extraCount={repeCount}
                          />
                        </View>
                      ))}
                    </View>
                    <Pager
                      page={repesSafePage}
                      pageCount={repesPageCount}
                      onChange={setRepesPage}
                    />
                  </>
                )}
              </View>
            )
          ) : matches.length === 0 ? (
            <EmptyState
              title={
                isComplete && !tradeWhenComplete
                  ? '¡Ya completaste este álbum!'
                  : 'Todavía no hay coincidencias.'
              }
              body={
                isComplete
                  ? tradeWhenComplete
                    ? 'Cuando a otro jugador le falte alguna de tus repes y tenga una para darte, aparece acá.'
                    : 'Para ayudar a otros con tus repes, activá "Seguir cambiando con álbum completo".'
                  : acceptOwned
                  ? 'Cuando otros usuarios tengan figuritas para darte y vos lo que ellos buscan, aparecen acá.'
                  : 'Cuando otros usuarios tengan lo que te falta y vos lo que ellos buscan, aparecen acá. Para ver más opciones, activá "Aceptar repetidas".'
              }
            />
          ) : (
            <View style={{ gap: Spacing.md }}>
              {(whoOptions.length > 0 || whoFilter !== null) && (
                <FilterChips
                  label="CON QUIÉN"
                  allLabel="Todos"
                  options={whoOptions}
                  value={whoFilter}
                  onChange={goWho}
                />
              )}
              {giveOptions.length > 1 && (
                <FilterChips
                  label="QUÉ FIGURITA QUERÉS CAMBIAR"
                  options={giveOptions}
                  value={giveFilter}
                  onChange={goGive}
                />
              )}
              <TradeFilterPanel
                search={search}
                onApply={applySearch}
                extraActive={giveFilter !== null}
              />

              {filteredMatches.length === 0 ? (
                giveFilter && !giveOptions.some((o) => o.key === giveFilter) ? (
                  // Llegó desde una figurita sin coincidencias: los chips no la
                  // incluyen, así que sin este botón no se podría sacar el filtro.
                  <EmptyState title="Por ahora no hay cambios posibles con esta figurita.">
                    <Button
                      label="Ver todas las coincidencias"
                      variant="outline"
                      onPress={() => goGive(null)}
                    />
                  </EmptyState>
                ) : (
                  <EmptyState title="Nada coincide con el filtro." />
                )
              ) : (
                <>
                  {matchesOverflowed && (
                    <Text style={styles.overflowNote}>
                      Mostrando las primeras {RESULTS_CAP}. Elegí una figurita o afiná la búsqueda.
                    </Text>
                  )}
                  {pagedMatches.map((m, i) => (
                    <Pressable
                      key={`${m.other_user_id}-${m.they_give_sticker_id}-${m.i_give_sticker_id}-${i}`}
                      disabled={!canOffer}
                      style={({ pressed }) => [
                        styles.matchCard,
                        pressed && styles.matchPressed,
                        !canOffer && styles.matchDisabled,
                      ]}
                      onPress={() =>
                        // toName viaja en el link (la pantalla de ofrecer ya no
                        // tiene que consultar el perfil). Una sola template
                        // literal: concatenar con + rompe el tipado de rutas.
                        router.push(
                          `/trade/new?albumId=${albumId}&toUser=${m.other_user_id}&offered=${m.i_give_sticker_id}&requested=${m.they_give_sticker_id}&toName=${encodeURIComponent(m.other_user_name ?? '')}`,
                        )
                      }
                    >
                      <Avatar source={m.other_user_name || 'Usuario'} size={40} />
                      <View style={styles.matchCenter}>
                        <View style={styles.matchHead}>
                          <Text style={styles.matchName} numberOfLines={1}>{m.other_user_name}</Text>
                          <FavoriteButton
                            userId={m.other_user_id}
                            name={m.other_user_name || 'Usuario'}
                          />
                        </View>
                        <View style={styles.matchRow}>
                          <StickerMini
                            thumbKey={m.i_give_sticker_thumb_key}
                            number={m.i_give_sticker_number}
                            name={m.i_give_sticker_name}
                            rarity={m.i_give_sticker_rarity}
                            size="sm"
                          />
                          <View style={styles.swap}>
                            <Feather name="repeat" size={14} color={Colors.paper} />
                          </View>
                          <StickerMini
                            thumbKey={m.they_give_sticker_thumb_key}
                            number={m.they_give_sticker_number}
                            name={m.they_give_sticker_name}
                            rarity={m.they_give_sticker_rarity}
                            size="sm"
                          />
                        </View>
                      </View>
                      <View style={styles.cta}>
                        <Text style={styles.ctaText}>Ofrecer</Text>
                      </View>
                    </Pressable>
                  ))}

                  <Pager
                    page={matchSafePage}
                    pageCount={matchPageCount}
                    onChange={goMatchPage}
                  />
                </>
              )}
            </View>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

// Settings de cambio del jugador para ESTE álbum (por-usuario-por-álbum),
// default off. Las dos se ven siempre: "Seguir cambiando" se puede dejar activada
// antes de completar. Con el álbum completo alcanza con esa sola (0086).
function TradePrefsSection({
  albumId,
  tradeWhenComplete,
  acceptOwned,
  isComplete,
  onSaved,
}: {
  albumId: string;
  tradeWhenComplete: boolean;
  acceptOwned: boolean;
  isComplete: boolean;
  onSaved: () => void;
}) {
  const [twc, setTwc] = useState(tradeWhenComplete);
  const [ao, setAo] = useState(acceptOwned);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sincronizar si cambia el server (refetch tras guardar / entrar).
  useEffect(() => { setTwc(tradeWhenComplete); setAo(acceptOwned); }, [tradeWhenComplete, acceptOwned]);

  async function save(nextTwc: boolean, nextAo: boolean) {
    const prevTwc = twc, prevAo = ao;
    setTwc(nextTwc); setAo(nextAo);
    setBusy(true);
    setError(null);
    const { error: rpcErr } = await setTradePrefs(albumId, nextTwc, nextAo);
    setBusy(false);
    if (rpcErr) {
      setTwc(prevTwc); setAo(prevAo);
      setError(errorMessage(rpcErr));
      return;
    }
    onSaved();
  }

  return (
    <View style={styles.prefs}>
      <PrefRow
        title="Aceptar repetidas"
        hint={
          isComplete
            ? 'Con el álbum completo no hace falta: alcanza con la opción de abajo.'
            : 'Recibí en un cambio figuritas que ya tenés. Vas a ver más coincidencias.'
        }
        value={ao}
        disabled={busy}
        onChange={(v) => save(twc, v)}
      />
      <PrefRow
        title="Seguir cambiando con álbum completo"
        hint={
          isComplete
            ? 'Usá tus repes para ayudar a otros. A cambio recibís figuritas repetidas.'
            : 'Cuando lo completes, vas a poder usar tus repes para ayudar a otros.'
        }
        value={twc}
        disabled={busy}
        onChange={(v) => save(v, ao)}
      />
      {error && <Text style={styles.prefError}>{error}</Text>}
    </View>
  );
}

function PrefRow({
  title,
  hint,
  value,
  disabled,
  onChange,
}: {
  title: string;
  hint: string;
  value: boolean;
  disabled: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.prefRow}>
      <View style={styles.prefText}>
        <Text style={styles.prefTitle}>{title}</Text>
        <Text style={styles.prefHint}>{hint}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        accessibilityLabel={title}
        trackColor={{ true: Colors.green, false: Colors.paper3 }}
        thumbColor={value ? Colors.paper : Colors.paper2}
      />
    </View>
  );
}

// Banner con las reglas de intercambio del álbum, para que el jugador las
// conozca antes de intentar cambiar (antes solo se enteraba con el error).
const PERIOD_LABEL: Record<string, string> = { day: 'día', week: 'semana', month: 'mes' };

function TradeRuleBanner({ status }: { status: TradeLimitStatus | null }) {
  if (!status) return null; // cargando

  let icon: 'slash' | 'repeat' | 'alert-circle' = 'repeat';
  let text: string;
  let tone: 'off' | 'ok' | 'warn' = 'ok';

  if (!status.enabled) {
    icon = 'slash';
    tone = 'off';
    text = 'Los cambios están desactivados en este álbum.';
  } else if (status.unlimited) {
    text = 'Cambios sin límite en este álbum.';
  } else {
    const period = PERIOD_LABEL[status.period ?? 'day'] ?? 'período';
    const count = status.count ?? 0;
    const remaining = status.remaining ?? 0;
    tone = remaining === 0 ? 'warn' : 'ok';
    icon = remaining === 0 ? 'alert-circle' : 'repeat';
    text = `Hasta ${count} cambio${count === 1 ? '' : 's'} por ${period}. Te queda${remaining === 1 ? '' : 'n'} ${remaining}.`;
  }

  const color = tone === 'off' ? Colors.muted : tone === 'warn' ? Colors.amberWarn : Colors.ink;
  return (
    <View style={[styles.ruleBanner, tone === 'off' && styles.ruleBannerOff]}>
      <Feather name={icon} size={14} color={color} />
      <Text style={[styles.ruleText, { color }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.paper },
  ruleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.paper2,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.md,
  },
  ruleBannerOff: {
    borderColor: Colors.muted,
  },
  ruleText: {
    flex: 1,
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    fontWeight: '600',
  },
  matchDisabled: {
    opacity: 0.5,
  },
  overflowNote: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.caption,
    color: Colors.inkSoft,
    textAlign: 'center',
  },
  prefs: {
    backgroundColor: Colors.paper2,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  prefText: { flex: 1, gap: 2 },
  prefTitle: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    fontWeight: '700',
    color: Colors.ink,
  },
  prefHint: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.caption,
    color: Colors.inkSoft,
    lineHeight: 16,
  },
  prefError: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.caption,
    color: Colors.red,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  subhead: {
    paddingHorizontal: Spacing.screenX,
    paddingBottom: Spacing.sm,
  },
  subheadAlbum: {
    fontFamily: FontFamily.mono,
    fontSize: 10,
    color: Colors.muted,
    letterSpacing: 2,
    fontWeight: '700',
  },
  body: {
    flex: 1,
    paddingHorizontal: Spacing.screenX,
    gap: Spacing.md,
  },
  scroll: {
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxl,
    gap: Spacing.md,
  },
  repesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.gridGap,
  },
  repeCell: {
    flexBasis: '23%',
    flexGrow: 0,
    flexShrink: 0,
  },
  matchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.paper2,
    borderRadius: Radius.cardLg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  matchPressed: { opacity: 0.85 },
  matchCenter: { flex: 1, gap: 6 },
  matchHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  matchName: {
    flexShrink: 1,
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    fontWeight: '700',
    color: Colors.ink,
  },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  swap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cta: {
    backgroundColor: Colors.red,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  ctaText: {
    fontFamily: FontFamily.body,
    fontSize: FontSize.bodySmall,
    fontWeight: '800',
    color: Colors.paper,
    letterSpacing: 0.5,
  },
});
