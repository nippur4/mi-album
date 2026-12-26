// Botón "Compartir álbum": abre el menú de compartir del sistema con el link y
// el código. Lo usan la vista del owner y la del jugador. En navegadores sin
// menú de compartir copia la invitación (antes fallaba en silencio).

import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Share, type StyleProp, type ViewStyle } from 'react-native';

import { Button } from '@/components/button';
import { Alert } from '@/lib/alert';
import { joinLinkFor } from '@/lib/queries/albums';

interface Props {
  album: { name: string; share_code: string };
  variant?: 'outline';
  // Textos cortos, para cuando comparte la fila con otro botón.
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function ShareAlbumButton({ album, variant, compact, style }: Props) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(t);
  }, [copied]);

  async function onShare() {
    // Link https: los custom schemes no se vuelven clickeables en WhatsApp etc.
    const message =
      `¡Sumate al álbum "${album.name}" en Mi Álbum de Figuritas!\n\n` +
      `${joinLinkFor(album.share_code)}\n\n` +
      `Código: ${album.share_code}`;
    try {
      await Share.share({ message });
    } catch (err: any) {
      // Cerrar el menú sin elegir nada también rechaza (web): no es un error.
      if (err?.name === 'AbortError') return;
      try {
        await Clipboard.setStringAsync(message);
        setCopied(true);
      } catch {
        Alert.alert('No se pudo compartir', `Pasales este código: ${album.share_code}`);
      }
    }
  }

  const label = compact
    ? copied ? '¡Copiada!' : 'Compartir'
    : copied ? '¡Invitación copiada!' : 'Compartir álbum';

  return (
    <Button
      label={label}
      style={style}
      variant={variant}
      onPress={onShare}
    />
  );
}
