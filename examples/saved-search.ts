/**
 * Example: call a RESTlet that wraps a saved search.
 *
 * The RESTlet is expected to accept an optional `searchId` and `pageIndex`
 * script parameter and return rows shaped like { id, name, ... }.
 *
 * Run with:
 *   pnpm tsx examples/saved-search.ts
 *
 * Set NETSUITE_* env vars in `.env` first.
 */
import { NetSuiteRestletClient } from "../src/index.js";
import "dotenv/config";

type SavedSearchRow = {
  id: string;
  name: string;
  email?: string;
  total?: number;
};

async function main(): Promise<void> {
  const client = new NetSuiteRestletClient({
    accountId: required("NETSUITE_ACCOUNT_ID"),
    clientId: required("NETSUITE_CLIENT_ID"),
    certificateId: required("NETSUITE_CERTIFICATE_ID"),
    privateKey: required("NETSUITE_PRIVATE_KEY"),
    restletUrl: required("NETSUITE_RESTLET_URL"),
  });

  const rows = await client.get<SavedSearchRow[]>({
    searchId: "customsearch_top_customers",
    pageIndex: 0,
  });

  console.log(`Got ${rows.length} rows.`);
  for (const row of rows.slice(0, 5)) {
    console.log(` - ${row.id}: ${row.name}`);
  }
}

function required(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required env var: ${key}`);
  }
  return value;
}

main().catch((err) => {
  console.error("Saved-search example failed:", err);
  process.exit(1);
});
