import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";

/**
 * Schema estricto: default de rehype-sanitize + protocols allowlist explícita.
 * Sin esto, `data:` URIs en `<img src>` pueden colarse (vector XSS vía
 * SVG embebido). Los otros atributos del default ya son seguros (remueve
 * handlers, scripts, iframes, etc.).
 */
const STRICT_SCHEMA = {
  ...defaultSchema,
  protocols: {
    ...defaultSchema.protocols,
    src: ["http", "https"],
    href: ["http", "https", "mailto", "tel"],
  },
};

/**
 * Renderer de markdown seguro. `rehype-sanitize` con schema estricto previene
 * XSS desde OCR atacante-controlado (`<img onerror>`, `javascript:` hrefs,
 * `data:` URIs, etc.). NO removerlo ni aflojarlo sin reemplazo equivalente.
 */
export function MarkdownView({ value }: { value: string }) {
  return (
    <div className="prose prose-sm max-w-none prose-zinc dark:prose-invert prose-headings:font-semibold prose-h1:text-2xl prose-h2:text-xl prose-h3:text-base prose-h4:text-sm prose-pre:bg-zinc-100 dark:prose-pre:bg-zinc-900 prose-blockquote:border-l-zinc-300 dark:prose-blockquote:border-l-zinc-700 prose-blockquote:text-zinc-700 dark:prose-blockquote:text-zinc-300 prose-code:before:hidden prose-code:after:hidden prose-code:rounded prose-code:bg-zinc-100 dark:prose-code:bg-zinc-800 prose-code:px-1 prose-code:py-0.5">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeSanitize, STRICT_SCHEMA]]}
      >
        {value}
      </ReactMarkdown>
    </div>
  );
}
