USE virtualmart_db;
SET NAMES utf8mb4;
DROP TEMPORARY TABLE IF EXISTS vm_more;
CREATE TEMPORARY TABLE vm_more (
 sku VARCHAR(40) PRIMARY KEY, aisle VARCHAR(40), title VARCHAR(100), category_slug VARCHAR(80),
 x DECIMAL(9,4), z DECIMAL(9,4), yaw INT, slot_no INT, name VARCHAR(150),
 pack VARCHAR(50), price DECIMAL(12,2), description VARCHAR(500)
);
INSERT INTO vm_more VALUES
('VM-072','clothing','Clothing','clothing',-13,4,90,1,'Emerald cotton tee','M',449,'Soft cotton crew neck with contrasting cuffs.'),
('VM-073','clothing','Clothing','clothing',-13,4,90,2,'Indigo jersey tee','L',499,'Regular fit short sleeve jersey in deep blue.'),
('VM-074','clothing','Clothing','clothing',-13,4,90,3,'Slate chinos','32 in',1199,'Straight leg cotton twill trousers with side pockets.'),
('VM-075','clothing','Clothing','clothing',-13,4,90,4,'Classic denim jeans','34 in',1399,'Indigo denim jeans with straight legs and contrast stitching.'),
('VM-076','footwear','Footwear','footwear',-13,-4,90,1,'Coral running shoes','UK 7',1799,'Light mesh running shoes with a cushioned sole.'),
('VM-077','footwear','Footwear','footwear',-13,-4,90,2,'Ocean court trainers','UK 8',1499,'Blue low top trainers with a contrast heel.'),
('VM-078','footwear','Footwear','footwear',-13,-4,90,3,'Forest walking shoes','UK 9',1599,'Green walking shoes with padded collars.'),
('VM-079','footwear','Footwear','footwear',-13,-4,90,4,'Graphite sneakers','UK 6',1299,'Charcoal lace up sneakers with white midsoles.'),
('VM-080','bakery','Bakery','bakery',13,4,-90,1,'Sourdough boule','450 g',149,'Rustic round loaf with a golden scored crust.'),
('VM-081','bakery','Bakery','bakery',13,4,-90,2,'Butter croissant','80 g',89,'Flaky butter pastry baked until golden.'),
('VM-082','bakery','Bakery','bakery',13,4,-90,3,'Chocolate doughnut','85 g',75,'Ring doughnut with a chocolate glaze.'),
('VM-083','bakery','Bakery','bakery',13,4,-90,4,'Strawberry cream cake','500 g',549,'Vanilla sponge layered with cream and strawberry topping.'),
('VM-084','frozen','Frozen foods','frozen',13,-4,-90,1,'Vanilla ice cream','500 ml',225,'Creamy vanilla ice cream in a family tub. Keep frozen.'),
('VM-085','frozen','Frozen foods','frozen',13,-4,-90,2,'Mango ice cream','500 ml',245,'Mango ice cream made with fruit pulp. Keep frozen.'),
('VM-086','frozen','Frozen foods','frozen',13,-4,-90,3,'Frozen green peas','500 g',110,'Individually frozen garden peas. Cook before serving.'),
('VM-087','frozen','Frozen foods','frozen',13,-4,-90,4,'Frozen potato fries','750 g',210,'Ready to cook straight cut potato fries. Keep frozen.');
START TRANSACTION;
INSERT INTO categories(slug,name) SELECT 'clothing','Clothing' WHERE NOT EXISTS(SELECT 1 FROM categories WHERE slug='clothing');
INSERT INTO categories(slug,name) SELECT 'footwear','Footwear' WHERE NOT EXISTS(SELECT 1 FROM categories WHERE slug='footwear');
INSERT INTO categories(slug,name) SELECT 'bakery','Bakery' WHERE NOT EXISTS(SELECT 1 FROM categories WHERE slug='bakery');
INSERT INTO categories(slug,name) SELECT 'frozen','Frozen foods' WHERE NOT EXISTS(SELECT 1 FROM categories WHERE slug='frozen');
INSERT INTO products(category_id,sku,name,pack_size,price,mrp,description)
SELECT c.id,m.sku,m.name,m.pack,m.price,m.price,m.description FROM vm_more m
JOIN categories c ON c.slug=m.category_slug
LEFT JOIN products p ON p.sku=m.sku WHERE p.id IS NULL ORDER BY m.sku;
INSERT INTO product_images(product_id,uri,alt_text)
SELECT p.id,CONCAT('/departments/',m.sku,'.webp'),m.name FROM vm_more m JOIN products p ON p.sku=m.sku
WHERE NOT EXISTS(SELECT 1 FROM product_images i WHERE i.product_id=p.id);
INSERT INTO inventory_transactions(product_id,event_key,reason,quantity_delta)
SELECT p.id,CONCAT('opening:',p.sku),'OPENING',10+m.slot_no
FROM vm_more m JOIN products p ON p.sku=m.sku
WHERE NOT EXISTS (SELECT 1 FROM inventory_transactions t WHERE t.product_id=p.id);
INSERT INTO product_3d_assets(product_id,asset_format,asset_uri)
SELECT p.id,'PROCEDURAL',CONCAT('procedural:pack/',p.sku) FROM vm_more m JOIN products p ON p.sku=m.sku
WHERE NOT EXISTS (SELECT 1 FROM product_3d_assets a WHERE a.product_id=p.id AND a.lod=0);
INSERT INTO store_aisles(code,name,category_id)
SELECT CONCAT('A-',m.aisle),m.title,c.id FROM vm_more m JOIN categories c ON c.slug=m.category_slug
WHERE m.slot_no=1 AND NOT EXISTS(SELECT 1 FROM store_aisles a WHERE a.code=CONCAT('A-',m.aisle));
INSERT INTO store_shelves(aisle_id,code,origin_x,origin_y,origin_z,yaw_degrees,width_m,depth_m)
SELECT a.id,CONCAT('S-',m.aisle),m.x,0,m.z,m.yaw,5.2,1.2 FROM vm_more m
JOIN store_aisles a ON a.code=CONCAT('A-',m.aisle)
WHERE m.slot_no=1 AND NOT EXISTS(SELECT 1 FROM store_shelves sh WHERE sh.aisle_id=a.id);
INSERT INTO product_shelf_positions(shelf_id,product_id,slot_number,local_x,local_y,local_z,facings)
SELECT sh.id,p.id,m.slot_no,(m.slot_no-2.5)*sh.width_m/4,IF(m.aisle='clothing',1.32,1.157),0.28,IF(m.aisle='clothing',1,3)
FROM vm_more m JOIN products p ON p.sku=m.sku JOIN store_shelves sh ON sh.code=CONCAT('S-',m.aisle)
WHERE NOT EXISTS(SELECT 1 FROM product_shelf_positions pos WHERE pos.product_id=p.id)
AND NOT EXISTS(SELECT 1 FROM product_shelf_positions pos WHERE pos.shelf_id=sh.id AND pos.slot_number=m.slot_no);
COMMIT;
DROP TEMPORARY TABLE vm_more;
