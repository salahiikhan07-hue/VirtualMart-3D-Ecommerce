# VirtualMart administration

Open /admin and sign in with an account assigned ADMIN. The server checks current database roles and account access for every request. Registration only grants CUSTOMER.

## Existing MySQL installation

Back up the database first. In the database directory use the MySQL client with your own migration account and password prompt. Apply migrations/002_checkout.sql if missing, then migrations/003_admin.sql. Fresh databases can use init.sql.

Register a dedicated account through the store. An authorized database operator should verify the account owner's identity and ID before granting access. Replace NULL below with the verified numeric ID. Never assign privileges based solely on an unverified email.

```sql
USE virtualmart_db;
SET @verified_id = NULL;
INSERT INTO user_roles(user_id,role_id)
SELECT u.id,r.id FROM users u CROSS JOIN roles r
WHERE u.id=@verified_id AND u.enabled=1 AND r.code='ADMIN';
```

Restart the updated backend and open /admin. Use separate browser profiles for customers and administrators. The storefront and dashboard share tab authentication.

## Isolated Windows preview

Build the frontend with npm.cmd run build in frontend and the backend with .\\mvnw.cmd package in backend using JDK 21. From backend run

```powershell
powershell.exe -NoProfile -File .\verify-api.ps1 -AdminPreview
```

Press Windows + R and enter `%LOCALAPPDATA%\VirtualMart-Market-Admin.url`. Keep this shortcut private. The form lets you choose your own administrator email and password. The setup key works only until the first admin exists. Use http://127.0.0.1:5176/admin to sign in. The preview expires after two hours along with the disposable accounts. Use the customer shop on the same port in a separate browser profile.

For a permanent installation without an administrator, set VM_ADMIN_SETUP_KEY privately on the server to a cryptographically random value of at least 32 bytes encoded as hex. Select Create admin account and enter the setup key. Unset the variable after provisioning. Existing administrators can add another administrator from the dashboard.

## Operations

- Inventory accepts signed unit adjustments. Low stock means five or fewer units on an active product. Deactivation removes the item from active baskets.
- Product images accept HTTPS URLs or paths under the frontend public directory. A missing image falls back to generated artwork.
- Assignments use shelf-local coordinates in metres. Edit existing slots to replace products. Reopen the store to load changes.
- Confirm pending orders, then mark packed, shipped and delivered. Pending cancellation restores stock. Record cash only after receiving payment for a delivered COD order.
- Revenue counts successful non-demo collections excluding cancelled and refunded orders. Top products count ordered units excluding cancellations and refunds. Reports use the current dashboard snapshot. Refresh to load new activity.
- The dashboard loads the full dataset in one request. Add server-side pagination and aggregated reports before using it for large stores.
