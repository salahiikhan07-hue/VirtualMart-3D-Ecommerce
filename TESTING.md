# VirtualMart QA report

18 December 2026 · Windows · local test environment

## Evidence and scope

The first browser regression run had 13 passes and one failure. Chrome logged a 404 on the public route sweep. After adding an explicit local favicon, the rerun passed all 15 Playwright cases, including the new paise regression. The separate integration checks and all 45 OpenAPI operations also passed on that run. A follow-up integration run added the continuous customer journey and fresh admin sign-in. Both passed alongside SQL reconciliation and the 45 API operations. Local evidence is in `backend/target/qa-run.log` (initial), `qa-final.log` (regressions), `qa-admin.log` (latest integration) and `qa-maven.log` until build cleanup. Operation coverage counts distinct method/path pairs, not all possible inputs.

Environment used Node 22.18.0, Vite 8.4.4, Playwright 1.66.0 with installed headless Chrome, Temurin 21.0.13.1 and MySQL 8.0.43. The harness initialized temporary MySQL, Spring Boot and Vite on loopback. It verified the temporary data directory before changing records. The browser integration used the production build and the Playwright regressions used Vite development mode for module-level collision tests. The customer, admin and delivery partner used separate sessions where required. The permanent database was outside test scope.

### File audit

`node tests/audit.mjs` walks every non-generated project file, including hidden configuration. It records paths, sizes and hashes in `backend/target/audit-inventory.json`. Private environment files receive syntax checks only, without recording values or hashes. It checks UTF-8 decoding, merge markers, JSON parsing, JS/JSX transformation, literal local image references and selected dynamic HTML patterns. Dependencies, build outputs, logs, empty directory markers, Git and IDE metadata are excluded. Maven compiled the Java project and the MySQL runner exercised the schema, migrations and seeds. Manual inspection focused on auth, roles, checkout, money, store controls, delivery, API responses, scripts and deployment. The file scan is automated coverage, not a manual line-by-line review of every file. No commercial dependency scanner was run.

## Corrections

| Finding | Evidence before change | Fix and retest |
|---|---|---|
| Delivery total lost cent precision | ₹4.02 + ₹40 evaluated to 44.019999999999996 | Added delivery in integer paise. Exact equality with 44.02 passed in cart.spec.js. |
| Public console error | One HTTP 404 logged in Chrome. The initial console listener did not identify the URL. No favicon was declared. | Added market.svg and an icon link. Chrome repeated the sweep without a 404. Error recording now includes the source URL. |
| Coverage gaps | Separate checks for movement, payment and account flows | Added browser route checks, a WebGL draw sample, SQL reconciliation and a continuous customer test. |

## Executed checks

