/**
 * Tiny dev-only logger.
 *
 * `console.log` is banned in production paths by ESLint (#1137). Anything that
 * legitimately needs a chatty debug line — HMR instrumentation, version banners,
 * Sentry debug output — calls `devLog` / `devGroup` / `devTable` instead. In a
 * production build `import.meta.env.DEV` is a literal `false`, so the body is
 * tree-shaken away and nothing reaches the user's console.
 *
 * `warn` and `error` are not wrapped: they're allowed by the `no-console` rule
 * and are intentional signal, not debug noise.
 */

export function devLog(...args: unknown[]): void {
  if (import.meta.env.DEV) {
    // eslint-disable-next-line no-console -- devLog is the sanctioned channel
    console.log(...args)
  }
}

export function devGroup(label: string, ...args: unknown[]): void {
  if (!import.meta.env.DEV) return
  // eslint-disable-next-line no-console
  console.group(label, ...args)
}

export function devGroupEnd(): void {
  if (import.meta.env.DEV) {
    // eslint-disable-next-line no-console
    console.groupEnd()
  }
}

export function devTable(data: unknown): void {
  if (import.meta.env.DEV) {
    // eslint-disable-next-line no-console
    console.table(data)
  }
}
