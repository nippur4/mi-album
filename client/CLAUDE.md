@AGENTS.md

## Estado del proyecto

**Último build: 1.9.0 / versionCode 22** (2027-01-01, `client/builds/mi-album-1.9.0-vc22.aab`, generado; lo sube Nico a Play): figuritas y sobres especiales y probabilidad real, más lo del vc21: correcciones del 2026-12-29 (rareza en español, título "NUEVO ÁLBUM", textura Lunas), más lo del vc20: navegación y experiencia (sesión 2026-12-28), más lo del vc19: seguir cambiando con álbum completo, coincidencias y cupo en el selector, favoritos, compartir unificado, PDF arriba del álbum, seguridad e índices. Mismo `version` que el vc18 a propósito: sin cambios nativos, una OTA sirve para los dos. El próximo es **versionCode 23**. Web en vivo con todo, más la portada, las correcciones del 2026-12-29 y las figuritas especiales (commit `3acab95`). Migraciones aplicadas hasta la **0093**.

> **Las OTA nunca le llegaron a nadie hasta el vc17 inclusive** (descubierto 2026-12-26). Los builds locales no mandaban el header `expo-channel-name` (EAS lo inyecta solo en sus propios builds) y el canal `production` no existía; `eas update` igual decía "Published!". Arreglado: canal creado + `updates.requestHeaders` en `app.json` + el meta-data equivalente en `android/app/src/main/AndroidManifest.xml` (gitignoreado; `prebuild` lo regenera desde app.json). Rige desde el vc18. Lo que más abajo dice que "ya está desplegado por OTA" no llegó: esos cambios viajan solo dentro de los builds.

Actualización anterior: 2026-10-19 (sesión de **prueba E2E de pagos**: compra real validada de punta a punta, 3 bugs encontrados y arreglados — migraciones 0080/0081/0082 — más el fix del botón "Listo" del paywall. Ver DOCS.html §5). **Release 1.9.0 / versionCode 16**: `.aab` en `client/builds/mi-album-1.9.0-vc16.aab`, buildeado local con Gradle en 3m42s y firmado con la upload key de EAS (`72:E0:3B:4C:…`) → **falta subirlo a Play**; el próximo build local necesita **versionCode ≥ 17**. Se bumpeó **solo el versionCode**, dejando `version` en 1.9.0 a propósito: la tanda es 100% JS y ya está desplegada por OTA en runtime 1.9.0, así que cambiar la versión habría partido el canal de OTA en dos. Web en vivo y verificada tras el push (commit `1a060bb`): el auto-deploy de git de Cloudflare publicó **`entry-179d7cb8…`** con la key de hCaptcha presente. Edge Function `revenuecat_webhook` redeployada. Tres OTAs publicadas en runtime 1.9.0 (fix del botón del paywall, Pro optimista, selector de álbum activo). Dos OTAs publicadas en runtime 1.8.0 (quedan atadas a esa versión; el build 1.9.0 trae el JS adentro). Migraciones aplicadas hasta la **0082** (0080 reactivación de Pro respeta `retired_at`; 0081 margen de gracia de 6h en el cron de vencidos; 0082 `cancelled` cuenta como Pro hasta `expires_at`). **Tipos regenerados** tras el push: sin cambios, las tres migraciones solo redefinen funciones con la misma firma. El `versionCode` vive en `client/android/app/build.gradle`, que está **gitignoreado, así que el número no viaja en el repo** — si se regenera `android/` vuelve a 1 y hay que re-bumpearlo. **Release 1.8.0** (anterior): commit `1691217`, versionCode 14, web verificada en vivo. Hay documentación técnica navegable en `DOCS.html` (raíz del repo) — mantenerla al día con los cambios grandes.

> **Regenerar los tipos después de CADA `db push`.** El 2026-10-02 se descubrió que estaban sin regenerar desde la 0073: faltaban las columnas de 0074 (`public_requested_at`, `public_request_note`, `blocked_at`) y las 6 RPCs de 0074/0075. Eso había dejado **deuda de `as any`** repartida: 8 casts `(supabase.rpc as any)` y 25 `(album as any)` puestos "hasta regenerar tipos" que ya no hacían falta. Todos eliminados (son cambios puramente de tipos — emiten el mismo JS).

> **Sobre diario: se evaluó y se DESCARTÓ pasarlo a ventana fija** (2026-10-01). La propuesta era renovar a las 00:00 ART perdiendo el día si no reclamabas, en vez del cooldown rodante actual. Se revirtió por decisión de producto: perder el reloj (el countdown propio de cada jugador) no gustó, y el gate horario que hacía falta en el cron de push (todos pasaban a ser elegibles a medianoche de golpe) tampoco convenció. **El esquema vigente es el cooldown rodante de 0040** — no re-proponer el cambio sin que lo pida Nico.

#### Sesión 2026-12-29 — que la web y la ficha de Play se encuentren (sin migraciones; web publicada, commits `96e1e79`, `1168dca`, `23c6c56`)

Decisiones de Nico: portada para quien entra sin sesión, dirigida a **quien quiere crear su propio álbum**; se sigue con `pages.dev` (sin dominio propio por ahora); Search Console queda para el final.

- **Portada** en `public/index.html`: HTML y CSS fijos, sin React, para que la lean los buscadores. Un script del `<head>` pone `<html class="app">` y la oculta si la ruta no es `/`, se vuelve del login (`code`/`error`), hay sesión guardada o es la PWA instalada. `lib/landing.ts` lee esa decisión y `_layout.tsx` no redirige mientras se ve. Título, descripción, Open Graph y tags PWA se editan **ahí**: `lib/pwa-head.ts` se borró y `web.description` salió de `app.json` porque duplicaba la meta.
- **Páginas legales** en `public/` (antes `web-static/`): `/privacy` y `/delete-account` devolvían la app en producción, porque el build de Cloudflare no corre `postexport-web.mjs`. **Todo archivo que tenga que llegar a la web va en `public/`.** No agregar `404.html` en la raíz: desactiva el fallback y rompe las rutas de la app.
- **Buscadores**: `robots.txt`, `sitemap.xml` y `_headers` (`/join/*` con `noindex`). La verificación de Search Console es `public/google5b62c208bcec1013.html`: **no borrarla**, Google la vuelve a comprobar. `_redirects` existe solo para entregarla sin la redirección que Cloudflare hace con los `.html`; no sumarle un `/*`.
- **Ficha de Play**: textos en `PLAY_STORE_SUBMISSION.md` e imágenes en `play-store/`. Play rechaza capturas cuyo lado mayor pase del doble del menor: las del teléfono (720×1600) no sirven crudas.
- **Correcciones**: la rareza al abrir un sobre salía en inglés, la tilde de "NUEVO ÁLBUM" pisaba la N y la textura Lunas no dibujaba nada. En la web ya están; en Android, desde el vc21 (el vc20 no las trae).
- **Pendiente**: que Nico confirme el login con Google y con mail desde la portada; Search Console y Bing; botón de Play en la portada cuando la ficha sea pública. La ficha de Play se carga recién cuando aprueben la beta (decisión de Nico, para hacerlo una sola vez): **revisar textos y capturas antes**, por si la app cambió.

> **Un build nuevo puede quedar tapado por una OTA vieja** (descubierto 2027-01-02). expo-updates corre lo que tenga fecha más nueva (`commitTime` de `app.manifest` contra la OTA). Gradle no regeneraba ese archivo y los builds locales hasta el vc22 llevan la fecha del 2026-09-27: los vc19 a vc22 corrían la OTA del 2026-12-26. Arreglado en `plugins/withReleaseSigning.js` (`[freshUpdatesManifest]`, también aplicado en `android/app/build.gradle`), rige desde el vc23. Los vc18 a vc22 reciben el código actual por la OTA del 2027-01-02. **Antes de entregar un `.aab`**, comprobar que el `commitTime` de `base/assets/app.manifest` sea de hoy.

#### Sesión 2027-01-01 — figuritas y sobres especiales (Pro) + probabilidad real (migración 0093, aplicada; web publicada, commit `3acab95`; Android desde el vc22)
Diseño: `docs/superpowers/specs/2026-12-31-figuritas-especiales-design.md`.
- **Regla**: un sobre especial (`packs.special`) trae solo especiales (`stickers.qr_only`); cualquier otro sobre, solo normales. Los especiales se consiguen con un QR propio (`kind: 'special'` dentro de lo firmado; sin `kind` = QR común, así los impresos siguen valiendo). Tienen rareza, se intercambian y cuentan para completar.
- **Solo en borrador se marcan.** Publicado, `fn_release_album_specials` las pasa TODAS a comunes, sin vuelta atrás: cambia cómo se consiguen, no la figurita ni la rareza. No exige Pro vigente.
- **Config** en `pack_config.special` = `{ enabled, pack_size: 1|3|5, count: 1, cooldown_hours: 24 }`. Solo la tocan `fn_set_album_special` y la liberación; `fn_update_album_economy` ignora el que llegue (la app vieja lo borraría). Espera aparte: `last_special_redeem_at`.
- **Jugador**: mostrar "Solo por QR" exige `sticker.qr_only` **y** `specialActive` (de `fn_player_album_sidedata`): la grilla publicada se cachea sin vencimiento y no se entera de la liberación. `/pack/open?special=1` abre primero los especiales. `PERSIST_BUSTER` v3.
- **Probabilidad**: `lib/pack-probability.ts` calcula exacto el sorteo sin repetición de `open_pack` (contrastado con simulación). Si cambian los pesos o `pickPack`, cambiarlo también ahí. Los porcentajes fijos 50/27/15/8 no eran reales.

#### Sesión 2026-12-28 — navegación y experiencia: jugadores nuevos y admin (migración 0092, aplicada 2026-12-28; web publicada por push a master)

Decisiones de Nico: prioridad los jugadores nuevos; las pestañas quedan como están y se mejora Inicio; avisos de admin por push + numerito. Tipos regenerados. Todo JS, sirve por OTA desde el vc18.

- **Invitación sin sesión** (`lib/pending-join.ts`): `/join/CODIGO` sin sesión guarda el código antes del login y `_layout.tsx` lo consume al volver con sesión (en web, Google y el mail vuelven a `/`, no a `/login`). Vence a las 24 h; una pestaña web oculta no lo consume. Límite: si abre el mail en otro navegador el código no está, por eso el login lo muestra.
- **Inicio**: "PARA HACER HOY" (`today-card.tsx`) sale de `useNavBadges`, sin consultas nuevas. El código para unirse subió; los públicos van debajo de los álbumes propios.
- **Sobres**: reclamar el diario abre directo `/pack/open`; al revelar dice "Abrir otro sobre" o "Listo" según quede otro.
- **Cambios**: las notificaciones abren la pestaña Cambios en la solapa justa (`?offer=&side=&section=`), aplicado al renderizar y una sola vez por oferta. Desde una figurita se pasa `give=` (antes `stickerId=`, que nadie leía).
- **Creador**: Archivar/Eliminar salieron del pie fijo al final del scroll ("OPCIONES DEL ÁLBUM").
- **Admin**: `app/admin/album/[id].tsx` muestra cualquier álbum con todas las figuritas. Va por RPC (`fn_admin_album_review`) y **no** abriendo la RLS, para no cambiar qué ve el admin en el resto de la app. `useAdminPending` alimenta los numeritos: sus criterios tienen que coincidir con los de las listas del panel, si no el número no baja nunca. Bug arreglado: volver a reportar un álbum ya resuelto no reaparecía.

#### Sesión 2026-12-26 — el PDF respeta el diseño del álbum (sin migraciones)

Todo JS. Publicado en web y en el versionCode 18.

- El PDF pasó de "A4 crema con 3 columnas fijas" a **una página por hoja del álbum**, con su forma, color, textura, título, composición y posiciones. Decisión de Nico: faltantes como hueco con número, y sin nombres debajo de las figuritas.
- **La descarga en web estaba rota**: `expo-print` en web ignora el `html` y hace `window.print()` (imprimía la pantalla). Ahora va por `lib/print-html.web.ts` (iframe oculto).
- Geometría de la hoja extraída del pager a `page-config.ts` (`pageHeightFor`, `fitPageGrid`): **tocarla ahí**, la usan la app y el PDF. Las texturas salen de `patternDefs` vía `lib/texture-svg.ts`: solo admite Pattern/Path/Circle/Line.
- Bug previo, arreglado el 2026-12-29: la textura **"Lunas" no dibujaba nada** (el segundo arco del path tiene radio 5.5, menor a media cuerda, SVG lo agranda a 7 y anula al primero).

#### Sesión 2026-12-26 (parte 10) — duplicados de código unificados (publicado en web y vc19)

- **Escáner:** `components/scan-qr-parts.tsx` tiene visor, mensajes y canje; `scan.tsx` y `scan.web.tsx` solo leen la cámara. Las pantallas de permiso pasaron a fondo claro (antes texto oscuro sobre negro, ilegible).
- **Admin:** `components/admin-list.tsx` (`AdminListScreen`, `AdminAlbumCard`, `AdminChip`). Una pantalla de admin nueva parte de ahí.
- **PDF:** `lib/use-album-download.ts`. **Contadores de nav:** `lib/use-nav-badges.ts`.
- `useMyOffers` trae como máximo 300 ofertas.
- `@expo/ui`, `expo-glass-effect` y `expo-symbols` no se importan en `src`, pero **se dejan**: expo-router 56 depende de las tres, sacarlas no achica nada. `jimp` lo usa `scripts/gen-icons.js`.
- **Para después del lanzamiento:** partir `album-owner-view.tsx` y `edit-pages-modal.tsx`.

#### Sesión 2026-12-26 (parte 9) — índices y RLS (migración 0091, aplicada 2026-12-26)

