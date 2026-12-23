/** Documented server error codes. See docs/sdk-errors.md. */
export type OracleErrorCode =
  | 'bad_request'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'validation_failed'
  | 'rate_limited'
  | 'server_error'
  | 'unavailable'
  | 'network_error'
  | 'version_mismatch'
  | 'invalid_response'
  | 'unknown'

export interface OracleErrorInit {
  status?: number
  code?: OracleErrorCode
  retryAfterMs?: number | null
  body?: unknown
  cause?: unknown
}

export class OracleError extends Error {
  readonly status?: number
  readonly code: OracleErrorCode
  readonly retryable: boolean
  readonly retryAfterMs: number | null
  readonly body?: unknown
  constructor(message: string, init: OracleErrorInit = {}, retryable = false) {
    super(message)
    this.name = new.target.name
    this.status = init.status
    this.code = init.code ?? 'unknown'
    this.retryable = retryable
    this.retryAfterMs = init.retryAfterMs ?? null
    this.body = init.body
    // Assign cause manually: passing { cause } to super() requires ES2022.Error
    // in the tsconfig lib, which the app tsconfig does not include.
    if (init.cause !== undefined) {
      Object.defineProperty(this, 'cause', {
        value: init.cause,
        enumerable: false,
        writable: true,
        configurable: true,
      })
    }
  }
}
export class OracleBadRequestError extends OracleError {
  constructor(m: string, i: OracleErrorInit = {}) { super(m, { code: 'bad_request', ...i }) }
}
export class OracleAuthError extends OracleError {
  constructor(m: string, i: OracleErrorInit = {}) { super(m, { code: 'unauthorized', ...i }) }
}
export class OracleNotFoundError extends OracleError {
  constructor(m: string, i: OracleErrorInit = {}) { super(m, { code: 'not_found', ...i }) }
}
export class OracleConflictError extends OracleError {
  constructor(m: string, i: OracleErrorInit = {}) { super(m, { code: 'conflict', ...i }) }
}
export class OracleValidationError extends OracleError {
  constructor(m: string, i: OracleErrorInit = {}) { super(m, { code: 'validation_failed', ...i }) }
}
export class OracleRateLimitError extends OracleError {
  constructor(m: string, i: OracleErrorInit = {}) { super(m, { code: 'rate_limited', ...i }, true) }
}
export class OracleServerError extends OracleError {
  constructor(m: string, i: OracleErrorInit = {}) { super(m, { code: 'server_error', ...i }, true) }
}
export class OracleUnavailableError extends OracleError {
  constructor(m: string, i: OracleErrorInit = {}) { super(m, { code: 'unavailable', ...i }, true) }
}
export class OracleNetworkError extends OracleError {
  constructor(m: string, i: OracleErrorInit = {}) { super(m, { code: 'network_error', ...i }, true) }
}
export class OracleVersionMismatchError extends OracleError {
  readonly serverVersion: string | null
  constructor(m: string, i: OracleErrorInit = {}, serverVersion: string | null = null) {
    super(m, { code: 'version_mismatch', ...i })
    this.serverVersion = serverVersion
  }
}

const CODE_MAP: Record<string, new (m: string, i?: OracleErrorInit) => OracleError> = {
  bad_request: OracleBadRequestError,
  unauthorized: OracleAuthError,
  forbidden: OracleAuthError,
  not_found: OracleNotFoundError,
  conflict: OracleConflictError,
  validation_failed: OracleValidationError,
  rate_limited: OracleRateLimitError,
  server_error: OracleServerError,
  unavailable: OracleUnavailableError,
  version_mismatch: OracleVersionMismatchError,
}

const STATUS_CODE: Record<number, string> = {
  400: 'bad_request', 401: 'unauthorized', 403: 'forbidden', 404: 'not_found',
  406: 'version_mismatch', 409: 'version_mismatch', 422: 'validation_failed', 429: 'rate_limited', 503: 'unavailable',
}

/** Map an HTTP status and optional parsed body (`{ code }` / `{ error: { code } }`) to a typed error. */
export function errorFromResponse(
  status: number,
  statusText: string,
  body: unknown,
  retryAfterMs: number | null,
  serverVersion: string | null = null,
): OracleError {
  const b = body as { code?: unknown; error?: { code?: unknown; message?: unknown } | string; message?: unknown } | null
  const serverCode =
    typeof b?.code === 'string'
      ? b.code
      : typeof b?.error === 'object' && typeof b.error?.code === 'string'
        ? b.error.code
        : undefined
  const key = serverCode && serverCode in CODE_MAP ? serverCode : STATUS_CODE[status] ?? (status >= 500 ? 'server_error' : 'bad_request')
  const Ctor = CODE_MAP[key] ?? OracleError
  const msg =
    key === 'version_mismatch'
      ? `Oracle API version mismatch (${status} ${statusText})${serverVersion ? `; server version is ${serverVersion}` : ''}. Update the SDK or use a compatible API version.`
      : `Oracle API request failed (${status} ${statusText})`
  if (key === 'version_mismatch') {
    return new OracleVersionMismatchError(msg, { status, retryAfterMs, body }, serverVersion)
  }
  const err = new Ctor(msg, { status, retryAfterMs, body })
  if (key === 'forbidden') return Object.assign(err, { code: 'forbidden' as const })
  return err
}