| ID | Test and expected result | Observed result | Status |
|---|---|---|---|
| B1 | Frontend dependencies resolve and production bundle builds | npm ls and Vite build exited 0. Chunk warning below. | PASS |
| B2 | Maven verify completes on JDK 21 | BUILD SUCCESS. No Java unit test count inferred. | PASS |
| B3 | Compose resolves required variables | config --quiet succeeded with temporary values. Container startup covered separately below. | PASS |
| D1 | Seed clean database and check relationships | 22 tables, 27 foreign keys, 8 categories, 72 products, 72 shelf positions, zero negative balances | PASS |
| D2 | Database changes reach search and the 3D shelf | Changed VM-000 to Orchard berries at ₹118.50. Search returned one match. After a slot swap the 3D dialog showed that SKU. | PASS |
| D3 | Compare each saved order with lines and payments | Zero orders missing lines, mismatching quantity × unit price plus delivery, or missing a payment matching the order amount in the browser fixture | PASS |
| C1 | Register, merge guest basket, save profile and log in again | One guest unit persisted, SQL reflected the changed name and the updated profile loaded on login. | PASS |
| C2 | Select product in 3D and review synchronized basket | Second berry unit saved. Basket displayed ₹277 including delivery. | PASS |
| C3 | Decline simulated payment without creating an order | HTTP 402, visible decline, zero orders. API test also preserved cart and stock. | PASS |
| C4 | Complete COD order and view confirmation, history, tracking and printable invoice | SQL returned PENDING, ₹277, two units and COD. Basket cleared. Print view showed address and generated PDF exceeded 1,000 bytes. | PASS |
| C5 | Cancel order and restore inventory | Order displayed CANCELLED, stock restored. Duplicate cancellation returned 409. | PASS |
| C6 | Handle version conflicts, empty responses and service outages | Expected 409 and injected 503 exercised. Empty catalog and recovery assertions completed. | PASS |
| A1 | Admin login, category, product creation, price edit and stock adjustment | A test account was granted ADMIN in isolated SQL. After clearing the session and using the admin login form, the UI saved test department and SKU Z-TEST. SQL confirmed edited price ₹41. Inventory and shelf checks completed. | PASS |
| A2 | Reject invalid product edits and placements | Negative price 400, invalid shelf coordinate 409, placement edit and deletion succeeded. Deactivated product returned 404. | PASS |
| A3 | Confirm, assign, pack, ship and complete delivery | Driver saw job at each active stage. Browser ran assignment, driver location and customer code handoff. GPS simulated and map requests mocked. | PASS |
| A4 | Prevent false delivery and duplicate cash collection | Incorrect or reused code 409. Assigned order could not be marked delivered by admin. Second collection 409. Revenue rose by exactly the collected amount. | PASS |
| A5 | Orders, charts, payment status and export | Browser verified order controls and CSV download. API confirmed successful payment and dashboard revenue. | PASS |
| S1 | Deny anonymous, invalid token and wrong-password access | Protected cart and profile, malformed bearer and wrong password returned 401. | PASS |
| S2 | Enforce roles, account state and ownership | Non-admin dashboard denied, suspended user 401, another customer's address and delivery unavailable. | PASS |
| S3 | Limit admin bootstrap and cross-origin access | Missing setup authorization 403. Concurrent bootstrap yielded one 201 and one 409. Allowed preflight 200, unlisted origin 403. | PASS |
| S4 | Validate cart quantities and concurrency | Zero, negative, fractional and duplicate lines rejected. Over-stock and stale version 409. Invalid JS deltas left cart unchanged. | PASS |
| S5 | Prevent invalid checkout and duplicate purchases | Empty, stale, changed total and repeated checkout rejected. Competing requests yielded 201 and 409. Losing cart retained its item. | PASS |
| S6 | Validate API coverage | Swagger UI responded 200. Harness matched all 45 documented operations including filtering, pagination, addresses and inventory. | PASS |
| C7 | Register a fresh shopper, log out and in, enter store, collect basket, walk to spices, pick, check out and reopen history | One continuous Chrome session added turmeric, reviewed ₹79, added an address, approved demo payment, saw confirmation and found turmeric again on /orders. No page exceptions or HTTP errors captured. | PASS |
| U1 | Navigate public links with working content and images | Homepage exposed ten distinct internal paths. The non-3D sweep plus /checkout rendered content and decoded visible DOM image sources with no captured errors. The 3D link was exercised separately. | PASS |
| U2 | Avoid homepage horizontal overflow and keep navigation visible | 1440, 1024, 768, 390 and 320 px passed width, menu, image decode and link checks. | PASS |
| U3 | Keep admin views within the mobile viewport | Overview, Products, Virtual store, Orders and Analytics passed the 375 × 710 document width check. | PASS |
| U4 | Share 2D and 3D cart and retain guest state | Collected, added, edited and removed products. Returned from 2D, reloaded and removed remaining items at mobile width. | PASS |
| U5 | Apply discounts, delivery fee threshold and invalid input rules | Test basket ₹560 list, ₹160 discount, ₹400 net, ₹40 delivery. Free delivery at ₹500. Empty payable zero. ₹44.02 regression passed. | PASS |
| V1 | Keyboard, pointer lock, camera switching and touch controls | Chrome movement, pointer lock, first/third person and mobile joystick tests passed. | PASS |
| V2 | Prevent fixture and wall penetration | Simulated sprint steps from clear sides of tested floor-plan fixtures and four boundaries returned no collision violations. | PASS |
| V3 | Inspect, rotate, limit quantity, reserve and return stock | Product dialog, disabled over-stock selection, max quantity and removal checks completed. | PASS |
| V4 | Review basket at four checkout counters | Keyboard/button tests showed the expected checkout dialogs. Guest flow reached sign-in to order. | PASS |
| V5 | Draw WebGL frames while walking | 1000 × 650 Chrome, map marker ready in 2,158 ms. During a three-second W-key sample, 60.35 animation callbacks/s and 60.35 intervals/s containing WebGL draw calls, p95 interval 18 ms, no context loss. | PASS |