- En políticas RLS usar siempre `(select auth.uid())`: pelado se evalúa por fila. `stickers_select` ahora delega en la RLS de `albums`: la regla de quién ve un álbum está en un solo lugar.
- Se borraron 4 índices que eran prefijo de otro y se agregaron los de `packs` y `trade_offers` que faltaban. Verificado: lo visible por usuario es idéntico antes y después.
- Revisión general del proyecto: etapas 1 (seguridad) y 2 (base) hechas. **Falta la 3 (código)**: unificar `scan.tsx`/`scan.web.tsx`, pantallas admin y descarga de PDF; quitar `@expo/ui`, `expo-glass-effect`, `expo-symbols` si no se usan; dividir `album-owner-view` y `edit-pages-modal`; tope a `useMyOffers`.

#### Sesión 2026-12-26 (parte 8) — SEGURIDAD: funciones internas e `is_admin` expuestos (migraciones 0089 y 0090, aplicadas 2026-12-26)

- `revoke execute ... from public` **no alcanza**: Supabase le da EXECUTE directo a `anon` y `authenticated`. Cualquiera podía activar Pro, darse sobres o mandar push a otros. Siempre revocar a los tres. Desde 0089 las funciones nuevas nacen cerradas: la que use la app necesita `grant execute ... to authenticated`.
- `profiles_update_own` dejaba editar `is_admin` propio. La app no escribe tablas directo, así que 0089 corta toda escritura directa. **Nunca escribir tablas desde el cliente: solo RPC.**
- Abrir sobre y canjear QR ahora se aplican con service_role desde la Edge Function (`p_user`): antes el jugador podía elegir las figuritas o canjear sin QR.
- Se aplicó 0089 → deploy de `open_pack` (v15) y `redeem_qr` (v11) → 0090. En un proyecto nuevo, deployar esas Edge Functions actuales junto con las migraciones.

#### Sesión 2026-12-26 (parte 7) — compartir álbum unificado (sin migraciones)

- `share-album-button.tsx` es el único botón de compartir (owner y jugador). Sin menú de compartir en el navegador, copia la invitación; antes fallaba en silencio.
- Jugador: el botón subió debajo del progreso y también lo ve quien mira un público sin unirse. Al lado, "Descargar PDF" (antes al final de la pantalla). Owner: se sacó la card "Código para compartir" (pedido de Nico); el código viaja en el mensaje.

#### Sesión 2026-12-26 (parte 6) — usuarios favoritos (migración 0088, aplicada 2026-12-26)

- Decisión de Nico: **favoritos unidireccionales y privados**, no amistad con solicitud. No dan acceso a los álbumes de nadie (ni creados ni jugados): solo se muestran cambios posibles en álbumes compartidos, lo que ya se veía en Coincidencias.
- **Server**: `user_favorites` (solo por RPC) + `fn_set_favorite`, `fn_my_favorites`, `fn_favorite_trades`, `fn_search_users` (por prefijo, mín. 2 letras, 10 resultados). `fn_album_matches` pone favoritos primero **antes** del tope de 100. Bloquear saca de favoritos.
- **UI**: `favorite-button.tsx` (estrella) en coincidencias y ofertas, filtro "CON QUIÉN" en `trade/matches.tsx` (`?user=<id>`), pantalla `trade/favorites.tsx` desde el tab Cambios.
- UI publicada en web y vc19. Tipos regenerados.

#### Sesión 2026-12-26 (parte 5) — el selector de "Proponer cambio" muestra coincidencias y cupo (migración 0087, aplicada 2026-12-26)

- `fn_my_trade_summary()`: una fila por álbum que juego, con el jsonb de `fn_trade_limit_status` y la cantidad de coincidencias. Reusa `fn_album_matches(…, 100)` para que el número sea el mismo de la pantalla: si cambia ese tope, cambiar `MATCHES_LIMIT` en `queries/trades.ts` y la RPC. Se pide recién al abrir el selector (~0,1 s por álbum grande).
- UI publicada en web y vc19. Tipos regenerados.

#### Sesión 2026-12-26 (parte 4) — "Seguir cambiando con álbum completo" sola no hacía nada (migración 0086, aplicada 2026-12-26)

- Con el álbum completo todo lo que recibís ya lo tenés: la opción pasaba el gate P0183 y chocaba siempre con el P0184 si faltaba "Aceptar repetidas". **0086**: completo + `trade_when_complete` ya implica recibir repes, en crear, aceptar y coincidencias. No escribe `accept_owned`, que sigue valiendo solo para el álbum incompleto.
- **UI** (`trade/matches.tsx`): las dos opciones se ven siempre, también antes de completar. UI publicada en web y vc19.

#### Sesión 2026-12-26 (parte 3) — festejo al completar un álbum (sin migraciones)

- Popup global `components/album-completed-modal.tsx`, montado una vez en el layout raíz: cae la carátula, se estampa "COMPLETO", rayos, confeti y fanfarria (`album-complete.wav`, sintetizada en `gen-sfx.js`).
- Lo dispara `celebrateIfCompleted(albumId)` (`lib/album-celebration.ts`) **después de pegar**, desde los tres lugares donde se pega: `album-user-view`, `sticker-view-mode` y `pack/open`. **Un cuarto lugar que pegue tiene que llamarla también.** Confirma contra el server, sale una vez por sesión y álbum, y nunca lanza.
- Quien ya tenía el álbum completo no lo ve: se dispara al pegar la última.
- Va en el **versionCode 18**.

#### Sesión 2026-12-26 (parte 2) — "Aceptar repetidas" no hacía nada (migración 0085, aplicada 2026-12-26)

- **Causa**: `fn_album_matches` (0052) solo miraba `accept_owned` si el álbum estaba completo y además `trade_when_complete`. Para el resto el switch se guardaba sin efecto. `fn_create_trade_offer` sí lo permitía: el gate y el matcher estaban desincronizados.
- **0085**: cada parte recibe algo que le falta, o que ya tiene si activó la opción; al menos una de las dos tiene que ganar una que le falta. Ordena primero los cambios donde ganan los dos.
- **UI** (`trade/matches.tsx`): la preferencia pasó del final del scroll a una card arriba de las dos solapas, ahora "Aceptar repetidas". "Seguir cambiando" aparece recién con el álbum completo. Al guardar se invalidan las coincidencias y los errores se muestran (antes se tragaban).

#### Sesión 2026-10-19 — scroll del modal de economía, orden del editor de álbum y refresco de la grilla (sin migraciones)

Cinco cosas que Nico encontró usando la app. Todo JS, sin backend.

1. **El modal "Cómo se consiguen las figuritas" no scrolleaba** → la mitad de las opciones (tamaño de sobre, welcome, intercambios) eran ineditables. El sheet quedaba clipeado: con `maxHeight` el alto es auto y el scroll depende de que el shrink se propague hasta el `ScrollView`. Fix en tres patas:
   - `bottom-sheet.tsx` suma prop **`height`** (alto FIJO, ej. `'90%'`). Con alto definido el slot de children usa `flex: 1` y el `ScrollView` recibe un viewport exacto — no depende de ningún shrink. El modal de economía pasó de `maxHeight="92%"` a `height="90%"` y su `scroll` de `flexShrink:1` a `flex:1 + minHeight:0`.
   - En el layout **con footer**, children ahora van en un slot propio (`footerBody` / `footerBodyFixed`) con `minHeight: 0` — el mismo piso min-content del flexbox de web que ya había mordido al avatar picker. `edit-pages-modal` también sumó `minHeight: 0`.
   - El **sheet ya no es un `Pressable`**: el área tappable del backdrop es un `Pressable` con `StyleSheet.absoluteFill` DETRÁS del sheet (plain `View`). Mismo comportamiento de cierre, sin negociación de responder entre ese Pressable y el scroll de adentro. Afecta a los 10 modales — si aparece algo raro con taps en modales, mirar acá.
2. **Orden del editor del álbum** (`album-owner-view.tsx`): la economía bajó **al final**, después de la sección FIGURITAS (con su `PackProbabilityCard`, que depende del pack size), bajo el label `PARA TERMINAR` en draft / `ECONOMÍA DEL ÁLBUM` en published. Primero se define qué hay adentro del álbum y recién después cómo se reparte — es el orden en que se piensa, y el checklist ya lo listaba último.
3. **La card de diseño de hojas subió a justo ARRIBA de FIGURITAS** (antes iba antes del checklist). La composición y la proporción definen con qué recorte se suben las imágenes: conviene resolverlas pegadas a la carga, no tres secciones antes.
4. **"Carga masiva" ya no se pierde con la primera figurita**: el botón seguía existiendo debajo del pager, pero con la grilla poblada queda a varios scrolls y parecía haber desaparecido. Ahora también es un pill en el `toolsRow` (draft, con figuritas y sin completar).

5. **La figurita recién cargada tardaba un montón en aparecer en la grilla.** Causa: `sticker/new.tsx` y `sticker-edit-mode.tsx` hacían `router.back()` **sin tocar el cache**. El detalle del álbum en draft tiene `staleTime: 30s` y la pantalla se refresca con `useFocusRefetchStale` (solo stale + active) → si volvías antes de los 30s no refetcheaba nada, y como la pantalla ya estaba enfocada no había otro disparador: quedaba vieja hasta salir y volver a entrar. Colateral: "Cargar otra" volvía a proponer el número que acababas de usar.
   - `lib/queries/stickers.ts` suma `cacheStickerAdded` / `cacheStickerUpdated` / `cacheStickerRemoved`. **Parchean el cache en memoria, no invalidan**: el detalle baja el álbum + TODAS las figuritas (hasta 1001 filas) y re-bajarlo por cada alta es caro al pedo cuando sabemos exactamente qué cambió. `fn_add_sticker` devuelve el `uuid` de la fila nueva, así que el parche es fiel (lo único que estimamos es `created_at`). Tocan `albums.detail`, el índice `['stickers','index',albumId]` del paginador y `stickers.one`; el conteo de los listados (`albums.progress`, RPC liviana) sí se invalida.
   - La **carga masiva** sigue con `refetch()` directo (son N inserts, ahí re-bajar la grilla tiene sentido) + invalidación del índice y del progreso.

#### Sesión 2026-10-14 — se saca la tapa del sobre (sin migraciones)

Nico probó la 1.8.0 en el teléfono: **los sonidos nuevos y las 3 figuritas asomando le gustaron; la tapa y su giro NO.** Se sacó solo eso.

- Borrados: el shared value `flap`, su `flapStyle` (`rotateX` −165° + `perspective`), el `Animated.View` de la tapa y el estilo `flap` (con su `transformOrigin: 'center top'` y el `elevation: 14`). El sobre volvió **exacto** a su look previo: franja dorada plana de 12px DENTRO del sobre (`envelopeStripe`, que la tapa había reemplazado) y `padding: Spacing.lg` (había pasado a paddings separados con `paddingTop + 8` para dejarle aire a la tapa de 20px).
- **Retiming**: sin la tapa no tiene sentido dejar su hueco de 400ms, así que la parte local pasó de ~980 a **~760ms** (`T_LOCAL = T_SHAKE + T_PEEK_IN + T_CARDS`). La luz y las figuritas ahora arrancan juntas apenas termina la sacudida. El `pack-tear.wav` (500ms, dispara en `T_SHAKE`) termina justo cuando empieza el clímax, así que el tramo sigue cubierto de sonido.
- **NO re-proponer la tapa** — es decisión de producto, no un problema de implementación (mismo criterio que la ventana fija del daily). Todo lo demás de la tanda del 13 quedó.

#### Sesión 2026-10-13 — "ya la tenés" en las ofertas, apertura de sobre más satisfactoria, bolsillo agrupado (migración 0079)

Validado con `tsc --noEmit` (0 errores), `eslint src` (0 errores; los mismos 16 warnings `set-state-in-effect` preexistentes) y `npm run build:web` OK. **No se probó en runtime.** Cerrada como **release 1.8.0**: 0079 aplicada + tipos regenerados + web en vivo + `.aab` vc14 listo (falta subirlo a Play a mano).

1. **Chip "TE FALTA" / "YA LA TENÉS" en la card de oferta** (`trade-offer-card.tsx`), bajo la figurita que **recibís**. No es un caso raro: con `accept_owned = true` el gate P0184 de `fn_create_trade_offer` queda abierto a propósito, y además cualquier oferta pending envejece (la conseguiste por un sobre después). En Enviadas avisa que tu propia oferta quedó al vacío → cancelala.
   - **Migración 0079**: `fn_my_offer_flags()` suma la columna `incoming_qty` (copias que el caller tiene de la figurita que recibiría; cuál es depende del lado: `to_user` recibe la `offered`, `from_user` la `requested`). **Cero round trips nuevos**: `useMyOffers` ya llamaba esa RPC en el mismo `Promise.all`. Se descartó un `.in(sticker_id)` a `user_collection` desde el cliente (una query más cada 15s de staleTime para datos que el server tiene a mano).
   - El tipo de retorno cambia → **`drop function` + `create` + re-grant + `notify pgrst, 'reload schema'`** (lección 0066/0067: 'reload schema', NO 'reload config'). `security definer` ya lo era; el join a `user_collection` bypasea RLS pero está anclado a `auth.uid()`.
   - Scope: **solo las pending** (en una aceptada el dato es obvio, en una rechazada es ruido). `incoming_qty` ausente/null = desconocido → **no se muestra chip** (así degrada con la RPC vieja, con los flags caídos o con un cache persistido viejo rehidratado — por eso no hizo falta bumpear `PERSIST_BUSTER`).
   - La columna DAS renderiza un **hueco espejo** del chip (`chipSlot` vacío): `tradeRow` centra verticalmente, sin eso las dos minis quedaban desalineadas. En Coincidencias NO hace falta el chip: `fn_album_matches` solo cruza lo que te falta.

