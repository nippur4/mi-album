// Portada web: HTML estático en public/index.html para quien entra a "/" sin
// sesión. El script del <head> de ese archivo decide y marca <html class="app">
// cuando corresponde la app. Los botones navegan a /login con recarga completa,
// así que el valor no cambia durante la vida de la página.

import { Platform } from 'react-native';

export function isLandingVisible(): boolean {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return false;
  return (
    document.getElementById('landing') !== null &&
    !document.documentElement.classList.contains('app')
  );
}