The 15 Playwright cases include multiple assertions. Table rows also summarize separate API and integration cases and should not be added together as a test count. Intentional 402, 403, 409, 503 and aborted network calls are negative tests. Chrome's 3D timing is a single local sample with SwiftShader fallback enabled. It measures JS submission, not completed GPU presentation, display smoothness or an agreed performance budget.

## Repeat the audit

Run from the repository root in PowerShell with Node, Chrome, the frontend dependencies, JDK 21 and MySQL 8.0 tools available. Set JAVA_HOME to the JDK first. The wrapper expects the default Windows MySQL 8.0 bin directory or a -MySqlBin argument. Use a private test environment without external email credentials.

```powershell
node tests/audit.mjs
Push-Location frontend
npm.cmd ls --depth=0
npm.cmd run build
Pop-Location
Push-Location backend
.\mvnw.cmd -B -ntp verify
$env:VM_REGRESSION='1'
powershell.exe -NoProfile -File .\verify-api.ps1 -Integration
Remove-Item Env:VM_REGRESSION
Pop-Location
```

Stop on a nonzero exit. The verification script owns temporary accounts, data and processes. Do not point the integration or API scripts at real customer data. The separate customer journey runs inside integration.mjs. Run another frontend build before distributing dist because browser tests generate screenshots there.

## Open issues and boundaries

- The lazy store chunk is 997,797 bytes before transfer compression. Vite warned about chunks above 500 kB. Profile loading on throttled networks before splitting Three.js. Chrome also logged the THREE.Clock deprecation warning. No related runtime failure was observed.
- Chrome only. No physical mobile device, Firefox, Safari, sustained GPU, memory leak, many-user load or accessibility certification. Width checks cannot catch every clipped control. No guaranteed minimum FPS.
- External SMTP, real payments, production GPS, map tiles, public DNS, TLS and hosted deployment were not exercised. Local email confirmation, simulated payments, mocked map tiles and geolocation were used. Compose syntax validation does not verify container startup.
- Security checks cover selected application controls and negative cases. No independent penetration test, backend vulnerability feed, rate-limit assessment or secrets rotation. No upgrade of an existing production database or backup restoration test.
- Static references and served routes were checked. No exhaustive crawl of third-party links, dynamically supplied product URLs or every combination of user roles and UI states. SQL reconciliation covers the integration fixtures before the separate API suite, not every historic order.


## Follow-up deployment rehearsal · 18 December 2026

Run `powershell.exe -NoProfile -File deployment/rehearse.ps1` from the repository root with Docker Desktop, Compose supporting !override, Node 22, installed frontend dependencies, Chrome and port 5199 free. It uses a new random Compose project, separate data volumes, test-only credentials and loopback HTTP. It removes the rehearsal containers and volumes on exit. The host database is never mounted. The deployment checks use the Docker build and Caddy proxy, separate from the Vite preview on 5177.

