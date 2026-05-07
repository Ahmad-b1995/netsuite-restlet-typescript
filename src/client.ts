import { NetSuiteAuth } from "./auth.js";
import {
  NetSuiteRateLimitError,
  NetSuiteRequestError,
} from "./errors.js";
import type {
  NetSuiteRestletConfig,
  RetryConfig,
  ScriptParams,
} from "./types.js";

const DEFAULT_RETRY: Required<RetryConfig> = {
  maxAttempts: 3,
  initialDelayMs: 250,
  maxDelayMs: 4000,
  backoffFactor: 2,
};

type Method = "GET" | "POST" | "PUT" | "DELETE";

/**
 * Typed client for calling a single NetSuite RESTlet.
 *
 * Each instance is bound to one RESTlet (one `restletUrl`). Create multiple
 * instances if you need to call multiple RESTlets in the same process.
 *
 * @example
 * ```ts
 * const client = new NetSuiteRestletClient({
 *   accountId: "1234567",
 *   clientId: "...",
 *   certificateId: "...",
 *   privateKey: "-----BEGIN PRIVATE KEY-----\n...",
 *   restletUrl: "https://1234567.restlets.api.netsuite.com/...",
 * });
 *
 * const customer = await client.get<{ id: string; companyName: string }>({
 *   entityid: "12345",
 * });
 * ```
 */
export class NetSuiteRestletClient {
  private readonly auth: NetSuiteAuth;
  private readonly retry: Required<RetryConfig>;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly config: NetSuiteRestletConfig) {
    this.auth = new NetSuiteAuth(config);
    this.retry = { ...DEFAULT_RETRY, ...(config.retry ?? {}) };
    this.fetchImpl = config.fetch ?? fetch;
  }

  /**
   * Calls the RESTlet with `GET`. Script parameters become URL query params.
   * @typeParam TResponse - The expected JSON shape of the RESTlet response.
   */
  async get<TResponse = unknown>(params?: ScriptParams): Promise<TResponse> {
    return this.request<TResponse, never>("GET", params);
  }

  /**
   * Calls the RESTlet with `POST`. The body is JSON-serialized.
   * @typeParam TResponse - The expected JSON shape of the RESTlet response.
   * @typeParam TBody - The shape of the request body.
   */
  async post<TResponse = unknown, TBody = unknown>(body: TBody): Promise<TResponse> {
    return this.request<TResponse, TBody>("POST", undefined, body);
  }

  /**
   * Calls the RESTlet with `PUT`. The body is JSON-serialized.
   */
  async put<TResponse = unknown, TBody = unknown>(body: TBody): Promise<TResponse> {
    return this.request<TResponse, TBody>("PUT", undefined, body);
  }

  /**
   * Calls the RESTlet with `DELETE`. Script parameters become URL query params.
   */
  async delete<TResponse = unknown>(params?: ScriptParams): Promise<TResponse> {
    return this.request<TResponse, never>("DELETE", params);
  }

  private async request<TResponse, TBody>(
    method: Method,
    params?: ScriptParams,
    body?: TBody,
  ): Promise<TResponse> {
    const url = this.buildUrl(params);
    let lastError: unknown;
    let delay = this.retry.initialDelayMs;

    for (let attempt = 1; attempt <= this.retry.maxAttempts; attempt++) {
      try {
        return await this.executeOnce<TResponse, TBody>(method, url, body);
      } catch (err) {
        lastError = err;
        if (!this.isRetryable(err) || attempt === this.retry.maxAttempts) {
          throw err;
        }
        await sleep(delay);
        delay = Math.min(delay * this.retry.backoffFactor, this.retry.maxDelayMs);
      }
    }

    throw lastError;
  }

  private async executeOnce<TResponse, TBody>(
    method: Method,
    url: string,
    body?: TBody,
  ): Promise<TResponse> {
    const accessToken = await this.auth.getAccessToken();

    const init: RequestInit = {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    };

    const res = await this.fetchImpl(url, init);
    const text = await res.text();
    let parsed: unknown;
    try {
      parsed = text.length === 0 ? null : JSON.parse(text);
    } catch {
      parsed = text;
    }

    if (res.status === 401) {
      this.auth.invalidate();
      throw new NetSuiteRequestError(
        "RESTlet rejected the bearer token (401)",
        401,
        parsed,
      );
    }

    if (res.status === 429) {
      const retryAfter = res.headers.get("Retry-After");
      const retryAfterMs = retryAfter ? Number(retryAfter) * 1000 : null;
      throw new NetSuiteRateLimitError(
        "NetSuite rate limit reached (429)",
        Number.isFinite(retryAfterMs) ? retryAfterMs : null,
        parsed,
      );
    }

    if (!res.ok) {
      throw new NetSuiteRequestError(
        `RESTlet returned ${res.status}`,
        res.status,
        parsed,
      );
    }

    return parsed as TResponse;
  }

  private buildUrl(params?: ScriptParams): string {
    if (!params || Object.keys(params).length === 0) {
      return this.config.restletUrl;
    }
    const url = new URL(this.config.restletUrl);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  private isRetryable(err: unknown): boolean {
    if (err instanceof NetSuiteRateLimitError) return true;
    if (err instanceof NetSuiteRequestError) {
      return err.status >= 500 && err.status < 600;
    }
    if (err instanceof Error && /fetch|network|ECONNRESET|ETIMEDOUT/i.test(err.message)) {
      return true;
    }
    return false;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