2. **Apertura del sobre con más carnadura** (`pack/open.tsx`). Antes: sacudida → 500ms fijos → reveal. Ahora hay dos tramos:
   - **Local** (arranca con el tap, no espera a la red, ~760ms): sacudida 280ms → sonido de **rasgado** nuevo + **luz** saliendo de la boca + **3 figuritas asomando** en abanico.
   - **Clímax** (480ms, se dispara **cuando llegan las figuritas**): `playSfx('open')` + zoom/fade del sobre + **fogonazo** → corte a la reveal. El impacto de `pack-open.wav` está a 300ms del inicio del archivo, así que `T_SWELL = 300` lo hace caer **exacto** con el fogonazo. Si la red tarda, el sobre queda abierto esperando en vez de cortar al vacío (antes el timeout de 500ms corría después del `await`, así que el "wow" podía caer tarde y desincronizado).
   - **Festejo en la reveal**: `RevealFlash` monta en opacidad 1 continuando el fogonazo de la pantalla anterior (el cambio de árbol no se ve), encabezado con rebote, **esquirlas doradas** radiales (`Burst`, abanico fijo sin `Math.random` para que no cambie entre renders) y banner **"¡SALIÓ UNA LEGENDARIA/ÉPICA!"** si hay una *nueva* épica+ (las repes no cuentan) — ese caso además dispara más esquirlas y más largas.
   - **Orden de dibujo (el detalle que hace que funcione)**: el sobre sigue clipeando su media y vive en un wrapper SIN clipping; la luz y las figuritas asomando van **antes en el árbol** y con `elevation` **menor** que el sobre, así su mitad inferior queda tapada por él y se lee como que salen de adentro (en Android el elevation manda sobre el orden del árbol). `transformOrigin: 'center bottom'` (RN ≥0.74) para que la luz crezca desde la boca; si algún día se ignorara, degrada a escalar desde el centro.
   - Los shared values **sobreviven al cambio de fase** (es el mismo componente): `resetOpenAnim()` en "Abrir otro sobre" y en el catch, o el sobre nuevo aparecería ya abierto y transparente. Los timers viven en un ref y se limpian al desmontar.
   - **SFX nuevo `pack-tear.wav`** (granos de ruido con amplitud errática en banda media-alta + pop final). `scripts/gen-sfx.js` acepta ahora un **filtro por argumento** (`node scripts/gen-sfx.js pack-tear`): sin él, regenerar todo cambia los bytes de los WAV que ya están bien (el ruido usa `Math.random()`) y ensucia el repo.
   - **No se agregó haptics** (`expo-haptics` es módulo nativo → rebuild). Es el próximo multiplicador obvio de "satisfactorio" si Nico lo quiere.

3. **"EN TU BOLSILLO" agrupado: sin pegar primero, repes después** (`album-user-view.tsx`). El orden era solo por número, así que con el paginado de a 20 una figurita sin pegar podía caer en la página 3 entre decenas de repes — y las sin pegar son las únicas accionables en el álbum. Ahora el `sort` es `(pasted asc, number asc)` + **título de grupo** "SIN PEGAR · N" / "REPETIDAS · N" que se renderiza en el **primer item de cada página** (así cada página dice en qué grupo estás) y en el salto entre grupos, que con este orden pasa una sola vez. Los conteos salen de la lista **filtrada**, para que coincidan con lo que se ve cuando el buscador está activo. El `rightStat` del `ProgressCard` abre con "N sin pegar" cuando hay (antes solo decía repetidas + faltan, justo sin el número que importaba). **No toqué** la solapa "Para cambiar" de `trade/matches.tsx`, que lista lo mismo: ahí elegís qué DAR, y priorizar las sin pegar sería al revés de lo que conviene.

#### Sesión 2026-10-01 — "Proponer cambio", diseño de hojas con más entidad, y limpieza de duplicados (sin migraciones)

Tanda 100% de cliente. **Cero migraciones.** Validado con `tsc --noEmit` (0 errores), `eslint src` (0 errores; 16 warnings `set-state-in-effect`, todos preexistentes) y `npm run build:web` OK. **No se probó en runtime.**

1. **Botón "Proponer cambio" en el tab Cambios**: CTA rojo bajo el header → `components/album-picker-sheet.tsx` (nuevo, `AlbumPickerSheet`) lista los álbumes de `useHomeBundle().joined` → navega a `/trade/matches?albumId=X&tab=matches`. `matches.tsx` acepta ahora `tab=matches` para abrir directo en Coincidencias (antes solo con `give=<stickerId>`). Se reusa Coincidencias en vez de armar un flujo nuevo: ya tiene banner de reglas/cupo, filtros, paginado, gate de `canOffer` y desembocadura en `/trade/new`.

2. **Diseño de hojas con entidad propia**: `PagesDesignCard` (local en `album-owner-view.tsx`) reemplaza la pill "Editar hojas" — miniatura real de la hoja (color + textura + grilla con la proporción elegida) + resumen, al nivel de la card de economía. **Solo en draft/published**: en `read_only` el server rechaza con P0040 y la pill vieja igual se mostraba. En `album/new.tsx`, sección nueva "Diseño y distribución de las hojas" (composición + tamaño de figurita + color, con preview vivo): el tamaño de figurita define el crop de subida, así que elegirlo ANTES de cargar figuritas evita recargarlas. Al crear dispara un `fn_update_album_pages` extra solo si algo difiere del default.

3. **Limpieza de duplicados y código muerto.** Módulos compartidos nuevos — **usarlos en código nuevo**: `lib/text.ts` (`normalize`/`stripAccents`/`padStickerNumber` — reemplazó 3 copias de la normalización y 12 `padStart(3,'0')`), `lib/rarity.ts` (`RARITY_ORDER`+`RARITY_LABEL`, estaban 3 veces), `components/empty-state.tsx` (el bloque de vacío estaba copiado en 10 archivos), `components/layout-preview-grid.tsx` (extraído de `edit-pages-modal`), y `NO_PAGE_OVERRIDES` en `page-config.ts` (el `?? []` inline rompía los `useMemo` de `buildPages`). Dos bugs latentes que aparecieron: `safeFileName` del PDF llamaba `normalize('NFD')` sin try/catch (en una build de Hermes sin `normalize` rompía la descarga entera), y `Rarity` estaba escrito a mano en `pack-probability.ts` además del enum generado. Borrado: `usePublishAlbum` + `useInvalidateAlbums` (sin callers) y 8 claves de estilo muertas.

4. **Optimizaciones**: `useMemo` en `stickerByNumber`/`toPasteList`/conteos de las dos vistas de álbum (rearmaban un Map de hasta 1001 figuritas en cada render, con buscador en vivo); `sticker/[id].tsx` → `useAlbumRow` en vez de query cruda; `album-owner-view` → `useIsMember` en vez de su propia query de membership; `trade/new.tsx` de 3 queries sin cachear a **0** (lee del cache de `useAlbumDetail`, siempre caliente al venir de Coincidencias, + `toName` por param).

5. **Auditado y ya limpio** (no re-buscar fruta fácil acá): las 76 RPCs de las migraciones están todas llamadas (solo `fn_handle_new_user` no aparece por nombre — es trigger); no hay módulos huérfanos (`captcha.web`, `purchases.android`, `rewarded-ad.android` son splits de plataforma que resuelve Metro); los modales ya estaban deduplicados con `TextFieldSheet`/`BottomSheet`/`callEdgeFunction`.

### Lo que se completó

**Backend (`supabase/`):** 49 migraciones aplicadas (0001–0049: schema + RLS + RPCs de owner lifecycle, membership, packs, apply_pack_open, apply_qr_redeem, trades, subscription gates, qr_secret column security, cron jobs, keys-not-urls, album_progress, daily_status_batch, admin_list, display_name unique, pgcrypto search_path + admin list-all, preset_images, avatar_presets, qr_cooldown_iso, album_page_config, archive/hide, push notifications, bundles `fn_my_pending_packs`/`fn_player_album_sidedata`/`fn_my_packs_tab_data`/`fn_home_bundle`, 0033 perf: índice `user_album_membership(album_id)` + cap de pares en `fn_album_matches`, 0034 `fn_swap_sticker_positions`, 0035/0036 avatares desbloqueables `fn_update_avatar` gate + `fn_my_avatar_unlocks`, 0037 fix crítico `_send_push`, 0038 tab Sobres incluye owner-as-player, 0039 `daily_muted` + stop por completado, 0040 cooldown con margen de 1h, 0041 `number_start` para el álbum especial 0..1000, 0042 `fn_delete_album` con confirmación de email, 0043 `page_cell_aspect`, 0044 `page_default_layout`, 0045 `pgrst.db_max_rows=2000` para el álbum especial 1001, 0046 `fn_delete_album` retirar-vs-borrar + `fn_album_player_count` + proteger 2 álbumes especiales, 0047 `albums.retired_at` + desarchivar reactiva, 0048 `fn_trade_limit_status` (reglas de trade para el jugador), 0049 `fn_publish_album` respeta `number_start`) + 6 Edge Functions deployadas (`open_pack`, `redeem_qr`, `revenuecat_webhook`, `upload_image`, `generate_qr`, `upload_preset_image`) con helpers compartidos en `_shared/http.ts` y `_shared/r2.ts` + `pg_cron` activo.

**Infra:** proyecto Supabase `baexxbixcrhngbjptlkt` en sa-east-1 + bucket Cloudflare R2 `mi-album-figuritas` con r2.dev público. Secrets cargados: `R2_*` (real) y `REVENUECAT_*` (placeholders).

**Auth E2E:** magic link via Supabase, deep link `mialbum://` parseado por `useDeepLinkAuth` (token en fragment) + `useJoinDeepLink` para `mialbum://join/<CODE>`. Dev build de EAS instalado en el teléfono de Nico.

**Cliente (`client/`):** Expo SDK 56 + expo-router con grupos `(auth)` / `(tabs)` / `album` / `sticker` / `join` / `pack` / `trade` / `admin`. Design tokens del handoff en `src/constants/theme.ts`. Fuentes Anton + Manrope + SpaceMono. Audio con `expo-audio` (SFX de apertura de sobres en `lib/sfx.ts` + `assets/sounds/`).

**Flujo Owner completo** (Landing → Crear álbum → Detalle con checklist/imágenes/grilla/publicar → Cargar/editar/eliminar figurita).

**Flujo User completo** (Joinear → Vista user con welcome banner + ProgressCard + grilla mixta pegada/sin pegar/missing → CTA inferior 3 estados → Pegar en grilla con tap).

**Abrir sobre (`app/pack/open.tsx`)** con animaciones Reanimated (idle wobble, sacudida hard, reveal staggered con cubic-bezier, ribbons NUEVA/REPE, pegar N nuevas, abrir otro).

**Sistema de intercambios completo** (tab Cambios con segmented Recibidas/Enviadas, `app/trade/matches.tsx` por álbum con repes y coincidencias, `app/trade/new.tsx` con cards "Vos das"/"Recibís" + swap circular).

**Tab bar custom** con `Tabs` clásico + `@expo/vector-icons` (Feather).

**Sobre diario** con countdown integrado en vista user del álbum + sección en tab Sobres.

#### Sesión 2026-09-14/15 — consumo de DB (cache persistente), seguridad (column-security REAL) + hCaptcha (migraciones 0064–0066)

Tanda de optimización de consumo de DB + hardening de seguridad. Todo typecheck 0 + export web OK.

