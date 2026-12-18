USE virtualmart_db;
INSERT INTO roles(code,name) VALUES('DRIVER','Delivery partner') ON DUPLICATE KEY UPDATE code=roles.code;
CREATE TABLE IF NOT EXISTS deliveries(
 order_id BIGINT UNSIGNED PRIMARY KEY,
 driver_id BIGINT UNSIGNED NOT NULL,
 assigned_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 latitude DECIMAL(9,6), longitude DECIMAL(9,6), located_at DATETIME(6),
 code_hash VARCHAR(80), expires_at DATETIME(6), attempts INT NOT NULL DEFAULT 0,
 delivered_at DATETIME(6),
 FOREIGN KEY(order_id) REFERENCES orders(id),
 FOREIGN KEY(driver_id) REFERENCES users(id),
 INDEX ix_driver_active(driver_id,delivered_at)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS order_events(
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 order_id BIGINT UNSIGNED NOT NULL,
 kind VARCHAR(32) NOT NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 message_body TEXT,
 mail_state ENUM('NONE','QUEUED','LOCAL','SENT','FAILED') NOT NULL DEFAULT 'NONE',
 retries INT NOT NULL DEFAULT 0,
 retry_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 FOREIGN KEY(order_id) REFERENCES orders(id),
 INDEX ix_mail(mail_state,retry_at)
) ENGINE=InnoDB;
