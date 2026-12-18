# VirtualMart REST API

Spring Boot 3.5.16, JDK 21, Maven Wrapper, MySQL 8 and Springdoc 2.8.16.
The public catalogue is read-only. The user-specific APIs require an access token.
React reads this API for the catalogue, layout, profile, addresses, cart and order history. See [end-to-end verification](../README.md#end-to-end-verification).

## Reproduce the isolated verification

From the repository root in PowerShell, with JAVA_HOME pointing to JDK 21 and Node 22 on PATH, run

```powershell
Set-Location backend
.\mvnw.cmd package
powershell.exe -NoProfile -File .\verify-api.ps1
```

The verification script needs the MySQL server and client programs, but no running
service or application credentials. Supply `-MySqlBin 'C:\path\to\bin'` after the
script name for another installation. Run it in the child process shown above.
It creates a fresh temporary MySQL data directory, installs random test credentials
at startup, binds the server and API to loopback on temporary ports, imports
database/init.sql, runs api-check.mjs and tears down its own instances and files.
It checks coverage against the generated OpenAPI paths, plus ownership, failed
validation, CORS, duplicate events, stale writes, cancellation and concurrent checkout.
Do not run api-check.mjs directly against a shared database. It creates test accounts,
grants an administrator role in the test fixture and changes stock.

## Running against an application database

When ready, initialize a separate development database following
[database setup](../database/README.md). Use a dedicated account with SELECT, INSERT,
UPDATE and DELETE on virtualmart_db. Hibernate does not manage the schema.
Create backend/.env from .env.example if needed and supply DB_USERNAME and
DB_PASSWORD privately. DB_URL defaults to jdbc:mysql://localhost:3306/virtualmart_db.
Set JWT_SECRET to an independently generated secret of at least 32 random bytes.
To run with a temporary signing secret without printing it, use

```powershell
$env:JWT_SECRET = node -e "process.stdout.write(require('crypto').randomBytes(48).toString('base64'))"
.\mvnw.cmd spring-boot:run
```

Changing the signing secret invalidates previous access tokens. The default port is
8080. FRONTEND_ORIGINS accepts a comma-separated list and defaults to
http://localhost:5173 and http://127.0.0.1:5173.

Open [Swagger UI](http://localhost:8080/swagger-ui/index.html) or
[OpenAPI JSON](http://localhost:8080/v3/api-docs). Expand an operation, choose
Try it out and execute. All paths below have the prefix `/api`.

## Endpoints

| Method | Path | Use |
| --- | --- | --- |
| POST | /auth/register, /auth/login | Register (201) or sign in (200) |
| GET, PUT | /auth/me | Read or update the signed-in profile using fullName and phone |
| GET | /categories, /categories/{id} | Browse categories |
| GET | /products, /products/{id} | Search and browse or inspect images and 3D assets |
| GET | /store/aisles | Aisle layout |
| GET | /store/shelves?aisleId=1 | Optional aisle filter |
| GET | /store/positions?shelfId=1 | Optional shelf filter |
| GET | /inventory/{id} | Product balance |
| POST | /inventory/{id}/adjustments | Administrator stock movement |
| GET, POST | /addresses | List or create personal addresses |
| GET, PUT, DELETE | /addresses/{id} | Read, replace or remove one address |
| GET, PUT, DELETE | /cart | Quote, replace or clear active cart |
| PUT, DELETE | /cart/items/{id} | Set absolute quantity or remove product |
| GET, POST | /orders | Order history or place a cash-on-delivery order |
| GET | /orders/{id} | Order summary and lines |
| POST | /orders/{id}/cancel | Cancel a pending order and return stock once |

### Manual walkthrough

1. Try `GET /api/products?q=rice&minPrice=10&maxPrice=300&inStock=true&page=0&size=10&sort=price`.
   Optional categoryId is a database ID. Pages are zero-based, size is 1–100 and
   sort accepts id, name, price or -price. Use returned IDs rather than UI indices.
   For example, the UI's product 0 maps to SKU VM-000. Resolve its database ID by SKU.
2. Register with fullName, email and a unique password (10 or more characters,
   at most 72 UTF-8 bytes). Login uses email and password. Paste only accessToken
   into Swagger Authorize. JWTs expire after one hour. Registration grants CUSTOMER.
3. POST /addresses with a delivery address. Keep the returned id.

```json
{"label":"Home","recipient":"Demo Shopper","phone":"9876543210","line1":"12 Test Road","city":"Pune","stateName":"Maharashtra","pinCode":"411001"}
```

4. PUT /cart/items/{id} with `{"quantity":2}` or GET /cart then PUT /cart using
   its current id as cartId, its version and the entire desired items array.
   For a first sync with no active cart use `{"cartId":null,"version":0,"items":[{"productId":1,"quantity":2}]}`.
   Substitute real product IDs. A replacement may contain up to 200 distinct products.
   Resolve stale versions by fetching the latest cart and reconciling before resubmitting.
5. POST /orders with `{"addressId":1,"cartId":1,"version":1}` using the actual
   address and most recent cart values. A 201 response includes order.id.
   Checkout rechecks stock and prices under locks. Subtotal is list price, discount
   is list price minus selling price. Delivery is ₹40 below ₹500 after discounts
   and free otherwise. The payment record is pending COD. No money is collected.
6. Inspect the order, then POST /orders/{id}/cancel without a body. Check inventory
   before and after cancellation. An admin can adjust stock with
   `{"requestId":"stock-count-2026-01","delta":3}`. Use a new request ID for
   each distinct event. Negative deltas cannot reduce stock below zero.

Deletes return 204. Errors use problem JSON with a status and title. Look for
400 on invalid requests, 401 without valid authentication, 403 without the required
role, 404 on missing or inaccessible resources, and 409 on stock or version conflicts.