| Check | Expected | Observed | Result |
|---|---|---|---|
| Initial MySQL 8.4 setup | Clean database becomes healthy | Error 1141 when removing a schema grant during initialization. The stack stopped before API readiness. | FAIL, corrected |
| Fresh install after grant fix | Seed and start with restricted runtime account | Two fresh installations succeeded after resetting grants for only the container app account and escaping the schema underscore. Each served 72 products. | PASS |
| Browser smoke | CSP allows the shop and 3D assets | Chrome entered the store, collected a basket, displayed 72 product cards and loaded admin login without captured errors. | PASS |
| Cache and authorization | Protect user data and cache versioned files | Anonymous admin, driver and cart requests returned 401 and no-store. HTML required revalidation. Hashed JavaScript was immutable. Missing asset returned 404. Frame embedding denied by CSP. | PASS |
| Local catalog concurrency | 120 successful reads per run, six clients, 12 products per page and 72 total | Both runs returned the expected records. First median 26.54 ms, p95 49.95 ms. Second median 22.64 ms, p95 31.18 ms. | PASS |
| Restricted database writes | Register, log in, deny admin, create COD order once and restore stock on cancellation | Customer dashboard access to admin returned 403. ₹160 order created, replay returned 409, one unit deducted and restored. | PASS |
| Frontend production packages | Check current npm feed | npm audit --omit=dev reported zero known vulnerabilities in this run. No coverage of Maven, OS packages or development dependencies. | PASS |

The concurrency test is a brief local read burst including response parsing. It cannot establish production throughput or sustained performance. Production HTTPS, external mail, payment providers, third-party maps and public hosting remain untested. Docker changes apply to new installations. Existing MySQL volumes do not rerun initialization scripts. Keep credentials private and back up existing databases before a deployment.

## Store interactions follow-up

The updated isolated run passed 17 Playwright tests and 45 API operations. See backend/target/trolley-audit.log until build cleanup. An initial trolley test timed out during work on the fridge state initialization. After correction, the focused test and the complete rerun passed.

- store-life.spec.js pushed a trolley down the aisle, switched camera and carrier modes, closed and reopened F3, added a product and checked the retained quantity. The initial avatar view obscured the trolley. A shoulder offset improved visibility in the final [Chrome preview](docs/trolley-view.png).
- fridges.spec.js checked the four labels, selected a product at each refrigerator and verified the back-wall collision limit. The UI test checks door controls, not pixel-perfect panel travel.
- Shoppers were visible in Chrome screenshots. Their individual routes and player avoidance were not independently asserted. A three-second walking sample measured 55.61 WebGL draw intervals per second with p95 frame interval 22.7 ms and marker readiness 2,850 ms. The earlier sample was about 60 intervals per second. Single local samples cannot isolate the cause of the difference.
## 2026-12-19 | Existing TiDB Starter, local application

| Check | Expected | Observed | Result |
| --- | --- | --- | --- |
| Production builds | Successful Java 21 Maven verify and Vite build | Both exited successfully. Vite warned about large chunks | Pass |
| Dedicated login and verified TLS | Authenticated read using hostname verification | MySQL client and Java Connector/J read the catalog and product_stock | Pass |
| Schema and locks | 22 tables, one view, 27 foreign keys, product and mail queue locking queries accepted | Counts match. SELECT FOR UPDATE followed by rollback succeeded | Pass |
| Catalog and inventory | Seed data intact | 12 categories, 88 products, 88 placements, 16 aisles, 16 shelves, 1094 units, zero negative balances | Pass |
| Guest Chrome | Render images, pick an item, retain in basket, open mobile menu | Images decoded, collected basket, added Green apples in 3D, found in cart, width 390px without overflow. No captured page exceptions or HTTP errors | Pass |

To repeat the guest check, run a local backend on 127.0.0.1 port 18089 with VM_MAIL_ENABLED=false. Build frontend with VITE_API_BASE_URL=/api, then run node cloud-read-check.mjs from frontend with Chrome installed and port 5197 free. The test assumes the original seed catalog and blocks non-GET API calls. It uses software WebGL and does not benchmark GPU performance.

Pending on deployed hosts: HTTPS, CORS, JWT, admin provisioning, checkout, concurrent writes, stock deduction, order tracking, driver assignment and delivery verification. Earlier isolated runs do not establish these results on TiDB.
