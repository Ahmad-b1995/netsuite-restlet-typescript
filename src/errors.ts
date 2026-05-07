/**
 * Base class for all errors thrown by this library.
 */
export class NetSuiteError extends Error {
  constructor(message: string) {
    super(message);
    this.name = this.constructor.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when the OAuth 2.0 / JWT token exchange with NetSuite fails.
 * Inspect `status` and `body` for the upstream response.
 */
export class NetSuiteAuthError extends NetSuiteError {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(message);
  }
}

/**
 * Thrown when a RESTlet returns a non-2xx response that we cannot retry past.
 */
export class NetSuiteRequestError extends NetSuiteError {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(message);
  }
}

/**
 * Thrown when NetSuite signals concurrency / rate-limit pressure (HTTP 429,
 * or specific NetSuite error codes inside a 4xx body) and retries have been
 * exhausted.
 */
export class NetSuiteRateLimitError extends NetSuiteError {
  constructor(
    message: string,
    public readonly retryAfterMs: number | null,
    public readonly body: unknown,
  ) {
    super(message);
  }
}
