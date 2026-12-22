import DOMPurify from 'dompurify'
import type { Config } from 'dompurify'

// DOMPurify 3 ships its own type definitions, so `Config` resolves from the
// package itself (the deprecated `@types/dompurify` stub was removed).
type SanitizerConfig = Config

/**
 * Sanitizes user-provided HTML and returns a safe string for `dangerouslySetInnerHTML`.
 *
 * Only use when raw HTML rendering is strictly necessary (e.g., Markdown, rich text).
 * For all other cases, rely on React's auto-escaping.
 *
 * @param dirtyHtml - Untrusted HTML string
 * @param config - Optional DOMPurify configuration (defaults are permissive for common rich text)
 * @returns Sanitized HTML safe for `dangerouslySetInnerHTML`
 *
 * @example
 * ```tsx
 * import { sanitizeHtml } from '../utils/htmlSanitizer'
 *
 * const clean = sanitizeHtml(userProvidedMarkdownHtml)
 * <div dangerouslySetInnerHTML={{ __html: clean }} />
 * ```
 */
export function sanitizeHtml(
  dirtyHtml: string,
  config?: SanitizerConfig,
): string {
  const defaultConfig: SanitizerConfig = {
    // Allow common rich text tags
    ALLOWED_TAGS: [
      'b', 'i', 'em', 'strong', 'a', 'p', 'br', 'ul', 'ol', 'li',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'code', 'pre',
      'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
    ],
    // Allow safe attributes
    ALLOWED_ATTR: ['href', 'title', 'target', 'rel'],
    // Strip everything else
    KEEP_CONTENT: true,
    // Disallow data URLs and javascript: protocol
    ...config,
  }

  // `sanitize` is typed to return `string` when `RETURN_DOM`/`RETURN_DOM_FRAGMENT`
  // are not set; coerce defensively in case the overload widens in a future release.
  return String(DOMPurify.sanitize(dirtyHtml, defaultConfig))
}

/**
 * Strict HTML sanitizer for user-generated content where only basic text formatting is needed.
 * Removes all HTML tags, keeping only text content.
 *
 * Use this when you want to preserve the user's text but strip all formatting.
 *
 * @param dirtyHtml - User-provided HTML string
 * @returns Plain text with no HTML tags
 *
 * @example
 * ```tsx
 * const plainText = stripHtml(userInput)
 * <p>{plainText}</p>
 * ```
 */
export function stripHtml(dirtyHtml: string): string {
  return String(
    DOMPurify.sanitize(dirtyHtml, {
      ALLOWED_TAGS: [],
      ALLOWED_ATTR: [],
      KEEP_CONTENT: true,
    }),
  )
}

/**
 * Sanitizes HTML for use in href attributes (e.g., user-provided links).
 * Only allows safe protocols (http, https, mailto, relative paths).
 *
 * Blocks dangerous protocols: javascript:, data:, vbscript:
 *
 * @param url - Potentially unsafe URL
 * @returns Safe URL, or empty string if the URL protocol is unsafe
 *
 * @example
 * ```tsx
 * const safeUrl = sanitizeUrl(userUrl)
 * <a href={safeUrl}>Link</a>
 * ```
 */
export function sanitizeUrl(url: string): string {
  // Check for dangerous protocols. Strip control characters and whitespace
  // (including embedded newlines/tabs) before matching so obfuscated schemes
  // such as "java\tscript:" or " javascript:" are still blocked.
  const dangerousProtocols = ['javascript:', 'data:', 'vbscript:']
  const normalizedUrl = url.replace(/[\u0000-\u0020\u007F]+/g, '').toLowerCase()

  for (const protocol of dangerousProtocols) {
    if (normalizedUrl.startsWith(protocol)) {
      return ''
    }
  }

  const lowerUrl = url.toLowerCase().trim()

  // Allow safe protocols: http, https, mailto, ftp, and relative/protocol-relative URLs
  if (
    normalizedUrl.startsWith('http://') ||
    normalizedUrl.startsWith('https://') ||
    normalizedUrl.startsWith('mailto:') ||
    normalizedUrl.startsWith('ftp://') ||
    normalizedUrl.startsWith('tel:') ||
    lowerUrl.startsWith('/') ||
    lowerUrl.startsWith('#') ||
    lowerUrl.startsWith('?') ||
    lowerUrl.startsWith('./') ||
    lowerUrl.startsWith('../') ||
    !normalizedUrl.includes(':') // Relative URL with no protocol
  ) {
    return url
  }

  // Unknown protocol — block it
  return ''
}
