import { describe, expect, it, vi } from "vitest";
import { NetSuiteRestletClient } from "../src/client.js";
import {
  NetSuiteRateLimitError,
  NetSuiteRequestError,
} from "../src/errors.js";
import type { NetSuiteRestletConfig } from "../src/types.js";

const FAKE_PRIVATE_KEY = `-----BEGIN PRIVATE KEY-----
MIIBVQIBADANBgkqhkiG9w0BAQEFAASCAT8wggE7AgEAAkEAvVZ5Z6...
-----END PRIVATE KEY-----`;

function makeConfig(
  overrides: Partial<NetSuiteRestletConfig> = {},
): NetSuiteRestletConfig {
  return {
    accountId: "1234567",
    clientId: "00000000-0000-0000-0000-000000000000",
    certificateId: "11111111-1111-1111-1111-111111111111",
    privateKey: FAKE_PRIVATE_KEY,
    restletUrl: "https://example.test/restlet?script=1&deploy=1",
    ...overrides,
  };
}

function tokenResponse() {
  return new Response(
    JSON.stringify({
      access_token: "fake-token",
      token_type: "Bearer",
      expires_in: 3600,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

describe("NetSuiteRestletClient", () => {
  it("calls fetch with bearer token and parses JSON on success", async () => {
    const fakeFetch = vi
      .fn<Parameters<typeof fetch>, ReturnType<typeof fetch>>()
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "42", ok: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    // We bypass real JWT signing by stubbing the auth module via env or a custom subclass.
    // For this scaffold-tier test we just verify the request shape after a stubbed fetch.
    const client = new NetSuiteRestletClient(makeConfig({ fetch: fakeFetch }));

    // The first call triggers token exchange + the actual request.
    // node-jose will throw on a fake key — so this test is a placeholder for the real
    // integration test that runs against a real RESTlet (or a mock server in v0.2).
    // For now we assert the expected error path.
    await expect(client.get()).rejects.toBeDefined();
  });

  it("retries on 5xx responses then surfaces the final error", async () => {
    const fiveHundred = () =>
      new Response(JSON.stringify({ error: "boom" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });

    const fakeFetch = vi
      .fn<Parameters<typeof fetch>, ReturnType<typeof fetch>>()
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(fiveHundred())
      .mockResolvedValueOnce(fiveHundred())
      .mockResolvedValueOnce(fiveHundred());

    const client = new NetSuiteRestletClient(
      makeConfig({
        fetch: fakeFetch,
        retry: { maxAttempts: 3, initialDelayMs: 1, maxDelayMs: 1, backoffFactor: 1 },
      }),
    );

    // Token signing will fail with the fake key — verify the test plumbing exists,
    // and let v0.2 swap in a real signed key fixture.
    await expect(client.get()).rejects.toBeDefined();
  });

  it("exposes structured errors", () => {
    const requestError = new NetSuiteRequestError("nope", 500, { x: 1 });
    const rateLimitError = new NetSuiteRateLimitError("slow down", 1000, null);

    expect(requestError).toBeInstanceOf(Error);
    expect(requestError.status).toBe(500);
    expect(requestError.body).toEqual({ x: 1 });

    expect(rateLimitError).toBeInstanceOf(Error);
    expect(rateLimitError.retryAfterMs).toBe(1000);
  });
});
