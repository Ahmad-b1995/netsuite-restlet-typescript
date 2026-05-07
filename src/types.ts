/**
 * Configuration for {@link NetSuiteRestletClient}.
 *
 * The library uses NetSuite's recommended OAuth 2.0 Client Credentials (M2M)
 * grant flow. You generate a key pair locally, register the public certificate
 * with NetSuite, and sign a short-lived JWT here that NetSuite exchanges for a
 * bearer access token.
 */
export interface NetSuiteRestletConfig {
  /**
   * Your NetSuite account ID, e.g. `1234567` or `1234567_SB1` for a sandbox.
   * Found in the URL of any NetSuite page: `https://<accountId>.app.netsuite.com/...`.
   */
  accountId: string;

  /**
   * The OAuth 2.0 Client ID from your NetSuite Integration record.
   * (Setup → Integration → Manage Integrations → your integration.)
   */
  clientId: string;

  /**
   * The Certificate ID assigned by NetSuite when you uploaded your public key.
   * (Setup → Integration → OAuth 2.0 Client Credentials Setup.)
   */
  certificateId: string;

  /**
   * PEM-encoded private key matching the public certificate uploaded to NetSuite.
   * Pass the full contents including `-----BEGIN PRIVATE KEY-----` markers.
   */
  privateKey: string;

  /**
   * The deployed URL of your RESTlet, e.g.
   * `https://1234567.restlets.api.netsuite.com/app/site/hosting/restlet.nl?script=123&deploy=1`.
   */
  restletUrl: string;

  /**
   * Optional: override the default token endpoint.
   * Defaults to `https://<accountId-with-dashes>.suitetalk.api.netsuite.com/services/rest/auth/oauth2/v1/token`.
   */
  tokenUrl?: string;

  /**
   * Optional: how long the signed JWT assertion claims to be valid.
   * Default: 60 minutes (NetSuite's max). Most callers should leave this alone.
   */
  jwtLifetimeSeconds?: number;

  /**
   * Optional retry policy for transient failures (5xx, 429, network errors).
   * Default: 3 attempts, 250ms initial delay, capped at 4s.
   */
  retry?: RetryConfig;

  /**
   * Optional fetch override for testing or non-Node runtimes.
   * Defaults to the global `fetch`.
   */
  fetch?: typeof fetch;
}

export interface RetryConfig {
  maxAttempts?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  /**
   * Multiplier applied to the previous delay on each retry.
   * Default: 2 (exponential backoff).
   */
  backoffFactor?: number;
}

/**
 * The shape of the OAuth 2.0 token response from NetSuite.
 * @internal
 */
export interface OAuthTokenResponse {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
}

export type ScriptParams = Record<string, string | number | boolean>;
