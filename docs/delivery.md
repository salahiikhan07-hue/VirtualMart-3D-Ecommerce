# VirtualMart delivery

Run Start VirtualMart.cmd on the configured Windows PC. Open http://127.0.0.1:5177/admin and create a delivery account in Drivers. In Orders, confirm the order, assign the driver, pack the order, then mark it shipped.

Use /delivery in a second browser session. Sign in as the assigned driver. Location sharing requires permission and HTTPS or loopback. Stop sharing when finished. Customers can open My Orders at /orders and choose Track order. Opening the map sends location information to OpenStreetMap. Updates use polling while the app is open.

At handoff the customer requests a delivery code and gives it to the driver. The driver enters it and confirms delivery. Codes expire after ten minutes and allow five attempts. Record COD payments only after collecting cash. Use Analytics to download the sales CSV.

## Hosting a separate installation

Use a server with Docker Compose, DNS pointing at the server and ports 80 and 443 available. Copy deployment/.env.example to deployment/.env privately. Set VM_DOMAIN to the hostname and generate independent random 64-character hexadecimal strings for DB_PASSWORD, JWT_SECRET and VM_ADMIN_SETUP_KEY. Keep these private. Disable the setup key after creating the first administrator and recreate the API service.

From the repository root run

    docker compose -f deployment/compose.yaml --env-file deployment/.env up -d --build

This initializes a separate database on first use. Back up the database before upgrades. For existing installations apply migrations/004_delivery.sql from the database directory using the MySQL client before starting the updated API. Stop with the same compose command replacing up -d --build with down. Preserve the volumes.

Order confirmations stay in the app by default. For external delivery configure VM_MAIL_FROM, SPRING_MAIL_HOST, SPRING_MAIL_PORT, SPRING_MAIL_USERNAME and SPRING_MAIL_PASSWORD privately in the deployment environment. The container configuration requires authenticated SMTP with STARTTLS. Use a test mailbox before enabling production mail.
