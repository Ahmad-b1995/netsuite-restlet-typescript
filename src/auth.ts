import * as jose from "node-jose";
import { NetSuiteAuthError } from "./errors.js";
import type { NetSuiteRestletConfig, OAuthTokenResponse } from "./types.js";

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}

/**
 * Builds the default OAuth 2.0 token endpoint for a given NetSuite account ID.
 * Replaces underscores with dashes (e.g. `1234567_SB1` → `1234567-sb1`).
 */
export function defaultTokenUrl(accountId: string): string {
  const slug = accountId.replace(/_/g, "-").toLowerCase();
  return `https://${slug}.suitetalk.api.netsuite.com/services/rest/auth/oauth2/v1/token`;
}

/**
 * Manages the OAuth 2.0 / JWT bearer flow against NetSuite.
 *
 * - Signs a short-lived JWT assertion with the configured private key
 * - Exchanges it at the token endpoint for a bearer access token
 * - Caches the access token until ~60 seconds before expiry
 *
 * Instances are safe to share across requests but not across processes.
 */
export class NetSuiteAuth {
  private cached: CachedToken | null = null;
  private readonly tokenUrl: string;
  private readonly jwtLifetimeSeconds: number;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly config: NetSuiteRestletConfig) {
    this.tokenUrl = config.tokenUrl ?? defaultTokenUrl(config.accountId);
    this.jwtLifetimeSeconds = config.jwtLifetimeSeconds ?? 3600;
    this.fetchImpl = config.fetch ?? fetch;
  }

  /**
   * Returns a valid bearer access token, exchanging a fresh JWT assertion if
   * the cached token has expired or is within 60 seconds of expiry.
   */
  async getAccessToken(): Promise<string> {
    if (this.cached && this.cached.expiresAt - Date.now() > 60_000) {
      return this.cached.accessToken;
    }

    const assertion = await this.signAssertion();
    const tokenResponse = await this.exchange(assertion);

    this.cached = {
      accessToken: tokenResponse.access_token,
      expiresAt: Date.now() + tokenResponse.expires_in * 1000,
    };

    return this.cached.accessToken;
  }

  /**
   * Forces the next call to {@link getAccessToken} to re-authenticate.
   * Useful after a 401 from the RESTlet.
   */
  invalidate(): void {
    this.cached = null;
  }

  private async signAssertion(): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      iss: this.config.clientId,
      scope: "restlets",
      aud: this.tokenUrl,
      iat: now,
      exp: now + this.jwtLifetimeSeconds,
    };

    const keystore = jose.JWK.createKeyStore();
    const key = await keystore.add(this.config.privateKey, "pem");

    const assertion = await jose.JWS.createSign(
      {
        format: "compact",
        alg: "PS256",
        fields: { kid: this.config.certificateId, typ: "JWT" },
      },
      key,
    )
      .update(JSON.stringify(payload), "utf8")
      .final();

    return assertion as unknown as string;
  }

  private async exchange(assertion: string): Promise<OAuthTokenResponse> {
    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_assertion_type: "urn:ietf:params:oauth:client-assertion-type:jwt-bearer",
      client_assertion: assertion,
    });

    const res = await this.fetchImpl(this.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });

    const text = await res.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }

    if (!res.ok) {
      throw new NetSuiteAuthError(
        `OAuth 2.0 token exchange failed (${res.status})`,
        res.status,
        parsed,
      );
    }

    const token = parsed as OAuthTokenResponse;
    if (!token?.access_token || token?.token_type !== "Bearer") {
      throw new NetSuiteAuthError(
        "OAuth 2.0 token response missing access_token or token_type",
        res.status,
        parsed,
      );
    }

    return token;
  }
}
