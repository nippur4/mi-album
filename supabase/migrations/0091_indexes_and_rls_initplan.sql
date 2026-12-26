-- Optimización: índices y políticas RLS. Nadie ve ni más ni menos que antes.

-- ============================================================================
-- 1. Índices repetidos: son el prefijo de otro que ya existe (clave primaria o
--    unique), así que solo costaban en cada escritura.
-- ============================================================================

drop index if exists idx_stickers_album;        -- stickers_album_id_number_key (album_id, number)
drop index if exists idx_collection_user;       -- user_collection_pkey (user_id, sticker_id)
drop index if exists idx_user_blocks_blocker;   -- user_blocks_pkey (blocker_id, blocked_id)
drop index if exists idx_album_reports_album;   -- unique (album_id, reporter_id)

-- ============================================================================
-- 2. Índices que faltaban
-- ============================================================================

-- El tab Cambios trae las ofertas recibidas en CUALQUIER estado; el índice
-- anterior solo cubría las pendientes. Este sirve para las dos cosas.
create index if not exists idx_offers_to on trade_offers(to_user, created_at desc);
drop index if exists idx_offers_to_pending;

-- Sobres ya abiertos por jugador (logros, tope diario de sobres por propaganda):
-- es la tabla que más crece y el índice existente solo cubre los sin abrir.
create index if not exists idx_packs_user on packs(user_id, granted_at);

-- Borrado en cascada de álbumes y figuritas: sin esto cada figurita borrada
-- recorre trade_offers entera.
create index if not exists idx_packs_album on packs(album_id);
create index if not exists idx_offers_offered_sticker on trade_offers(offered_sticker_id);
create index if not exists idx_offers_requested_sticker on trade_offers(requested_sticker_id);

-- ============================================================================
-- 3. RLS: `(select auth.uid())` se evalúa una vez por consulta; `auth.uid()`
--    pelado, una vez por FILA.
-- ============================================================================

alter policy albums_select on albums using (
  (is_public = true and status = 'published')
  or owner_id = (select auth.uid())
  or id in (
    select uam.album_id from user_album_membership uam
    where uam.user_id = (select auth.uid())
  )
);

-- Una figurita se ve si se ve su álbum. Antes repetía la condición de
-- albums_select y la calculaba para cada figurita; ahora hay una sola regla (la
-- subconsulta ya pasa por la RLS de albums).
alter policy stickers_select on stickers using (
  album_id in (select a.id from albums a)
);

alter policy membership_select_own on user_album_membership using (user_id = (select auth.uid()));
alter policy collection_select_own on user_collection using (user_id = (select auth.uid()));
alter policy packs_select_own on packs using (user_id = (select auth.uid()));
alter policy subs_select_own on subscriptions using (user_id = (select auth.uid()));
alter policy offers_select_own on trade_offers using (
  from_user = (select auth.uid()) or to_user = (select auth.uid())
);
