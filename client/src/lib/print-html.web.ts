// Imprime un HTML propio desde el browser ("Guardar como PDF").
//
// expo-print NO sirve para esto en web: ignora el `html` y llama a
// window.print(), o sea que imprime la pantalla de la app. Acá el documento va
// en un iframe oculto y se imprime ese.

const FRAME_ID = 'print-html-frame';
// Tope de espera de las imágenes: si alguna se cuelga, imprimimos igual.
const LOAD_TIMEOUT_MS = 60_000;

export async function printHtml(html: string): Promise<void> {
  // Por si el anterior no se limpió (hay browsers que no emiten afterprint).
  document.getElementById(FRAME_ID)?.remove();

  const frame = document.createElement('iframe');
  frame.id = FRAME_ID;
  frame.setAttribute('aria-hidden', 'true');
  // Sin display:none: hay browsers que no maquetan ni imprimen un iframe así.
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';

  // `load` espera también a las imágenes del documento.
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, LOAD_TIMEOUT_MS);
    frame.onload = () => {
      clearTimeout(timer);
      resolve();
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
  });

  const win = frame.contentWindow;
  if (!win) {
    frame.remove();
    throw new Error('No se pudo preparar la impresión.');
  }
  await win.document.fonts?.ready;
  win.addEventListener('afterprint', () => setTimeout(() => frame.remove(), 0));
  win.focus();
  win.print();
}
