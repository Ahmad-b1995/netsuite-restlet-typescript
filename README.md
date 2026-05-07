# netsuite-restlet-typescript

[![CI](https://github.com/Ahmad-b1995/netsuite-restlet-typescript/actions/workflows/ci.yml/badge.svg)](https://github.com/Ahmad-b1995/netsuite-restlet-typescript/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/netsuite-restlet-typescript.svg)](https://www.npmjs.com/package/netsuite-restlet-typescript)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A typed TypeScript client for calling NetSuite RESTlets with **OAuth 2.0 / JWT bearer** authentication.

> Most NetSuite integration code is loosely typed JavaScript pasted from old StackOverflow threads. This is what I wish I had when I started.

```ts
import { NetSuiteRestletClient } from "netsuite-restlet-typescript";

const client = new NetSuiteRestletClient({
  accountId: process.env.NETSUITE_ACCOUNT_ID!,
  certificateId: process.env.NETSUITE_CERTIFICATE_ID!,
  clientId: process.env.NETSUITE_CLIENT_ID!,
  privateKey: process.env.NETSUITE_PRIVATE_KEY!,
  restletUrl: process.env.NETSUITE_RESTLET_URL!,
});

type Customer = { id: string; companyName: string; email: string };

const customer = await client.get<Customer>({ entityid: "12345" });
console.log(customer.companyName);
```

## Why this exists

NetSuite RESTlets are the most common way to expose custom business logic from a NetSuite account to outside systems. The official NetSuite docs are sparse, the auth handshake is fiddly, and most existing libraries either:

- Use the deprecated **TBA (Token-Based Auth)** flow (OAuth 1.0a), or
- Wrap the OAuth 2.0 flow without proper TypeScript types, retries, or error handling, or
- Bury the actual call behind a 200-line abstraction that hides what's going on.

This library does one thing: **calls a single RESTlet with OAuth 2.0 / JWT bearer auth, well-typed, with sensible defaults** for retries and error handling.

## Features

- ✅ OAuth 2.0 / JWT bearer authentication (the modern, recommended NetSuite auth flow)
- ✅ Fully typed request and response generics
- ✅ Configurable retry-with-exponential-backoff for transient failures
- ✅ Structured error classes (`NetSuiteAuthError`, `NetSuiteRequestError`, `NetSuiteRateLimitError`)
- ✅ All four RESTlet HTTP methods (GET, POST, PUT, DELETE)
- ✅ Script parameter support for GET / DELETE
- ✅ Zero runtime dependencies beyond `node-jose` for JWT signing
- ✅ Works in Node.js 18+ (uses native `fetch`)
- ✅ Clear examples for the most common workflows

## Install

```bash
npm install netsuite-restlet-typescript
# or
pnpm add netsuite-restlet-typescript
# or
yarn add netsuite-restlet-typescript
```

## Setting up NetSuite for OAuth 2.0 / JWT

You need to do this once per NetSuite account. NetSuite's official guide is
[NetSuite Help: OAuth 2.0 Client Credentials Flow](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_162686838198.html).

Short version:

1. **Enable features:** Setup → Company → Enable Features → SuiteCloud → check `OAuth 2.0`, `Client SuiteScript`, `Server SuiteScript`, `REST Web Services`.
2. **Generate a key pair locally:**
   ```bash
   openssl genrsa -out private.pem 4096
   openssl req -new -x509 -key private.pem -out public.pem -days 730 \
     -subj "/CN=netsuite-restlet-typescript"
   ```
3. **Create an Integration record** in NetSuite (Setup → Integration → Manage Integrations → New). Tick `OAuth 2.0`, `Client Credentials (Machine to Machine) Grant`. Save the **Client ID**.
4. **Upload the certificate.** Setup → Integration → OAuth 2.0 Client Credentials Setup → upload `public.pem`. Save the **Certificate ID**.
5. **Create the RESTlet script and deploy** it. Note the deployment URL — that's your `restletUrl`.
6. Plug `accountId`, `clientId`, `certificateId`, the contents of `private.pem`, and `restletUrl` into the client.

## Usage

### GET with script parameters

```ts
type SalesOrder = { id: string; tranId: string; total: number };

const order = await client.get<SalesOrder>({ tranId: "SO12345" });
```

Script parameters become the RESTlet's `request.parameters`. They're optional.

### POST with a typed body

```ts
type CreateCustomerRequest = { companyName: string; email: string };
type CreateCustomerResponse = { id: string; success: boolean };

const result = await client.post<CreateCustomerResponse, CreateCustomerRequest>({
  companyName: "Acme Corp",
  email: "billing@acme.test",
});
```

### PUT and DELETE

```ts
await client.put<{ success: boolean }>({ id: "12345", email: "new@acme.test" });
await client.delete<{ success: boolean }>({ id: "12345" });
```

### Custom retry policy

```ts
const client = new NetSuiteRestletClient({
  /* ...credentials */
  retry: {
    maxAttempts: 5,
    initialDelayMs: 500,
    maxDelayMs: 8000,
  },
});
```

### Error handling

```ts
import {
  NetSuiteAuthError,
  NetSuiteRequestError,
  NetSuiteRateLimitError,
} from "netsuite-restlet-typescript";

try {
  await client.get();
} catch (err) {
  if (err instanceof NetSuiteAuthError) {
    // OAuth 2.0 token exchange failed
  } else if (err instanceof NetSuiteRateLimitError) {
    // 429 — back off and retry later
  } else if (err instanceof NetSuiteRequestError) {
    // RESTlet returned a non-2xx status with a body
    console.error(err.status, err.body);
  } else {
    throw err;
  }
}
```

## Examples

Runnable, copy-paste-friendly examples live in [`examples/`](./examples):

- [`examples/saved-search.ts`](./examples/saved-search.ts) — call a RESTlet that wraps a saved search and returns typed rows
- [`examples/customer-crud.ts`](./examples/customer-crud.ts) — full CRUD against a customer record

## Roadmap

- [ ] Built-in support for the older TBA / OAuth 1.0a flow (for accounts that haven't migrated)
- [ ] First-class types for common NetSuite record shapes (customer, sales order, item, employee)
- [ ] Browser/Edge runtime variant (Cloudflare Workers, Deno, Bun)
- [ ] Mock server for local RESTlet integration testing
- [ ] OpenTelemetry hooks

## Comparisons

| Library | Auth | Types | Retries | Errors | Status |
|---|---|---|---|---|---|
| `netsuite-restlet-typescript` (this) | OAuth 2.0 / JWT | ✅ | ✅ | structured | active |
| `netsuite-restlet-api` | OAuth 2.0 / JWT | partial | ❌ | thrown strings | active |
| `node-suitetalk` | TBA / OAuth 1.0a | partial | ❌ | partial | sporadic |

## Contributing

PRs welcome. The library aims to stay small, dependency-light, and laser-focused on RESTlet calls. If you want a full SuiteTalk REST client or SOAP support, that's a different (much larger) project.

```bash
pnpm install
pnpm test
pnpm build
```

## License

MIT © Ahmad Bagheri ([ahmadcodes.com](https://ahmadcodes.com))
