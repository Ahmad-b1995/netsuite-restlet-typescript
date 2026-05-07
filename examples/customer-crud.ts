/**
 * Example: full CRUD against a customer record via a RESTlet.
 *
 * The RESTlet is expected to:
 *   - GET    ?id=<internalId>            -> returns customer
 *   - POST   { companyName, email, ... } -> creates customer, returns { id }
 *   - PUT    { id, ...patch }            -> updates customer
 *   - DELETE ?id=<internalId>            -> deletes customer
 *
 * Run with:
 *   pnpm tsx examples/customer-crud.ts
 */
import { NetSuiteRestletClient, NetSuiteRequestError } from "../src/index.js";
import "dotenv/config";

interface Customer {
  id: string;
  companyName: string;
  email: string;
  phone?: string;
}

interface CustomerCreate {
  companyName: string;
  email: string;
  phone?: string;
}

interface CustomerUpdate {
  id: string;
  email?: string;
  phone?: string;
}

async function main(): Promise<void> {
  const client = new NetSuiteRestletClient({
    accountId: required("NETSUITE_ACCOUNT_ID"),
    clientId: required("NETSUITE_CLIENT_ID"),
    certificateId: required("NETSUITE_CERTIFICATE_ID"),
    privateKey: required("NETSUITE_PRIVATE_KEY"),
    restletUrl: required("NETSUITE_RESTLET_URL"),
  });

  console.log("Creating customer...");
  const created = await client.post<{ id: string }, CustomerCreate>({
    companyName: "Example Test Co",
    email: "billing@example.test",
  });
  console.log(`  created id=${created.id}`);

  console.log("Reading customer...");
  const fetched = await client.get<Customer>({ id: created.id });
  console.log(`  read companyName=${fetched.companyName}`);

  console.log("Updating customer...");
  await client.put<{ success: boolean }, CustomerUpdate>({
    id: created.id,
    phone: "+1-555-0100",
  });

  console.log("Deleting customer...");
  try {
    await client.delete<{ success: boolean }>({ id: created.id });
    console.log("  deleted");
  } catch (err) {
    if (err instanceof NetSuiteRequestError && err.status === 404) {
      console.log("  already gone, that's fine");
    } else {
      throw err;
    }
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
  console.error("Customer CRUD example failed:", err);
  process.exit(1);
});
