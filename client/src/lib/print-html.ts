// Solo web (ver print-html.web.ts). En nativo el PDF lo arma expo-print.
export async function printHtml(_html: string): Promise<void> {
  throw new Error('printHtml solo está disponible en web.');
}
