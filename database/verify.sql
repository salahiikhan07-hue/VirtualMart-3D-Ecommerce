USE virtualmart_db;
SELECT VERSION() AS mysql_version, DATABASE() AS active_database;
SELECT COUNT(*) AS expected_22_tables FROM information_schema.tables
WHERE table_schema=DATABASE() AND table_type='BASE TABLE';
SELECT COUNT(*) AS foreign_keys FROM information_schema.referential_constraints
WHERE constraint_schema=DATABASE();
SELECT c.name,COUNT(p.id) AS products, SUM(st.stock_quantity) AS units
FROM categories c JOIN products p ON p.category_id=c.id
JOIN product_stock st ON st.product_id=p.id
GROUP BY c.id,c.name ORDER BY c.name;
SELECT COUNT(*) AS products, MIN(price) AS min_inr,MAX(price) AS max_inr FROM products;
SELECT COUNT(*) AS shelf_positions, COUNT(DISTINCT product_id) AS placed_products FROM product_shelf_positions;
SELECT COUNT(*) AS negative_balances FROM product_stock WHERE stock_quantity<0;
SELECT p.sku,p.name,s.code,s.origin_x+pos.local_x AS world_x,
 s.origin_y+pos.local_y AS world_y,s.origin_z+pos.local_z AS world_z
FROM products p JOIN product_shelf_positions pos ON pos.product_id=p.id
JOIN store_shelves s ON s.id=pos.shelf_id WHERE s.yaw_degrees=0
ORDER BY p.sku LIMIT 4;
