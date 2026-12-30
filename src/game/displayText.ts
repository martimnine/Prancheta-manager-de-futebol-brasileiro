/**
 * Utilitário centralizado para higienização na borda de renderização (UI).
 * Converte apenas o caractere "&" usado como conjunção textual para "e",
 * preservando URLs (http/https) e entidades HTML (&amp;, &nbsp;, &#39;, etc.).
 */

const URL_TOKEN_RE = /(https?:\/\/[^\s]+)/g;
const HTML_ENTITY_RE = /(&(?:#\d+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]+);)/g;

export function sanitizeDisplayText(value?: string | null): string {
  if (!value) return '';
  if (!value.includes('&')) return value;

  // Preserva URLs completas intactas (ex.: query params ?a=1&b=2)
  return value
    .split(URL_TOKEN_RE)
    .map((segment, idx) => {
      if (idx % 2 === 1) return segment;
      // Preserva entidades HTML intactas dentro de segmentos textuais
      return segment
        .split(HTML_ENTITY_RE)
        .map((part, pIdx) => {
          if (pIdx % 2 === 1) return part;
          return part.replace(/\s*&\s*/g, ' e ');
        })
        .join('');
    })
    .join('');
}
