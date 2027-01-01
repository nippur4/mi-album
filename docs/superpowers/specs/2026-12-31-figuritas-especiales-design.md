# Figuritas especiales por QR y probabilidad real

Estado: aprobado por Nico el 2026-12-31.

## Qué se busca

1. Que la probabilidad que se ve al elegir una rareza sea la real del sorteo.
2. Que un creador Pro pueda tener figuritas que solo salen en sobres especiales, entregados con un QR propio, y pueda pasarlas más adelante a los sobres comunes.

## Decisiones de Nico

- Función solo para Pro. Se activa al usar figuritas y sobres especiales.
- El QR especial es distinto del QR actual. Entrega un sobre donde solo pueden tocar especiales.
- Las especiales tienen rareza, como cualquier otra.
- Se pueden intercambiar entre jugadores.
- Con el álbum publicado, lo especial solo puede pasar a normal, nunca al revés.
- Al pasar a normal cambia **solo la forma de obtenerla**: no cambian la figurita, el número, la rareza ni las copias que ya tengan los jugadores.

- Se liberan **todas juntas**: el QR especial se apaga y los sobres especiales sin abrir pasan a ser normales.
- El creador elige cuántas figuritas trae el sobre especial: 1 (por defecto), 3 o 5.

## Valores propuestos en el plan

- 1 sobre especial por escaneo, un escaneo cada 24 h. Esa espera es independiente de la del QR común.
- Las especiales cuentan para completar el álbum.
- La configuración del sobre especial queda fija al publicar.
- Si el creador deja de ser Pro, un álbum ya publicado que siga activo conserva sus especiales y su QR, igual que hoy con el QR común. Un borrador con especiales no se puede publicar sin Pro.

## Fuera de alcance

- Un QR por figurita.
- Sumar especiales a un álbum ya publicado.
- Cambiar los pesos de rareza (40/25/18/12).
- Marcar especiales durante la carga masiva: entran como normales y se marcan después, al editarlas.

## Alternativas consideradas

| Forma | Resultado |
|---|---|
| **Marca en la figurita y en el sobre, sobre el sistema actual (elegida)** | Reusa apertura, historial, colección y avisos |
| Usar el mismo QR con otra configuración | Descartada: Nico pidió un QR aparte |
| Sistema de sobres paralelo | Descartada: duplica la apertura y el historial sin sumar nada |
| Liberar de a una | Descartada por Nico: prefirió todas juntas |

## Parte 1: probabilidad real

- `rarity-info-line.tsx` usa hoy porcentajes fijos (50/27/15/8) que no son los del sorteo. Se eliminan.
- El cálculo vive en `lib/pack-probability.ts`, con los pesos de `open_pack`, las figuritas cargadas y el tamaño del sobre. Es exacto para un sorteo **sin repetición dentro del sobre**; las fórmulas actuales suponen repetición.
- Se cuenta la figurita que se está creando o editando con la rareza elegida, así el número cambia al tocar otra rareza.
- Se muestran dos datos, porque son distintos:
  - "Esta figurita: 1 de cada ~66 sobres"
  - "Alguna legendaria: 1 de cada ~33 sobres"
- Con el álbum incompleto se aclara: "Con las 40 de 100 figuritas cargadas hasta ahora".
- La card "Qué esperar en cada sobre" usa el mismo cálculo.
- En la parte 2, las normales se calculan entre normales y las especiales entre especiales.

## Parte 2: figuritas y sobres especiales

### Datos y servidor

- `stickers.qr_only` y `packs.special`, ambas en `false` por defecto.
- `pack_config.special`: activado, figuritas por sobre, sobres por escaneo y espera.
- Fecha del último canje especial en la membresía, separada de la del QR común.
- Marcar y configurar: solo dueño, Pro y borrador. Liberar: solo dueño y publicado, sin exigir Pro. En borrador se desactiva la función, que desmarca todas.
- `fn_update_album_economy` recibe `pack_config` completo desde el cliente. Debe **conservar siempre** la sección `special` guardada: si no, una app vieja la borra al guardar la economía.
- El token del QR suma el tipo de sobre dentro de lo firmado. Un token sin tipo es del QR común, así los QR ya impresos siguen andando.
- El QR especial no exige que el común esté activado, pero crea la clave del álbum si falta.
- `open_pack` filtra: sobre especial, solo especiales; cualquier otro, solo normales.
- Liberar apaga el QR y convierte los sobres sin abrir en la misma transacción.
- Publicar exige al menos una figurita normal y, si lo especial está activado, al menos una especial.

### Creador

- En la economía del álbum: interruptor "Figuritas y sobres especiales" (Pro) y cantidad por sobre.
- Al crear o editar una figurita, con eso activado: "Solo en sobres especiales".
- Las especiales llevan una marca visible en la grilla.
- Botón "Mostrar QR especial", separado del común, con otro título para no confundirlos.
- En el álbum publicado: "Pasar todas a sobres comunes", con confirmación que aclara que no se puede deshacer y que las figuritas y sus rarezas no cambian.

### Jugador

- Hueco de una especial que falta: "Solo por QR". Al liberarla, el texto desaparece.
- Al escanear: aviso de sobre especial y apertura con diseño propio.
- Los sobres especiales sin abrir se distinguen de los comunes.

## Orden de entrega

Cada entrega se prueba y confirma antes de seguir.

1. Probabilidad real (solo cliente).
2. Base y Edge Functions de especiales.
3. Pantallas del creador.
4. Pantallas del jugador.

Las Edge Functions se despliegan antes que el cliente.

## Qué hay que comprobar

- El cálculo coincide con una simulación del sorteo, incluso en álbumes chicos.
- Una especial nunca sale en un sobre común, ni una normal en uno especial.
- Con el álbum publicado no se puede marcar una figurita como especial, ni llamando al servidor directo.
- Liberar conserva rareza y colecciones.
- Los QR comunes ya impresos y la app anterior siguen funcionando.

## A criterio de quien construye

Nombres de funciones, diseño visual del sobre especial dentro del estilo actual y agrupación en la pestaña Sobres.
