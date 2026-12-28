// Invitación pendiente: el código de un link /join/<CODE> abierto sin sesión.
// Se guarda antes de mandar al login y se usa al entrar, así un jugador nuevo
// termina en el álbum al que lo invitaron y no en un Inicio vacío.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const KEY = 'mi-album-pending-join';
const MAX_AGE_MS = 24 * 60 * 60_000;
const CODE_RE = /^[A-Z0-9]+$/;

// '/join/abc123' → 'ABC123'. null si la ruta no es una invitación.
export function joinCodeFromPath(pathname: string): string | null {
  const code = pathname.match(/^\/join\/([^/]+)\/?$/)?.[1].toUpperCase();
  return code && CODE_RE.test(code) ? code : null;
}

// Ninguna de estas funciones lanza: si el storage falla se pierde la
// invitación, pero nunca se traba el login.
export async function savePendingJoin(code: string): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
  } catch {}
}

// Lee sin borrar (el aviso del login).
export async function peekPendingJoin(): Promise<string | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const { code, at } = JSON.parse(raw);
    if (typeof code !== 'string' || !CODE_RE.test(code)) return null;
    return Date.now() - at < MAX_AGE_MS ? code : null;
  } catch {
    return null;
  }
}

// Lee y borra. En web, el link del mail abre otra pestaña y la del login (que
// queda de fondo) también recibe la sesión: solo la visible usa la invitación.
export async function takePendingJoin(): Promise<string | null> {
  if (Platform.OS === 'web' && document.visibilityState === 'hidden') return null;
  const code = await peekPendingJoin();
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {}
  return code;
}
