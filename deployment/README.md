# VirtualMart cloud release

The application uses GitHub main, Render for the API, Vercel for the frontend and the existing TiDB Cloud Starter database in Frankfurt. There is no payment gateway. This is a demonstration store. Use only synthetic addresses and test identities during demonstrations.

## Current status

- [Source repository](https://github.com/salahiikhan07-hue/VirtualMart-3D-Ecommerce)
- Website URL pending verification after Vercel assigns a production domain.
- Backend URL pending verification after Render creates its web service.
- Local Java-to-TiDB and guest browser checks passed. See [test notes](../TESTING.md).

## Database and identity

Leave the initialized database intact. Do not run database/init.sql on the cloud instance. It targets local MySQL. The alternate [TiDB baseline](../database/migrations/001_schema_tidb.sql) uses stored generated columns for active-cart uniqueness. The remaining migrations and seed files are shared with MySQL. Hibernate schema management stays disabled.

For disaster recovery on a separately authorized empty TiDB instance only, use the TiDB baseline in place of 001_schema.sql, then migrations 002, 003 and 004 and seeds 001, 002 and 003 in numeric order, followed by verify.sql. Confirm 22 base tables, the product_stock view, 27 foreign keys and nonnegative inventory. Back up real order history before changes. Never restore samples over live records.

The runtime account has only SELECT, INSERT, UPDATE and DELETE on virtualmart_db. Set DB_USERNAME and DB_PASSWORD in the Render environment manager, not in YAML or Vercel. Use the prefixed application username. Never use root. For DB_URL set the provider's full JDBC URL including port 4000, database virtualmart_db and sslMode=VERIFY_IDENTITY. Keep the provider CA trusted. Verify the service can use TLS and resolve the gateway before changing firewall rules.

## Release steps

1. Review the scanned commit and deploy the same GitHub revision to both hosts. Use the existing Render draft if present. Do not create a second API. The [Render blueprint](../render.yaml) is an alternative for an empty workspace. Review the free tier and Frankfurt region before confirming.
2. Render Web Service uses Docker, root backend, Dockerfile ./Dockerfile, context ., branch main, health check /api/categories. Set SERVER_PORT=10000, DB_URL, DB_USERNAME, DB_PASSWORD, JWT_SECRET (a stable independently generated random value at least 32 bytes long), FRONTEND_ORIGINS, SPRINGDOC_API_DOCS_ENABLED=false and SPRINGDOC_SWAGGER_UI_ENABLED=false. VM_MAIL_INTERVAL_MS=30000 reduces idle polling. Leave VM_MAIL_FROM empty for local notifications. Set VM_MAIL_ENABLED=false only for read-only smoke checks. The service needs a JVM with trusted public CAs. Confirm startup logs and fetch /api/categories, /api/products?size=1 and /api/store/positions over the assigned HTTPS origin. Expect 12 categories, 88 products and 88 placements on the unmodified seed catalog.
3. In Render, select the service and open Connect → Outbound. Add every reported CIDR to the TiDB IP access list. Add a specific developer /32 only with authorization. Record existing rules for rollback. The broad rule can mask a failed narrower rule. Confirm actual Render egress matches the configured list and verify connectivity before retiring the broad rule. Retest fresh connections afterward. See [Render outbound IPs](https://render.com/docs/outbound-ip-addresses).
4. Import the same repo into Vercel with frontend as root and Vite as framework. Use npm ci, npm run build and dist. Set VITE_API_BASE_URL to the actual Render HTTPS origin plus /api with no trailing slash. Never include secrets in VITE_ variables. For a different origin rebuild the frontend. The [Vercel configuration](../frontend/vercel.json) handles browser refreshes on client routes. Frontend-only deployment requires an already operational API. Vercel does not launch Spring Boot or TiDB.
5. Set Render FRONTEND_ORIGINS to the exact production Vercel origin including https:// and excluding the trailing slash. Redeploy and test login preflight, categories, 3D interaction, direct refresh of /orders and /admin, and the mobile menu. Authenticated requests must include a bearer token. Never allow arbitrary preview origins.
6. For first admin setup use a temporary random VM_ADMIN_SETUP_KEY on the backend, at least 32 characters. In /admin choose Create admin account and enter it privately. Remove the key and restart after provisioning. Confirm an ordinary customer cannot open admin APIs. Avoid placing keys in shared URLs, tickets or screenshots.
7. Verify the demo checkout with explicitly authorized test data. Check for one order, correct inventory decrease, delivery handoff and the customer invoice. Collect COD only after cash receipt. Do not point backend/api-check.mjs or frontend/integration.mjs at cloud databases. Their fixtures mutate data. Use the isolated procedure in the root README instead.

## Operational limits

[Render Free](https://render.com/docs/free) can spin down after 15 idle minutes. The production client waits up to 90 seconds for cold starts. [Vercel Hobby](https://vercel.com/legal/terms) is limited to personal, non-commercial use. [TiDB Starter quotas](https://docs.pingcap.com/tidbcloud/manage-serverless-spend-limit/) apply. Keep spending limits at zero unless costs are separately approved. Configure backups, logs, abuse protection and uptime alerts before handling real customer data. Rotate any exposed API keys directly at their issuers and review unused provider endpoints without removing unrelated services.