1. **Cache de álbum publicado congelado** (`lib/queries/albums.ts` `useAlbumDetail`): el grueso del payload son los stickers (hasta 1001 filas con keys de imagen), y una vez publicado el contenido es INMUTABLE (decisión #11). `staleTime` pasó a ser **función del status**: `Infinity` si el álbum NO es draft, 30s si es draft (el owner lo edita). Abrir un álbum que ya jugás NO vuelve a bajar la grilla. Seguro porque toda mutación del owner llama `refetch()` directo (ignora staleTime). El estado de colección (pegadas/repes) vive aparte en `fn_player_album_sidedata`, sin tocar.

2. **Persistencia del cache de react-query en disco** (`lib/query-client.ts` + `_layout.tsx`): `PersistQueryClientProvider` + `createAsyncStoragePersister` (AsyncStorage → localStorage en web). El arranque en frío pinta desde disco sin esperar la red. gcTime global subió a **24h** (debe ser >= `PERSIST_MAX_AGE`=24h: react-query solo persiste queries vivas en memoria al deshidratar; con 5min se recolectaban antes de guardarse). `PERSIST_BUSTER='v1'` — **bumpear a 'v2', 'v3'… cuando cambie el shape de una query o se regeneren tipos con migraciones que rompan** (descarta el cache viejo en vez de rehidratar datos incompatibles). `signOut()` ahora hace `queryClient.clear()` + `persister.removeClient()`. Deps nuevas: `@tanstack/react-query-persist-client` + `@tanstack/query-async-storage-persister`.

3. **GOTCHA de seguridad crítico — `revoke select (columna)` NO pisa el grant de SELECT a nivel TABLA** que Supabase da por default a anon/authenticated. Verificado en remoto con `has_column_privilege`: las migraciones **0009 (`albums.qr_secret`) y 0064 (`profiles.push_token`) fueron INEFECTIVAS** — ambos secretos SIEMPRE fueron legibles con la anon key pública y viajaban en cada `select('*')`. `qr_secret` es la clave HMAC de los QR de sobres (se podían forjar QR; mitigado en parte por el cooldown de redeem). **Fix real (0066):** `revoke select on <tabla>` + re-grant de TODAS las columnas MENOS la sensible (DO block dinámico). PostgREST respeta privilegios de columna → `select=*` devuelve solo las permitidas, el cliente sigue con `.select('*')` sin cambios. Las Edge Functions leen `qr_secret` con service_role (bypasea) y las RPCs SECURITY DEFINER corren como owner → nada se rompe, sin redeploy. `is_admin` queda visible a propósito (bajo riesgo; `useMyProfile` lo pide explícito de su propia fila). **Migración 0064 (`revoke select (push_token)`) quedó aplicada pero inerte — la buena es la 0066.**

4. **`statement_timeout` por rol de API (0065, defensa DoS):** `alter role anon set statement_timeout='5s'` + `authenticated='12s'` + `notify pgrst reload`. La anon key es pública; RLS protege confidencialidad/integridad pero NO consumo de recursos. Esto corta queries armadas a mano que acaparen el pooler. Método oficial de Supabase.

5. **CAPTCHA con hCaptcha (anti-spam de magic links)** — implementado cross-platform + ACTIVADO en web. El vector real de abuso es el email-bombing que agota el cupo Brevo (100/h) y DoSea el login; los rate limits de Supabase son por IP (una botnet los esquiva), hCaptcha exige token por intento.
   - Paquetes: `@hcaptcha/react-hcaptcha` (web, widget DOM) + `@hcaptcha/react-native-hcaptcha` (nativo, WebView → arrastra `react-native-webview`, **requiere rebuild EAS**).
   - Arquitectura: `<Captcha>` con split por plataforma (`components/captcha.web.tsx` / `components/captcha.tsx`), handle imperativo `getToken()` (invisible: corre el challenge al enviar). Contrato en `lib/captcha.ts` (`CAPTCHA_ENABLED`, `CaptchaHandle`). `env.hcaptchaSiteKey` (`EXPO_PUBLIC_HCAPTCHA_SITE_KEY`, pública, en `.env` + `.env.example` + `eas.json` de los 3 perfiles). **Si está vacía → captcha OFF, login normal** (degradación elegante).
   - `signInWithMagicLink(email, captchaToken?)` pasa el token; `login.tsx` corre `getToken()` antes de enviar. **Solo el magic link (OTP) lleva token; Google OAuth NO** (es un redirect, Supabase no lo gatea).
   - Modo hCaptcha: **99.9% Passive** (challenge solo a sospechosos, resto invisible). Domain allowlisting **OFF** (el nativo corre en WebView sin dominio real; el allowlist rompería mobile).
   - **Orden de activación (si se invierte, se rompe el login):** (1) site key en cliente → (2) `build:web` + wrangler y rebuild EAS → (3) probar con toggle Supabase OFF → (4) RECIÉN activar toggle en Supabase Auth → Attack Protection → hCaptcha + secret. El **secret** es de la cuenta hCaptcha (Settings), va SOLO en Supabase, nunca en el cliente.
   - **Estado: web EN VIVO funcionando** (login manda token, Supabase valida). **Android PENDIENTE de rebuild EAS** — hasta entonces el dev build viejo NO puede loguearse (error `no captcha_token found`).
   - **GOTCHA Metro:** cambios de `.env` NO siempre reintegran (el primer `build:web` salió con la key vieja, mismo hash de bundle). Fix: `build:web` ahora usa `expo export --platform web --clear`. Para verificar que una env pública quedó en el bundle: `grep -rl "<valor>" dist/`.

#### Sesión 2026-08-18 — zoom de figurita, búsqueda/paginado en cambios + repes, no-repes-en-sobre, review DB (sin migraciones)

Sesión 100% de cliente + 1 Edge Function. **Cero migraciones.** Todo validado por typecheck (baseline 0). `open_pack` **ya deployada**.

1. **Vista grande de figurita** (`sticker-view-mode.tsx`):
   - **Fix botón cerrar tapado**: la carta tiene `elevation: 12` (sombra dorada) y en Android eso la dibuja POR ENCIMA del header → la X quedaba abajo. Fix: wrapper del header con `zIndex: 10` + `elevation: 24` (gana el stacking siempre). Lección: en Android el `elevation` define el orden de dibujo por encima del orden del árbol; cualquier header sobre contenido elevado necesita su propio elevation mayor.
   - **Zoom cross-platform** nuevo (`components/sticker-zoom-modal.tsx`): tap en la imagen → lightbox fullscreen con **pinch + arrastre + doble-tap** (mobile táctil y web trackpad/mouse), clamp del pan según escala, tap simple (sin zoom) o X para cerrar. Reanimated + gesture-handler (ya montado en root). Solo para `owned && url` (las bloqueadas siguen con candado anti-spoiler).

2. **Búsqueda + paginado en Intercambios** (client-side, tope 50 + paginado de a 10):
   - Nuevos: `lib/trade-filter.ts` (`cardMatches` nombre/número sin tildes con fallback si Hermes no soporta `normalize`; `userMatches`; `RESULTS_CAP=50`, `PAGE_SIZE=10`) + `components/trade-filter-panel.tsx` (`TradeFilterPanel` colapsable + `FilterChips`).
   - **Ofertas** (`(tabs)/trades.tsx`): chip de álbum (inmediato) + búsqueda por carta (ofrecida o pedida) y usuario (contraparte). Texto se aplica **al tocar "Buscar"**, NO en vivo (pedido explícito: "que los buscadores por nombre y número solo busquen si el user pone buscar"). Reset de filtros al cambiar Recibidas/Enviadas (el álbum puede no existir en el otro tab).
   - **Coincidencias** (`trade/matches.tsx`): selector "Qué figurita querés cambiar" (chips de `i_give` distintos, así no lista todas las coincidencias de golpe) + búsqueda carta/usuario. "Proponer cambio" desde `sticker-view-mode` pasa `?give=<stickerId>` → abre Coincidencias ya filtrado por esa figurita.
   - **Decisión client-side**: filtrar en PostgREST por doble embed de sticker (ofrecida/pedida) es inviable en una query; y `fn_album_matches` ya viene capeado. Cero migración. El "no pese la consulta" del usuario era por costo de DB — acá no hay query nueva, se filtra en memoria.

3. **Repetidas: buscador + paginado de a 50** en las dos listas de repes — "EN TU BOLSILLO" (`album-user-view.tsx`) y solapa "Para cambiar" (`matches.tsx`). Nuevos reutilizables: `components/card-search-field.tsx` (buscador de 1 línea) y `components/pager.tsx` (‹ N/M ›). **Acá el buscador filtra EN VIVO** (sin botón) porque son listas ya en memoria (tu colección), sin costo de query — el "solo al tocar buscar" aplicaba al costo de DB, que acá no existe. El buscador aparece recién con >12 ítems. El `Pager` nuevo también reemplazó el pager inline de Coincidencias (borré sus estilos duplicados).

4. **Label**: en Cambios el toggle de filtros pasó de "Filtrar"/"Filtros activos" a **"Buscar"/"Búsqueda activa"** (+ ícono lupa).

5. **Review de uso de DB** (pedido explícito). Conclusión: la capa de queries ya está muy bien (bundles/batch RPCs eliminan N+1: `fn_home_bundle`, `fn_my_packs_tab_data`, `fn_player_album_sidedata`, ofertas con embedded resources, `fn_ad_pack_summary`). **Único desperdicio real encontrado y corregido**: el paginador prev/next de la figurita grande re-consultaba id+number de TODAS las figuritas del álbum en CADA navegación (era `useEffect`+`useState` local, no cacheado) → crítico en el álbum de 1001. Ahora `useAlbumStickerIndex` (react-query, clave `['stickers','index',albumId]`, staleTime 60s) + invalidación en `useAddSticker`/`useDeleteSticker`. No toqué: `useAlbumDetail` `select('*')` (la única col pesada es `traits` y casi siempre es `{}`, nadie la lee) ni el merge de `trade/new` (bajo retorno).

6. **No repetidas dentro del mismo sobre** (`supabase/functions/open_pack/index.ts`, **DEPLOYADA**): el sorteo elegía cada figurita independiente (con reemplazo) → podían salir dos iguales en un sobre, mala UX. Ahora **weighted sampling SIN reemplazo**: `pickPack(stickers, count)` sortea ponderado por rareza y RETIRA la elegida del pool en cada extracción. Si el álbum tuviera menos figuritas que el pack size, entrega tantas únicas como haya. Aplica a todos los orígenes (diario/QR/ad/comprado, todos pasan por `open_pack`). `fn_apply_pack_open` sin cambios (ya manejaba bien ids únicos, +1 c/u). Entre sobres distintos SÍ podés repetir (alimenta los cambios) — la unicidad es solo intra-sobre.

#### Sesiones 2026-07-13 → 2026-07-19 — hojas/títulos, calidad de imágenes, web fixes, stats admin, rewarded ads, trades (migraciones 0057–0061)

**Personalización de hojas** (`page-config.ts` + `edit-pages-modal` + `album-pager` + `page-texture`): paleta de hoja a 42 colores, 28 texturas SVG (incl. tanda dino: huellas/escamas/huesitos/helechos), proporción de figurita nueva `sheet` 8:9 (fichas informativas ~1181×1333). **Título por hoja**: texto ≤41 chars con contador, 20 colores, 4 tamaños (16–38px), alineación h (izq/centro/der), posición v (borde sup / sobre grilla / bajo grilla / borde inf — la hoja pasó a columna con spacers flex), hasta 2 renglones (alto MEDIDO con onLayout, el fit re-ajusta las celdas). **Todo viaja dentro de `page_overrides` jsonb — `fn_update_album_pages` lo guarda pasante, cero migración para extender el override.** Modal reestructurado en 3 pantallas (ajustes default / grilla de hojas 3-col virtualizada / editor por hoja) + botón lápiz en cada hoja del pager que abre el editor directo (`initialPage`).

**Calidad de imágenes** (`uploads.ts`): large de sticker 1000→**1600px** con JPEG **0.92** (thumb sigue 512@0.85); picker con `quality: 1` (antes doble compresión picker 0.9 + manipulator 0.85); sin upscaling (target = min(target, ancho original del asset)). `StickerCell` se mide con onLayout y cambia thumb→large cuando supera ~550px físicos (`PixelRatio`) — clave para fichas con texto en layouts 2×2/1-col. Imágenes viejas conservan su versión hasta re-subirse.

**Web fixes**: (a) **`lib/alert.ts` — shim drop-in de `Alert` que FUNCIONA en web** (`window.alert`/`window.confirm`; 2+ botones → confirm con OK=primer no-cancel). Los 17 archivos migrados; **código nuevo importa `{ Alert } de '@/lib/alert'`, nunca de react-native**. (b) Scroll en BottomSheet: la cadena de `flexShrink: 1` debe llegar completa hasta el sheet — el wrapper sin-footer lleva `flexShrink:1, minHeight:0` (RN defaultea flexShrink 0; el avatar picker quedaba clipeado sin scroll en web mobile). (c) Botón `home` en `ScreenHeader` (`router.navigate('/')`) activado en las vistas de álbum. (d) Link de invitación ahora **https clickeable**: `joinLinkFor(code)` = `https://mi-album.pages.dev/join/CODE` (constante `WEB_APP_URL` en albums.ts); el `mialbum://` salió del mensaje (no se linkifica en WhatsApp).

**Sobres**: tap en carta revelada → vista grande (`/sticker/id`, push conserva la reveal). SFX temáticos por álbum: `albumSfxTheme()` en sfx.ts (dinos → `dino-roar.mp3` CURADO al abrir + `dino-screech` sintetizado en épica/legendaria; gen-sfx.js ya no genera el roar para no pisar el mp3).

**Admin — Estadísticas (0057)**: `fn_admin_stats()` batch (totales + serie diaria 14d en hora argentina desde `auth.audit_log_entries`: logins/día y activos/día = actores distintos con login o token_refreshed, proxy DAU con sesiones persistentes). Pantalla `admin/stats.tsx` con 8 tiles + 2 bar charts (hues validados #2D63AB/#B4552D, tap en barra = valor).

**Álbumes especiales (0058)**: los 3 confirmados (avatares `29a1fa90…`, 0..1000 `ecbf4497…`, dinos `d1227449…`) protegidos contra borrado (P0201) + espejo en `PROTECTED_ALBUM_IDS`; el 4to id (`55fce726…`) quedó protegido sin identificar.

**Rewarded ads (0059 + 0061, solo Android)**: sobre extra por publicidad en los 3 especiales, tope **2/día por usuario GLOBAL** en hora argentina, validado SIEMPRE server-side (`fn_claim_ad_pack` P0210/P0211; llamar la RPC sin mirar el ad no rinde más que eso). `fn_ad_pack_status(album)` para la vista del álbum + `fn_ad_pack_summary()` batch para el tab Sobres (álbum ids + cupo global, evita N+1). Enum `pack_source` += 'ad' (gotcha: valor de enum nuevo no se puede referenciar en la misma transacción — funciones SQL comparan `source::text`). Cliente: `react-native-google-mobile-ads` **PINEADA EXACTA @16.0.0** — 16.1+ arrastra play-services-ads ≥25 compilado con Kotlin 2.3 y Expo SDK 56 usa 2.1 → `:compileDebugKotlin` explota ("incompatible version of Kotlin"); subir recién cuando Expo traiga Kotlin ≥2.3. Config: `androidAppId` como **prop del plugin** en expo.plugins (la clave raíz de app.json es formato viejo <v14 e ignorada). Ids de TEST de Google hasta tener cuenta AdMob (2 `TODO(admob)`: app.json + `REAL_AD_UNIT` en `rewarded-ad.android.ts`). Wrapper por plataforma: `rewarded-ad.android.ts` real / `rewarded-ad.ts` stub (`ADS_SUPPORTED=false` en web/iOS). UI: card gold "SOBRE EXTRA" en el stack del CTA inferior del álbum (`ctaStack` — los CTAs perdieron su position absolute vía `inStack`) + pill "▶ Publicidad" en las filas del tab Sobres. Cache raíz compartida `['ad-packs']`, invalidada al abrir sobres y con focus-refetch. **Runbook completo de AdMob productivo en DOCS.html §5.** Leer logs de builds EAS: `eas build:view --json <id>` → `logFiles[0]` (¡brotli!, bajar con Node fetch) → líneas `"msg":"e: "`.

**Trades (0060)**: el límite ahora también gatea **crear** ofertas (P0113 en `fn_create_trade_offer` + UI en matches/new). Ofertas "dormidas" (creadas antes de agotar la ventana): `fn_my_offer_flags()` marca las pending con emisor bloqueado → **Recibidas las oculta** (reaparecen solas al rodar la ventana, no se cancelan) y **Enviadas muestra nota ámbar** al emisor. Tab Cambios: sub-secciones Abiertas/Realizadas/Rechazadas (rechazada=rechazada+cancelada+expirada) con contadores + **paginado client-side de a 10** con pager ‹ N/M ›.

**Fix `DailyAlbumRow`**: el patrón `const Wrapper = ready ? Pressable : View` con estilo-función rompía el layout en estado countdown — **`View` IGNORA los estilos pasados como función** (solo Pressable los soporta); la fila quedaba en columna. Ahora siempre Pressable (disabled si no hay claim).

**GC de imágenes huérfanas (2026-07-19)**: Edge Function `gc_orphan_images` (deployada) — lista el bucket completo (ListObjectsV2 paginado en `_shared/r2.ts`), junta las keys vivas de la DB (albums/stickers/preset_images/profiles, paginado con `.range()` por el cap de max_rows) y borra el diff. Admin-only, `dry_run` default true, **nunca toca objetos de <24h** (el upload ocurre antes del insert en DB), máx 500 por corrida. UI: Panel admin → "Limpieza de imágenes" (`admin/cleanup.tsx`): Analizar → ver números + muestra → Eliminar.

**Cerrados 2026-07-19**: web re-deployada a Pages con toda la tanda ✓ · setup del álbum de avatares completado (presets numerados + figuritas cargadas) ✓ · el álbum protegido `55fce726…` es histórico sin valor — queda protegido y no se investiga más ✓.

#### Sesión 2026-07-08 (parte 5) — FIX publicar álbum especial (migración 0049)

**Síntoma:** publicar el álbum especial (0..1000, 1001 figuritas) → `P0063 sticker_number_missing_1001`.

**Causa:** `fn_publish_album` validaba la integridad de numeración con `generate_series(1, total_stickers)` = 1..1001, sin contemplar `number_start`. La 0041 actualizó `fn_add_sticker`/`fn_update_album_content`/`fn_swap_sticker_positions` pero SE OLVIDÓ de `fn_publish_album`. Para el especial (start=0) el rango real es 0..1000, así que el 1001 "faltaba" y el 0 no se chequeaba.

**Fix (0049):** el rango de la validación ahora es `generate_series(number_start, number_start + total - 1)`. Idéntico para álbumes normales (start=1). Recreé la función desde su definición VIVA (que ya usaba `cover_thumb_key`, no `_url`) para no pisar el fix de keys de la 0010. **Lección:** cuando se agrega un campo que altera un invariante (number_start), grepear TODAS las RPCs que lo asumen — no solo las obvias.

#### Sesión 2026-07-08 (parte 4) — Intercambios: badge, labeling de repes y reglas visibles (migración 0048)

1. **Badge en el tab CAMBIOS**: ofertas recibidas pendientes muestran badge rojo con el número, en mobile (`(tabs)/_layout.tsx` `tabBarBadge`) y en desktop (`desktop-header.tsx`). Reusa `useMyOffers` (misma query key → comparte cache). El push de nueva oferta ya existía; esto suma el indicador visual.
2. **Fix labeling "repe"** (`trade/matches.tsx`): la lista de intercambiables mezclaba repes reales y figuritas sin pegar, y marcaba TODAS como "REPE ×N". Un single sin pegar (quantity=1, tradable=1) salía "REPE ×1" falsamente. Ahora: `repeCount = quantity - 1` (0 para un single) → badge "REPE" solo para repes reales; las sin pegar se muestran con estado `to_paste` (gold "PEGAR"), cambiables pero NO rotuladas como repe. Solapa renombrada "Mis repes" → "Para cambiar" + copy vacío ajustado. La elegibilidad no cambió (un single sin pegar se sigue pudiendo cambiar).
3. **Reglas de intercambio visibles al jugador** (antes solo las descubría con el error P0115/P0113): nueva RPC `fn_trade_limit_status(album_id)` → `{ enabled, unlimited, count, period, used, remaining }` para el caller (espeja la ventana de `fn_trade_limit_reached`: trades `accepted` en day/week/month). Hook `useTradeLimitStatus` en `trades.ts`. Banner en `trade/matches.tsx`: "desactivados" / "sin límite" / "hasta N por período, te quedan M". Gate de la entrada: botón "Proponer cambio" en `sticker-view-mode.tsx` deshabilitado + hint si off; cards "Ofrecer" de matches deshabilitadas si off. **Nota:** el límite se chequea AL ACEPTAR, así que `remaining` = cuántos cambios más se pueden concretar; solo se gatea por `enabled` (crear ofertas sigue permitido), `remaining` es informativo.

#### Sesión 2026-07-08 (parte 3) — Efectos de sonido en apertura de sobres (expo-audio)

**Objetivo:** sonidos satisfactorios ("wow") al abrir un sobre.

1. **`expo-audio` instalado** (módulo NATIVO → requiere rebuild del dev build de EAS, como pasó con expo-camera/clipboard; en web funciona sin rebuild). Es el sucesor de expo-av en SDK 56. API usada: `createAudioPlayer(require('.wav'))`, `player.play()/.seekTo()/.volume`, `setAudioModeAsync({ playsInSilentMode:false, interruptionMode:'mixWithOthers' })`.
2. **Sonidos generados sintéticamente** (decisión: sin assets externos, reemplazables): `client/scripts/gen-sfx.js` es un generador Node puro (DSP a mano: campanas con parciales + decay exp, noise filtrado, sweeps de fase continua) que escribe `assets/sounds/*.wav` (16-bit PCM mono 44.1kHz, ~273KB total). Re-run: `node scripts/gen-sfx.js`. Los 6 SFX: `pack-shake`, `pack-open` (whoosh+shimmer), `card-pop`, `sparkle` (nuevas rara+), `legendary` (fanfarria arpegio C-E-G-C si sale épica/legendaria nueva), `paste`. **Reemplazables por sonidos curados con el mismo nombre, cero cambios de código.**
3. **Manager `lib/sfx.ts`:** precarga los players (pool de 4 para `card-pop`, que suena solapado por figurita), `playSfx(name, volume)`. Respeta el switch de silencio del teléfono (`playsInSilentMode:false`) y no corta la música del usuario. **Degradación silenciosa** si el módulo nativo no está (dev build viejo): `createAudioPlayer` tira → try/catch → sin sonido, sin romper.
4. **Timeline en `pack/open.tsx`:** tap → `shake` (dentro del gesto, desbloquea audio en web) → 500ms → `open` (el wow, al revelar) → pops escalonados por card (mismo `index*110ms` que la animación de entrada) + `sparkle` en nuevas rara+ → `legendary` único al final si hay épica/legendaria nueva. Pegar → `paste`. El efecto de sonido escalonado vive en un `useEffect([phase, stickers])`.
5. **Lección:** para one-shots de UI, un manager singleton con players precargados + pool para los solapados. El primer sonido SIEMPRE dentro de un gesto del usuario (web bloquea autoplay). WAV se puede sintetizar sin deps ni encoder (PCM directo).

#### Sesión 2026-07-08 (parte 2) — Borrado de álbumes: retirar-vs-borrar + fixes web + salir como jugador (migraciones 0046/0047)

1. **Fixes de feedback en WEB** (`Alert.alert` es no-op en react-native-web, decisión #31): (a) **eliminar figurita** (`sticker-edit-mode.tsx`) — el confirm por Alert no hacía NADA en web; ahora es confirm inline de dos toques + error inline. (b) **publicar** (`album-owner-view.tsx onPublish`) — el error se tragaba por Alert ("no pasa nada"); ahora try/catch + `publishError` inline debajo del botón. (c) **salir del jugador** (`album-user-view.tsx`) — el "Ocultar" por Alert → BottomSheet in-app, relabel a "Salir del álbum".
2. **`fn_delete_album` con branch server-side (0046):** ahora `returns text`. **Con otros jugadores** → RETIRA (no borra): `status='read_only'` + `owner_hidden=true` + cancela trades pending; los jugadores conservan membership y colección y siguen pegando (`fn_paste_sticker` no mira status), pero se frena join/diario/QR/trades (todos chequean `published` → P0082). **Borrador/sin jugadores** → hard delete con email==JWT (como antes). **2 álbumes especiales** (`55fce726…`, `29a1fa90…`) → `album_protected` (P0201), NUNCA se borran. Nueva `fn_album_player_count` (owner-only) para que el modal elija el copy antes de actuar (el branch real lo decide el server, autoritativo).
3. **Retiro REVERSIBLE (0047):** columna `albums.retired_at` marca los retirados por el owner (distinto del `read_only` por baja de Pro — ese NO setea owner_hidden ni retired_at, y lo reactiva la rama de upgrade de `fn_enforce_subscription_gates`; **`_fn_restore_pro_albums` nunca existió**, era un nombre inventado en este comentario). `fn_unarchive_album_by_owner` ahora, si `retired_at` está seteado, vuelve el álbum a `published` y limpia `retired_at`. Sin esto, desarchivar dejaba el álbum pausado para siempre. **Ver 0080**: esa rama de upgrade reactivaba TODOS los read_only, incluidos los retirados por el owner — ahora filtra `retired_at is null`.
4. **Cliente:** `PROTECTED_ALBUM_IDS` + `albumPlayerCount` en `albums.ts`; `errors.ts` mapea P0200/P0201; `DeleteAlbumModal` con prop `playerCount` → dos flujos (1 paso "Cerrar álbum" sin email si hay jugadores, o 2 pasos con email si no); botón "Eliminar álbum" oculto en los especiales.
5. **Pendiente/heads-up:** el confirm de "Archivar álbum" (`onArchivePress`) TAMBIÉN usa `Alert.alert` → roto en web, no se tocó (no estaba pedido).

#### Sesión 2026-07-08 (parte 1) — Fixes UX de hojas + empty state

1. **Bug composición default de hojas** (`album-owner-view.tsx`): al `EditPagesModal` no se le pasaba `currentLayout`, así que el estado interno caía al default `'3x4'` y al guardar CUALQUIER cambio de hoja individual se pisaba la composición por defecto del álbum. Fix: pasar `currentLayout={(album as any).page_layout ?? undefined}` (como ya hacía el AlbumPager).
2. **Empty state del owner:** la burbuja "+" grande era decorativa (parecía botón pero no hacía nada). Ahora es un `Pressable` que carga la primera figurita.

#### Sesión 2026-07-08 — FIX álbum especial: PostgREST cortaba la fila 1000 (migración 0045)

**Síntoma:** al cargar la figurita número 1000 del álbum especial (`ecbf4497-e5d7-4732-88a2-75f7b39a2749`, 1001 figuritas numeradas 0..1000) → `23505 duplicate key ... (album_id, number)=(..., 1000) already exists`. Del 0 al 999 cargaban bien.

**Causa raíz — `max_rows` de PostgREST.** El default de Supabase es `max_rows = 1000`: TODA respuesta de listado se corta a 1000 filas. La query de detalle (`from('stickers').select('*').eq('album_id', id).order('number', asc)` en `lib/queries/albums.ts`) venía ordenada por número ascendente, así que devolvía 0..999 y **descartaba en silencio la fila 1000** (la más alta). Secuencia del bug: (1) la carga masiva calcula `freeNumbers` client-side (`numberStart..total-1`, NO de la query capada), así que sí insertó el 1000 en la DB; (2) al recargar, el cliente solo veía 0..999 y mostraba el slot del 1000 como vacío ("+"); (3) al tocarlo, mandaba `number=1000` a `fn_add_sticker` → duplicate porque 1000 ya existía. El especial es el ÚNICO álbum que supera 1000 filas (cap real 1001, constraint en 0041), por eso nadie más lo pegó. Rompía por igual pager/`buildPages`, matches, apertura de sobres y colección del jugador para ese álbum, no solo la carga.

**Fix (0045):** `alter role authenticator set pgrst.db_max_rows = '2000'` + `notify pgrst, 'reload config'`. Sistémico (sube el tope para TODOS los listados, no parche por query). `supabase/config.toml` alineado a `max_rows = 2000` (ese campo es SOLO local; el hosteado se configura por el GUC del rol). Verificado en remoto: `rolconfig` del `authenticator` incluye `pgrst.db_max_rows=2000`. La figurita 1000 siempre estuvo en la DB — solo era invisible; no hubo que re-subir nada, solo refetch del cache de React Query.

**Lección:** cualquier listado sin `.range()`/paginación queda capado a `max_rows`. Con el cap de figuritas en 1001, 2000 da margen holgado sin exponer payloads grandes. Si en el futuro un álbum pudiera superar 2000 filas, hay que paginar o subir de nuevo el GUC.

#### Sesión 2026-07-06 — Fixes de flujos + economía de sobres + álbum especial + eliminar álbum (migraciones 0037–0042)

1. **FIX CRÍTICO `_send_push` (0037):** `_send_push` y `fn_register_push_token` referenciaban `profiles.user_id` — la columna es `id`. plpgsql NO valida SQL al crear la función, solo al ejecutar: rotos EN SILENCIO desde 0027 todos los flujos que disparan push (unirse a álbum, crear/resolver oferta de trade, cron del daily) — la transacción entera abortaba. Fix: columna correcta + `_send_push` envuelta en `exception when others then null` — **el push es best-effort y NUNCA puede voltear la transacción de negocio del caller**. Lección: cualquier side-effect no esencial dentro de una RPC va con exception handler.
2. **Sobre de apertura real** (`pack/open.tsx`): el sobre era un diseño hardcodeado del handoff ("BESTIARIO"). Ahora muestra imagen/preset de sobre del álbum + nombre real (font escala por largo) + pack_size real.
3. **Unirse a álbum público con botón:** un no-miembro navegando un álbum público veía la vista de jugador rota (welcome banner falso, acciones que fallaban con not_member). Nuevo `useIsMember(albumId)` + CTA flotante "EMPEZÁ TU COLECCIÓN → Unirme" que llama `fn_join_album` con el `share_code` (legible por RLS en públicos, cero backend). Gateados para no-miembros: welcome banner, "Ver cambios posibles", "Ocultar de mi álbum".
4. **Tab Sobres como tablero completo:** badge rojo en la solapa (mobile `tabBarBadge`) y en el DesktopHeader = sobres sin abrir + dailies reclamables. La 0038 sacó el filtro `owner_id <> uid` del bundle (pre-Fase-10): el signal correcto es la MEMBERSHIP — ahora tus propios álbumes jugados como player aparecen. Orden: reclamables primero, countdowns ascendentes. Footer de pack/open sobre la barra del sistema Android (`useSafeAreaInsets`).
5. **Dejar de recibir sobres (0039):** dos vías — `membership.daily_muted` (toggle "Dejar de recibir sobres" junto a "Ocultar", reversible) y automática al COMPLETAR el álbum (`_fn_album_completed`: pegadas >= total). Ambas cortan: claim (P0181/P0182), fila y badge del tab Sobres, y push del cron. El QR sigue funcionando (escanear es deliberado). Sobres ya otorgados se conservan.
6. **Cooldown con margen (0040, ampliado en 0077 y 0078):** helper único `_fn_daily_interval` = **nominal − 3h** (diario 24→21 efectivas, semanal 168→165; en 0040 era −1h, en 0077 −2h). Los configs guardan el nominal — la UI no cambia. Evita que el user de "todos los días a la misma hora" siempre llegue temprano. **Las 4 funciones que calculan disponibilidad lo llaman por nombre, así que cambiar el margen es redefinir SOLO el helper** — ese era el punto de extraerlo.
7. **Álbum especial 0..1000 (0041):** `albums.number_start` (0|1, default 1) — números válidos `start..start+total-1`. Solo el álbum `ecbf4497-e5d7-4732-88a2-75f7b39a2749` tiene start=0 y total=1001 (seteado POR MIGRACIÓN, sin UI a propósito — única excepción). Constraint `stickers.number >= 0`, tope tabla 1001. RPCs (`fn_add_sticker`, `fn_update_album_content`, `fn_swap_sticker_positions`) validan por rango. Cliente: helper `albumNumberStart(album)` + `numberStart` propagado a buildPages/AlbumPager/carga masiva/sticker-new/EditTotal — default 1, cero impacto en álbumes normales.
8. **Eliminar álbum (0042):** `fn_delete_album(album_id, confirm_email)` — triple defensa: modal paso 1 (advertencia de consecuencias + sugerencia de archivar), paso 2 (tipear el email de la cuenta), y el server valida el email contra el JWT (`P0200`). El DELETE cascadea por FKs (stickers → colecciones de jugadores, memberships, packs, ofertas). Link rojo "Eliminar álbum" junto a "Archivar" en la vista owner; post-delete invalida caches y vuelve a Gestionar.

#### Sesión 2026-07-05 (parte 2) — Web desktop + features de edición + avatares desbloqueables (VALIDADO, commiteado)

**Objetivo:** aprovechar el ancho en web escritorio SIN afectar mobile (nativo ni web angosto), + varias mejoras de UX pedidas.

1. **Layout web desktop con ancho real** (`useIsDesktop()` = web && width ≥ 768; en nativo siempre false):
   - **Patrón clave (aprendido en 2 iteraciones):** el cap de ancho va sobre el CONTENIDO, no sobre el ScrollView. Si envolvés el ScrollView, la barra de scroll queda flotando en el borde del cap (mal). Solución: ScrollView full-bleed (todo el ancho) + `contentContainerStyle={[styles.scroll, desktopCap]}` donde `desktopCap = useDesktopCap(n)` (helper nuevo en `lib/use-is-desktop.ts`, devuelve `{maxWidth, width:'100%', alignSelf:'center'}` en desktop, `undefined` en mobile). Los bloques fijos fuera del scroll (ScreenHeader, segmented de matches, intro de admin) se envuelven en `<View style={desktopCap}>` para alinear título con contenido.
   - **Caps por pantalla:** tabs 1080 (alineado con DesktopHeader), álbum owner/user 760, trade 720, admin 960, forms (sticker, album/new) 560, login/join 480.
   - **`DesktopCapped` (componente wrapper)** quedó SOLO para grupos SIN scroll: `(auth)`, `join`, `pack` (este con `backgroundColor={Colors.ink}` full-bleed porque es oscuro). El root layout `_layout.tsx` ya NO capea a 480 (se sacó el `bodyDesktop`).
   - **Grids en las tabs** (mobile sigue lista vertical): Home "Donde jugás"/"Completados" y Gestionar en ~3 col; Sobres y Cambios en 2 col. Perfil = form capeado 560. Los CTA flotantes de la vista jugador (`position:absolute`) se centran en desktop con `floatDesktop` (maxWidth 760 - padding, marginHorizontal 'auto').
   - **Fix bug pager:** `album-pager.tsx` medía el ancho con `useWindowDimensions` (ancho de VENTANA) → la hoja desbordaba el cap en desktop. Ahora mide su contenedor con `onLayout`. En mobile la cuenta da idéntica, sin cambio visual.

2. **Feedback en carga masiva** (`bulk-sticker-upload-modal.tsx`): el resumen final usaba `Alert.alert` que **es NO-OP en react-native-web** (regla general: Alert.alert no existe en web). Ahora el resumen (check verde / carga parcial + botón "Listo") se muestra DENTRO del modal. "Detener" en web frena directo (Alert de confirm tampoco existía); en nativo mantiene el confirm.

3. **Calidad de imágenes:** `SIZES` en `uploads.ts` — thumbs subidos a 512 (sticker 300→512, cover/pack 400→512; avatar ya estaba 512). Además `ImageUploadCard` renderiza el preview a ancho completo (~700px desktop) donde el thumb se pixelaba → ahora recibe `largeKey` y usa la versión grande. **Las imágenes ya subidas mantienen su thumb viejo hasta re-subirse.**

4. **Reordenar figuritas** (migración 0034 `fn_swap_sticker_positions`, owner+draft, atómico via número temporal por la unique `(album_id,number)`): swap si destino ocupado, move si vacío. UI: modo "Reordenar figuritas" en la grilla del owner (1er tap elige con highlight gold, 2do tap destino). Wrapper `swapStickerPositions` en `stickers.ts`.

5. **Renombrar álbum en draft:** `edit-album-name-modal.tsx` (sobre BottomSheet). El gate ya existía en `fn_update_album_content` (acepta `p_name`, solo draft), no hizo falta backend.

6. **Herramientas de edición unificadas:** los pills (Editar nombre / Editar cantidad / Editar hojas / Reordenar figuritas) van juntos en una fila `toolsRow` debajo del contador "FIGURITAS · X/Y". Draft muestra los 4; published solo "Editar hojas".

7. **Fix texturas de hoja cortadas en web** (`page-texture.tsx`): un `<svg>` sin width/height explícitos en web cae al tamaño intrínseco default (300×150) → la textura cubría solo un parche. Fix: medir con `onLayout` y pasar px exactos al `<Svg>` y `<Rect>` (sin porcentajes). Además ids de `<Pattern>` únicos por textura (`tex-<key>`) porque en web todos los SVG comparten documento y `url(#tex)` repetido podía resolver al pattern de otro SVG.

8. **Avatares desbloqueables via álbum** (migraciones 0035/0036): gimmick — existe un "álbum de avatares" público (`29a1fa90-85b3-48fc-b452-2b7f64bd327b`) con figuritas 1..30 que espejan los 30 presets de avatar. **Mapeo sin columna nueva: `preset_images.sort_order` (kind='avatar') = número de avatar/figurita** (editable desde admin, ordena el picker). Libres para todos: `{1,4,20,22}` (0036 sumó el 20 al set inicial `{1,4,22}` de 0035). El resto se desbloquea al PEGAR la figurita de ese número. `fn_update_avatar` recreada con gate server-side (`avatar_locked_N`, P0180); `fn_my_avatar_unlocks()` devuelve `{album_id, album_name, free[], unlocked[]}` para el picker. Cliente: `useAvatarUnlocks` en `presets.ts`, `usePasteSticker` invalida `['avatars','unlocks']`. **Picker sin spoiler:** los bloqueados NO muestran imagen ni nombre — solo círculo dashed con candado + número `#NN` a conseguir. El ocultamiento es visual (la URL viaja en la respuesta de presets, RLS pública); suficiente para gimmick. La grilla NO se bloquea si los unlocks fallan/tardan (muestra numerados como bloqueados + nota de error).
   - **Pendiente de setup admin:** numerar los 30 presets de avatar (sort_order=número), cargar las 30 figuritas 1-30 al álbum de avatares, publicarlo + marcarlo público.

9. **`PublicAlbumCard`:** el font del nombre escala según largo (≤18 chars→26px, ≤32→21px, más→17px) + 4 líneas máx, para que nombres largos ("Completa y desbloquea todos los avatares") se lean completos.

**Baseline typecheck:** sigue en 22 errores preexistentes (absoluteFillObject ×7, nulls en params RPC, router.push tipado). Tras cada migración con RPC nueva aparece 1 error transitorio hasta regenerar tipos (`supabase gen types typescript --linked | Out-File -Encoding utf8 src/lib/database.types.ts` — OJO `Out-File -Encoding utf8`, NO `>` que mete BOM UTF-16).

#### Sesión 2026-07-04/05 — Refactor dedup + DB + robustez (VALIDADO, commiteado)

Salió de una revisión general del proyecto buscando duplicación, optimizaciones de DB y robustez. Tres tandas:

1. **Deduplicación (sección 1, VALIDADO)**:
   - `components/bottom-sheet.tsx`: componente base de TODOS los modales (Modal + backdrop + sheet + handle + título). Props: `maxHeight`, `footer` (acciones sticky fuera del scroll — preserva el fix del modal de economía), `avoidKeyboard: 'both' | 'ios'`, `dismissable`, `onRequestClose`. Exporta `sheetStyles` (label/hint/error/actions). Los 10 modales migrados. **Modales nuevos: usar BottomSheet, no copiar el esqueleto.**
   - `lib/edge.ts`: `callEdgeFunction(name, body, { timeoutMs })` — único wrapper para llamar Edge Functions (token + headers + parseo + error `{ error: string }`). Reemplazó 5 fetch duplicados en packs/qr/uploads.
   - `parseDailyStatus()` en `lib/queries/daily.ts`: único parser del daily crudo de las RPCs.
   - Edge Functions: boilerplate a `_shared/http.ts` (CORS, jsonOk/jsonError, userClient/adminClient/getCallerId) y `_shared/r2.ts` (putToR2, base64ToBytes). **Fix colateral**: el CORS de `redeem_qr` no permitía el header `apikey` → el preflight fallaba en web.
   - **Bug fix**: `album-owner-view.tsx` usaba `enableQrForAlbum` sin importarlo (ReferenceError al tocar "Activar QR").
2. **DB (sección 2, VALIDADO)**:
   - Migración 0033: índice `user_album_membership(album_id)` (la PK `(user_id, album_id)` no servía para búsquedas por álbum: inventario de matches, member_count admin) + `fn_album_matches` con cap de 5 pares por contraparte vía `row_number()` (antes generaba el producto cartesiano faltantes×repes por usuario antes del limit).
   - `useMyOffers`: 4 round trips → 1 con embedded resources de PostgREST (hints de FK `trade_offers_*_fkey`; nombres verificables en `database.types.ts` → `Relationships`).
   - `useIsAdmin` ya no consulta la DB: deriva `is_admin` del `ProfileProvider`.
3. **Robustez (sección 3, pendiente de validación)**:
   - Dead code eliminado: `usePublicAlbums`, `useMyMemberAlbums`, keys `qk.albums.member/public`, `qk.trades.offers`, `qk.admin.isAdmin`. Las invalidaciones que apuntaban a `albums.public` ahora invalidan `['home-bundle']` (fix: marcar público desde admin no refrescaba el carrusel del Home).
   - 9 queries de lectura que silenciaban `error` ahora hacen `if (error) throw toAppError(error)` — patrón obligatorio para queries nuevas.
   - Pull-to-refresh: los hooks exponen `isRefetching` y las 5 pantallas con RefreshControl lo usan (antes `isLoading`, el spinner se cortaba al instante).
   - `query-client.ts` cablea `focusManager` a `AppState` (solo nativo): `refetchOnWindowFocus` ahora funciona al volver de background. Los `useFocusEffect` por pantalla siguen (cubren navegación interna).
   - `console.log` de debugging eliminados de `uploads.ts`.
   - Baseline de typecheck: 22 errores preexistentes (mayoría `absoluteFillObject`→`absoluteFill` y nulls en params de RPC) — no introducidos por el refactor, quedan como limpieza opcional.

#### Sesión 2026-06-26 (VALIDADO)

1. **Navegación reorganizada**:
   - Tab bar: INICIO → GESTIONAR → QR → SOBRES → CAMBIOS. Perfil sacado de la barra (`href: null`), accesible via `/profile`.
   - `HeaderAvatar` (`components/header-avatar.tsx`) nuevo: Pressable<Avatar> que va a `/profile`, montado en cada tab arriba a la derecha.
   - Tab QR no navega: usa `listeners.tabPress` con `e.preventDefault()` y abre `QrTabModal` con opciones Escanear / Mostrar QR (chooser de álbum si tenés varios con QR habilitado).
   - Tab ÁLBUM → "Gestionar" (`app/(tabs)/album.tsx` reescrito): lista vertical de owned + botón "Crear álbum nuevo". Home sacó la sección "Tus álbumes" (vive solo en Gestionar) pero mantiene el botón crear.

2. **Avatares custom desde admin presets**:
   - Migración 0018: `'avatar'` sumado al CHECK de `preset_images.kind`, columna `profiles.avatar_thumb_key`, RPC `fn_update_avatar(p_thumb_key)` que valida que la key pertenezca a un preset activo de kind `avatar` (evita inyección de keys arbitrarias).
   - Edge Function `upload_preset_image` acepta `kind='avatar'` (1:1).
   - `app/admin/presets.tsx` tiene tercera sección "Avatares (1:1)".
   - `components/avatar-picker-modal.tsx` (modal exclusivo, no muestra gradientes, primera opción "Por defecto" = iniciales+color hash).
   - `components/avatar.tsx` extendido con `imageKey` opcional (renderiza Image circular si está, sino fallback a iniciales). `HeaderAvatar` lo consume.
   - Decisión: los users NO suben sus fotos — moderación / contenido inadecuado. Eligen de la galería curada por admin.

3. **ProfileProvider global** (`lib/queries/profile.ts` refactor): `useMyProfile` ahora consume un Context montado en `_layout.tsx` root. Antes cada tab tenía su propio state local del profile y los updates (avatar/nombre) no se propagaban entre tabs hasta refetch manual. Un único fetch alimenta a todos los `HeaderAvatar` + Profile screen.

4. **QR cooldown con timestamp legible**:
   - Migración 0019: el `raise exception 'qr_on_cooldown_until_%'` ahora formatea con `to_char(... at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')` para emitir ISO. Antes era formato Postgres default que Hermes no parseaba.
   - `errors.ts` detecta `qr_on_cooldown` y parsea el timestamp ISO, devolviendo copy específico: "Volvé hoy a las HH:MM" / "Volvé mañana a las HH:MM" / "Volvé el DD/MM a las HH:MM".
   - `parsePgTimestamp` helper que normaliza formatos legacy (offset `+00` → `+00:00`, espacio → `T`, etc.).

5. **Tap-to-copy del share_code**: el card del código ahora es `Pressable`. Tap → `Clipboard.setStringAsync(album.share_code)` + feedback temporal "¡COPIADO!" (2s). Requirió `npx expo install expo-clipboard` + **rebuild EAS** (módulo nativo).

6. **Carga masiva de figuritas** (`components/bulk-sticker-upload-modal.tsx`): `allowsMultipleSelection: true` en ImagePicker, asignación secuencial a próximos números libres, name auto `#NN`, rarity default `common`, upload secuencial con progress bar + "Detener" entre items + resumen final. Botón "Carga masiva" en empty state y debajo de "Cargar otra".

7. **Slot vacío de figurita con `+`** en draft: `StickerCellEmpty` ya soportaba `showPlus`, faltaba pasar `showPlus={isDraft}` en la grilla activa del owner. Tap → `/sticker/new?albumId=...&number={n}` con número preseleccionado.

8. **Editor de economía** (`components/edit-economy-modal.tsx`):
   - Modal con tres modos: A (solo sobre diario), B (solo QR), C (ambos). B y C con badge PRO disabled si free.
   - Frecuencia daily diaria/semanal (semanal PRO-only) con chips. Stepper cantidad de sobres (free: 1 fijo, pro: 1–10).
   - Pack size chips 1/3/5/7/10 — libre para todos. (`open_pack/index.ts` con `PACK_SIZE_MIN = 1`, antes era 3).
   - Card "Cómo se consiguen las figuritas" prominente (border gold + shadow + icono Feather; rojo+icono alert si no configurado) que abre el modal. También item del checklist con hint en línea aparte.
   - Sumó sección a `pack_config` que ya existía; sin migración.
   - Fix del scroll del modal: SafeAreaView ya no envuelve todo, ScrollView con `flexShrink: 1` + actions sticky abajo. Antes el botón Guardar quedaba fuera del viewport.

9. **Checklist con label arriba + hint abajo** (`components/checklist.tsx`): cada item ahora apila label + hint en columna `flex:1` al lado del bullet. Hint queda verde si done. Antes el hint colateral se cortaba.

10. **`ScreenHeader` slot derecho variable**: era `width: 40` fijo y cortaba badges. Nuevo style `sideRight: { minWidth: 40 }` permite expandir al contenido.

11. **Avatar pixelado fix**: `SIZES.avatar` subió de 160/480 a 512/1024 en `lib/queries/uploads.ts`. Los avatars existentes hay que re-subirlos desde admin para tomar el nuevo tamaño.

12. **Teclado tapa input ("Te pasaron un código")**:
    - `Keyboard.addListener` en `(tabs)/index.tsx` para padding dinámico del ScrollView según altura del teclado.
    - `JoinCodeInput` expone `onInputFocus` → home dispara `scrollToEnd` con timeout 350ms post-focus.
    - KeyboardAvoidingView + `keyboardShouldPersistTaps="handled"`.

13. **Page pager 3×4 con efecto de hoja** (`components/album-pager.tsx`):
    - **Intento 1** (FlatList horizontal con tilt sutil): no convenció, "no parece hoja real".
    - **Intento 2** (lib `react-native-page-flipper`): falla en runtime — la lib es de 2 años atrás, usa peer dep antiguo de `expo-linear-gradient` (~11.x) + `react-native-linear-gradient` (módulo nativo) + APIs viejas de Reanimated 2/3 incompatibles con Reanimated 4. Quedó `react-native-linear-gradient` instalado como dead code (rebuild ya hecho).
    - **Intento 3** (custom con PanGestureHandler + Reanimated, layered approach): página activa rotaba ±180° con backface hidden, prev/next debajo con opacity. Tirón visible al hacer commit (setCurrentPage en JS thread vs progress=0 en UI thread no atómicos).
    - **Solución final — carousel approach**: una sola `position: SharedValue<number>` fraccionaria que crece sin reset. Cada página `position: absolute, left: idx * pageWidth`, transform `translateX = -position * pageWidth + idx * pageWidth`. RotateY ±25° + opacity según `idx - position`. Solo se renderean páginas a distancia ≤1 del current (perf OK). Velocidad alta completa el flip aunque el dedo no haya cruzado la mitad.
    - Necesitó `GestureHandlerRootView` en el root `_layout.tsx`.

14. **Color de hoja editable + layouts por hoja**:
    - Migraciones 0020 + 0021: `albums.page_bg_color text default 'white'` + `albums.page_overrides jsonb default '[]'` + RPC `fn_update_album_pages(album_id, bg_color, overrides)` editable en draft y published. 0021 cambió el default de `'paper'` (igual al body cream) a `'white'` para que se distinga visualmente + migró las filas existentes.
    - `lib/page-config.ts`: paleta de 9 colores (blanco, paper, crema, ocre, menta, cielo, lavanda, rosa, pizarra) + 5 layouts (3×4 default, 2×3, 3×3, 2×4, 4×4). Helpers `buildPages()`, `resolveColor`, `resolveLayout`, `updateAlbumPages`.
    - `components/edit-pages-modal.tsx`: modo principal con paleta + lista de hojas con preview chica, tap → editor de página individual (color con opción "Default" para volver + layout chips con preview).
    - `AlbumPager` recibe `pageBgColor` + `pageOverrides`. Cada hoja resuelve su color y layout.
    - **Hoja con tamaño FIJO**: `pageHeight` calculado del layout default 3×4 y respetado por TODOS los layouts. Las celdas se ajustan al espacio (4×4 más chicas, 2×3 más grandes) pero la hoja en sí mantiene tamaño en pantalla.
    - **Slot del cell con `aspectRatio` nativo** (en vez de `width × height` explícito): evita que el `aspectRatio: 0.82` interno del `StickerCell` pelee con dimensiones forzadas y desborde. + `SAFETY_MARGIN: 4` en el cálculo para evitar que floating-point + gap pierdan la última columna del wrap (era el bug por el que solo 2×3 funcionaba sin perder cells).

#### Sesión 2026-06-25 (VALIDADO)

1. **QR de sobres completo**: tipo `qr` en `pack_config`, Edge Function `generate_qr` (HMAC con `qr_secret` de la columna restringida), Edge Function `redeem_qr` existente + UI owner (`QrPosterModal`) + UI user (`pack/scan.tsx` con `expo-camera`). Pro-only enforced server-side.
2. **Fix bug `get_random_bytes`** (migración 0016): pgcrypto vive en schema `extensions` en Supabase managed, no en `public`. Agregado `set search_path = public, extensions` a `fn_update_album_economy` y `fn_rotate_qr_secret`.
3. **Admin ve TODOS los álbumes** (migración 0016): renombrada RPC a `fn_admin_list_albums` que devuelve también drafts/pausados con status. Toggle público sigue deshabilitado para non-published (lo enforza también el RPC `fn_set_album_public`).
4. **KeyboardAvoidingView** en login + edit-name-modal + edit-total-modal. Patrón estándar para cualquier modal/screen con TextInput.
5. **Landing dividido**: "Mis álbumes" pasó a dos sub-secciones, "Donde jugás" (member) y "Tus álbumes" (owner). Owner ve `stickers_loaded`, member ve `my_pasted_count`.
6. **Admin custom presets de imágenes** (migración 0017 + Edge Function `upload_preset_image`):
   - Tabla `preset_images` (kind cover/pack, name, sort_order, active, R2 keys) con RLS select-when-active.
   - 4 RPCs SECURITY DEFINER con check `is_admin`: list, create, update, delete.
   - Pantalla `app/admin/presets.tsx` con secciones cover (4:5) / pack (3:4), upload + toggle activo + borrar + rename via modal.
   - `PresetPickerModal` ahora muestra gradientes + imágenes admin del kind. Cuando el owner elige una imagen admin, **las keys R2 reales se copian al álbum** (no se referencia el preset por id) — así si admin desactiva/borra el preset, los álbumes que lo usaron siguen renderizando sin lookups en runtime.
7. **Display name unique + edit** (migración 0015): unique constraint + RPC `fn_update_display_name` + modal en perfil.
8. **Refactor a `components/` de los thin-router bifurcadores**: `_owner-view.tsx`, `_user-view.tsx`, `_edit-mode.tsx`, `_view-mode.tsx` movidos fuera de `app/` porque expo-router los descubría como rutas. Imports en thin routers ajustados.

#### Pendiente histórico (NO esta sesión, queda como estaba)

1. **Refactor del detalle de álbum** — `app/album/[id].tsx` pasó de 813 líneas a 64 (thin router). La lógica vive en `_owner-view.tsx` (460) y `_user-view.tsx` (334). `_user-view` ahora tiene `useFocusEffect` que refetcha collection + packs + daily al recuperar foco — **fix de bug**: antes los datos quedaban viejos al volver de `/pack/open`.
2. **RPC batch `fn_my_daily_status(uuid[])`** (migración 0012) + hook `useMyDailyStatusBatch` en `lib/queries/daily.ts`. `DailyAlbumRow` ahora recibe `status` por prop. Tab Sobres pasó de N+1 (2 queries × N álbumes) a 1 query batch.
3. **Optimizaciones menores:** `lib/use-now.ts` (singleton de Date.now tickeando cada segundo, todos los `Countdown` lo usan en vez de crear su propio interval), `Avatar` con `useMemo` para hash+initials, `Colors.greenLight` agregado al theme reemplazando hardcodes en `TradeOfferCard` y `trade/new.tsx`.
4. **Panel admin (pantalla 11):** migración 0013 con `fn_admin_list_published_albums()` (SECURITY DEFINER + chequea is_admin) + `lib/queries/admin.ts` (`useIsAdmin`, `useAdminAlbums`, `setAlbumPublic`) + `app/admin/index.tsx` con lista + Switch nativo + optimistic update. Acceso desde Perfil con link "Panel admin" + icono shield (solo visible si is_admin).
5. **Pantalla 03 figurita grande con foil:** `app/sticker/[id].tsx` pasó a thin router. La lógica de edición vive en `_edit-mode.tsx` (renombrado), la vista grande en `_view-mode.tsx` nuevo. Carta foil 240×CARD_H con bob vertical sutil (todas las rarezas) + sheen lineal animado (solo legendarias). Badges de estado (pegada/sin pegar/falta + counter de repes). Botón "Proponer cambio" → `/trade/matches`. Tap en celda pegada del `_user-view` ahora abre esta vista.

### Lo que quedó pendiente o a medias

- **Paywall + Confirmación Pro (pantallas 12/13)**: ni RevenueCat real conectado ni screens. El secret de webhook es placeholder.
- **Vista figurita grande — foil `conic-gradient` del handoff**: DECISIÓN 2026-07-03: se descarta. RN no soporta `conic-gradient` ni `mix-blend-mode` nativos y emular con LinearGradients apilados no valía el trabajo para el resultado. Nos quedamos con el sheen lineal actual + bob vertical, que es aceptable para MVP.

### Decisiones técnicas tomadas

#### Sesiones anteriores

1. **Upload de imágenes 100% client-side** con `expo-image-manipulator` + Edge Function como proxy R2 trivial. Razón: `npm:sharp` en Deno Edge tira `WORKER_RESOURCE_LIMIT` por cold start largo del binario nativo.
2. **R2 con `aws4fetch`, no `@aws-sdk/client-s3`**: el SDK npm queda colgado >150s antes de fallar.
3. **Keys, no URLs, en la DB**: backend guarda paths relativos; cliente arma URL con `r2Url(key)`.
4. **Plantillas de fondo via convención `preset:<id>`** en el mismo campo `cover_thumb_key`. Cliente detecta el prefijo y renderiza `expo-linear-gradient` local.
5. **`Tabs` clásico (no NativeTabs)** con `@expo/vector-icons` (Feather).
6. **Magic link callback**: dos hooks separados (`useDeepLinkAuth`, `useJoinDeepLink`).
7. **Hanken Grotesque → Manrope** (el paquete `@expo-google-fonts/hanken-grotesque` no existe).
8. **`web.output: "single"`** (no static) porque AsyncStorage no funciona en SSR.
9. **Detalle del álbum bifurcado** en runtime (owner vs user, misma ruta).
10. **Estado `to_paste` explícito en grilla**: figuritas recibidas entran con `pasted=false`, se ven con borde gold + badge "PEGAR" + tap pega.
11. **Publicado = inmutable + irreversible**: regla del mundo físico.
12. **`SUPABASE_URL`/`SUPABASE_ANON_KEY`** se inyectan automáticamente en Edge Functions.
13. **JWT del caller en Edge Functions** para que `auth.uid()` funcione en RPCs `SECURITY DEFINER`.
14. **Migración 0009 `revoke select(qr_secret)`**: column-level security.
15. **`fn_album_progress(uuid[])`** batch para el Landing (owner ve `stickers_loaded`, user ve `my_pasted_count`).
16. **El owner NO juega su propio álbum**: `fn_join_album` lo rechaza.

#### Nuevas en esta sesión

17. **Split de pantallas grandes en thin router + named-export views**: `app/album/[id].tsx` y `app/sticker/[id].tsx` son thin routers (~60 líneas cada uno) que cargan data básica y bifurcan a `_owner-view`/`_user-view` o `_edit-mode`/`_view-mode`. Los archivos `_*` son ignorados por expo-router como rutas. Patrón a repetir si una pantalla crece >300 líneas o tiene 2 modos claros.
18. **NO cancel-on-unmount en hooks de queries**: React 19 (que viene con SDK 56) silencia los warnings de setState en componentes desmontados. El "memory leak" era teórico, no real. Decisión: mantener código sin tracker de `mounted` por legibilidad.
19. **`useNow()` singleton** en `lib/use-now.ts`: cualquier número de `Countdown` montados comparten un único `setInterval` global. Evita N timers en pantallas con varios countdowns simultáneos (tab Sobres con N álbumes en cooldown).
20. **RPC batch para evitar N+1**: cuando un componente lista varios items y cada uno necesita data adicional (status del daily, progreso, etc.), preferir una RPC que reciba `uuid[]` y devuelva todo en un query (ver `fn_album_progress`, `fn_my_daily_status`). El hook batch en cliente devuelve un Map.
21. **Pantalla 03 (figurita grande) sin `conic-gradient` ni `mix-blend-mode`**: RN no soporta nativo. Limitado a sheen lineal (LinearGradient transparente→blanco-alpha→transparente rotado 18° atravesando con `withTiming` lineal en loop) + bob vertical (sine). Aceptable en MVP.
22. **Admin RPC con SECURITY DEFINER y check explícito de `is_admin`**: la lista de álbumes del panel admin bypasa RLS para mostrar TODOS los published (incluidos privados). El check de admin va en la RPC.

#### Sesión 2026-06-26

23. **State global vía Context para profile**: cada tab tenía su propio `useState(profile)` y los updates (avatar, nombre) no se propagaban entre tabs. Solución: `ProfileProvider` en `_layout.tsx` root + `useMyProfile()` que consume el contexto. Un solo fetch, un solo state, todos los consumers se re-renderean automáticamente al `refetch()`. Patrón a repetir para data global compartida (pro status, admin flag, etc.) si surgen casos similares.
24. **Tap intercept en tab no-navegable** (tab QR): `Tabs.Screen` con `listeners.tabPress: (e) => { e.preventDefault(); setVisible(true); }` para abrir modal sin navegar. Hace falta una ruta dummy (`(tabs)/qr.tsx` vacía) para que expo-router la registre.
25. **Profile fuera de tab bar**: `<Tabs.Screen name="profile" options={{ href: null }} />` oculta la tab del bar pero mantiene la ruta accesible. Patrón para tabs que no van abajo (acceso por avatar arriba).
26. **Page-flipping en RN sin libs nativas**: el approach **carousel con una sola posición fraccionaria** que crece sin reset es el más robusto. El layered approach (active layer separada con reset progress + setCurrentPage en commit) tiene un tirón inevitable porque JS thread y UI thread no son atómicos. En el carousel, `position` está siempre en UI thread, `setCurrentPage` solo actualiza el counter visual y no afecta el render. Para evitar pop-in al cruzar, renderear ±1 del current (no solo el activo).
27. **Slot del pager con `aspectRatio` nativo en vez de `width × height` explícito**: cuando un cell interno (StickerCell) tiene su propio `aspectRatio`, pelea con dimensiones forzadas del padre y desborda. Pasarle `{ width: cellW, aspectRatio: aspect }` al slot deja que Yoga calcule la altura sin conflicto. + `SAFETY_MARGIN: 4` para que floating-point + flex-wrap no pierdan la última columna en layouts ajustados al pixel.
28. **Color/layout keys (no hex/dims) en DB**: `page_bg_color: 'mint'` y `layout: '3x4'` se guardan como strings cortas. El cliente resuelve a hex y dimensions. Si en el futuro cambiamos el hex, los álbumes existentes se actualizan automáticamente sin migración. Hacemos lo mismo con presets de imágenes (key 'cover'/'pack'/'avatar').
29. **Default value matters**: `page_bg_color default 'paper'` (que resolvía al mismo #FBF3E2 del body) era invisible. Cambiamos a `'white'` para que la hoja se distinga del fondo + sumamos border + shadow al rendering. Cuando creás una columna con default, asegurate de que el default produzca un resultado VISIBLE/útil para el user.
30. **Carga masiva**: `allowsMultipleSelection: true` + `selectionLimit: N` del ImagePicker permite picker múltiple nativo en una pasada. Upload secuencial (no paralelo) para no saturar la Edge Function. Cancel entre items con `useRef` (un state quedaría capturado en el closure del loop).

#### Sesión 2026-07-05 (parte 2)

31. **`Alert.alert` es NO-OP en react-native-web**: cualquier feedback (resumen, confirm, error) que dependa de Alert desaparece en web. Regla: para feedback que deba verse en web, renderizar UI in-place (estado del modal, texto inline) o gatear con `Platform.OS === 'web'`. Aplicado en bulk upload y en el modo reordenar (errores inline, no Alert).
32. **Cap de ancho desktop sobre el CONTENIDO, no el ScrollView**: envolver el ScrollView deja la barra de scroll flotando en el borde del cap. Patrón correcto: ScrollView full-bleed + `contentContainerStyle={[base, useDesktopCap(n)]}` y bloques fijos externos en `<View style={desktopCap}>`. `useDesktopCap` devuelve undefined en mobile (cero impacto). `DesktopCapped` (wrapper de grupo) solo sirve para grupos sin scroll.
33. **Medir contenedores con `onLayout`, no `useWindowDimensions`, cuando hay caps de ancho**: window width rompe cualquier layout capeado en desktop (pasó con `album-pager` y con `page-texture`). Medir el contenedor real. En mobile la cuenta da idéntica.
34. **SVG en web necesita width/height explícitos en px**: un `<svg>`/`<rect>` con porcentajes o sin tamaño cae al intrínseco default (300×150). En native el layout lo resuelve, en web no. Medir con onLayout y pasar px. Además `<Pattern id>` debe ser único por instancia (todos los SVG comparten el documento HTML; `url(#id)` repetido resuelve al primero montado).
35. **Desbloqueables mapeados con columna existente**: los avatares desbloqueables reusan `preset_images.sort_order` como número de figurita en vez de sumar una columna FK. Menos migración, y el campo ya era editable + servía para ordenar. El gate va server-side en la RPC de escritura (`fn_update_avatar`), el estado para la UI en una RPC de lectura (`fn_my_avatar_unlocks`). Ocultar imágenes "sin spoiler" en el cliente es visual, no seguro (RLS pública deja viajar las URLs) — aceptable para gimmick.

### Próximo paso concreto

Con la base sólida, lo que queda del MVP user-facing es **Paywall + RevenueCat real**. Pasos:
- Conectar RevenueCat SDK real (`react-native-purchases`), config de productos en App Store / Play Store sandbox.
- Reemplazar el secret placeholder del webhook por uno real, validar firma.
- Pantallas 12 (paywall) + 13 (confirmación pro) del handoff.
- Test end-to-end con sandbox: comprar → webhook → `subscriptions` row → `useIsPro()` true.

**Setup admin del álbum de avatares:** ✅ COMPLETADO (confirmado 2026-07-19): presets numerados, figuritas cargadas, álbum publicado y público — el picker muestra desbloqueos funcionando.

**Pendientes de lanzamiento (además de pagos):**
- **AdMob productivo**: cuenta AdMob + App ID/ad unit reales en los 2 `TODO(admob)` + app-ads.txt + consentimiento UMP si hay usuarios UE + publicar en Play Store (AdMob verifica contra la ficha). Runbook paso a paso en DOCS.html §5. NUNCA tocar ads reales en dispositivos propios.
- **SMTP custom (Brevo)**: ✅ CONFIGURADO Y FUNCIONANDO (2026-07-19). Rate limit de emails en 100/h. GOTCHA: el username SMTP NO es el email de la cuenta — Brevo genera un login tipo `xxxx@smtp-brevo.com` (visible en SMTP y API → "Iniciar sesión"); usar el email de cuenta da 500 "Error sending magic link email". Runbook completo en DOCS.html §12.
- **Android App Links** (cuando haya dominio definitivo): `assetlinks.json` + intent filter para que el link de invitación https abra la app nativa si está instalada.
- Quitar el cast `as any` de `router.push('/admin/stats')` y `('/admin/cleanup')` cuando expo-router regenere los typed routes (próximo `expo start`).

**Limpieza técnica pendiente:**
- **Imágenes huérfanas en R2**: ✅ RESUELTO 2026-07-19 — Edge Function `gc_orphan_images` (list completo + diff vs keys vivas de DB + delete, dry-run default, margen 24h) + pantalla Panel admin → "Limpieza de imágenes". Correrla cada tanto manualmente; si algún día se quiere automática, cron que la invoque.
- `runOnJS` de Reanimated 4 emite warnings de deprecation. Funciona, no hay drop-in replacement obvio. Esperar Reanimated 5 o revisar al refactor.
- Typecheck: baseline limpio (0 errores) desde 2026-07-13.

### Operativas

- Si una migración futura cambia signature de RPCs ya granted, recordar `grant execute` al final.
- Después de cualquier cambio a Edge Functions: `supabase functions deploy <name>`.
- Después de migraciones que toquen tablas: regenerar tipos (`supabase gen types ... | Out-File -Encoding utf8 ...`).
- Para validar flujos de intercambios o joining, Nico necesita 2 cuentas — la más simple es cerrar sesión y registrarse con otro mail desde el dev build.
- **⚠️ Grants por columna en `profiles` y `albums` (desde 0066):** estas dos tablas YA NO tienen grant de SELECT a nivel tabla para anon/authenticated (se hizo así para ocultar `push_token` y `qr_secret`). **Toda columna nueva que se agregue a `profiles` o `albums` necesita, en la MISMA migración: `grant select (nueva_col) on <tabla> to anon, authenticated;`** — si no, queda invisible para el cliente (PostgREST `select=*` la omite en silencio, mismo tipo de footgun que el `max_rows` de la 0045). Column-level security se hace SIEMPRE con revoke-tabla + grant-columnas, NUNCA con `revoke select (col)` suelto (no pisa el grant de tabla — así fallaron 0009 y 0064).
- **Column-level security con `has_column_privilege`:** para verificar en remoto usar el **SQL Editor del dashboard** (`supabase db query` en la CLI v2.107 apunta a la LOCAL/Docker). Ej: `select has_column_privilege('authenticated','albums','qr_secret','select');` → debe dar `false`.
- **Verificar que una env `EXPO_PUBLIC_*` quedó en el bundle web:** `grep -rl "<valor>" dist/` después de `build:web`. Metro cachea y puede servir un bundle viejo ante cambios de `.env` — por eso `build:web` usa `--clear`.
- **Activar/desactivar hCaptcha:** el toggle vive en Supabase → Authentication → Attack Protection (con el secret de la cuenta hCaptcha). Al activarlo se exige token YA en todos los OTP. Orden seguro: primero deployar cliente con `EXPO_PUBLIC_HCAPTCHA_SITE_KEY` (web + rebuild EAS), DESPUÉS activar el toggle. Para desactivar: apagar el toggle primero, después sacar la site key. Google OAuth no lleva captcha.
