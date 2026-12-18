USE virtualmart_db;
SET NAMES utf8mb4;
DROP TEMPORARY TABLE IF EXISTS vm_more;
CREATE TEMPORARY TABLE vm_more (
 sku VARCHAR(40) PRIMARY KEY, aisle VARCHAR(40), title VARCHAR(100), category_slug VARCHAR(80),
 x DECIMAL(9,4), z DECIMAL(9,4), yaw INT, slot_no INT, name VARCHAR(150),
 pack VARCHAR(50), price DECIMAL(12,2), description VARCHAR(500)
);
INSERT INTO vm_more VALUES
('VM-048','pantry','Pantry staples','groceries',-5,-8.35,0,1,'Moong dal','1 kg',138,'Split yellow lentils for khichdi and dal.'),
('VM-049','pantry','Pantry staples','groceries',-5,-8.35,0,2,'Kabuli chana','500 g',86,'Large chickpeas for chole and salads.'),
('VM-050','pantry','Pantry staples','groceries',-5,-8.35,0,3,'Red rajma','500 g',99,'Red kidney beans for slow cooked curries.'),
('VM-051','pantry','Pantry staples','groceries',-5,-8.35,0,4,'Brown rice','1 kg',148,'Wholegrain rice with a nutty flavour.'),
('VM-052','pantry','Pantry staples','groceries',-5,-8.35,0,5,'Ragi flour','500 g',58,'Stone ground finger millet for rotis.'),
('VM-053','pantry','Pantry staples','groceries',-5,-8.35,0,6,'Pearl millet','1 kg',92,'Whole bajra for porridge and khichdi.'),
('VM-054','spice','Spice bazaar','groceries',5,-8.35,0,1,'Turmeric','100 g',39,'Golden turmeric powder.'),
('VM-055','spice','Spice bazaar','groceries',5,-8.35,0,2,'Chilli powder','100 g',59,'Ground red chillies for curries.'),
('VM-056','spice','Spice bazaar','groceries',5,-8.35,0,3,'Cumin seeds','100 g',78,'Fragrant whole jeera.'),
('VM-057','spice','Spice bazaar','groceries',5,-8.35,0,4,'Garam masala','100 g',89,'Warming blend of roasted spices.'),
('VM-058','spice','Spice bazaar','groceries',5,-8.35,0,5,'Black pepper','100 g',119,'Whole black peppercorns.'),
('VM-059','spice','Spice bazaar','groceries',5,-8.35,0,6,'Coriander','100 g',44,'Freshly ground coriander seeds.'),
('VM-060','breakfast','Breakfast','groceries',-8.95,1.1,90,1,'Corn flakes','500 g',195,'Golden toasted corn flakes.'),
('VM-061','breakfast','Breakfast','groceries',-8.95,1.1,90,2,'Fruit muesli','400 g',265,'Rolled grains with raisins and almonds.'),
('VM-062','breakfast','Breakfast','groceries',-8.95,1.1,90,3,'Honey','250 g',155,'Floral honey for toast and tea.'),
('VM-063','breakfast','Breakfast','groceries',-8.95,1.1,90,4,'Peanut butter','340 g',189,'Crunchy roasted peanut spread.'),
('VM-064','breakfast','Breakfast','groceries',-8.95,1.1,90,5,'Berry jam','200 g',110,'Mixed berry breakfast preserve.'),
('VM-065','breakfast','Breakfast','groceries',-8.95,1.1,90,6,'Instant coffee','100 g',245,'Rich roasted coffee granules.'),
('VM-066','sweet','Sweet treats','snacks',8.95,1.1,-90,1,'Choco cookies','150 g',75,'Cocoa biscuits with chocolate chips.'),
('VM-067','sweet','Sweet treats','snacks',8.95,1.1,-90,2,'Coconut bites','120 g',69,'Toasted coconut and jaggery bites.'),
('VM-068','sweet','Sweet treats','snacks',8.95,1.1,-90,3,'Almond bars','180 g',135,'Nutty almond and oat bars.'),
('VM-069','sweet','Sweet treats','snacks',8.95,1.1,-90,4,'Butter biscuits','200 g',68,'Crumbly golden tea biscuits.'),
('VM-070','sweet','Sweet treats','snacks',8.95,1.1,-90,5,'Chikki','200 g',95,'Crunchy peanut brittle with jaggery.'),
('VM-071','sweet','Sweet treats','snacks',8.95,1.1,-90,6,'Vanilla wafers','100 g',55,'Crisp vanilla cream wafers.');
START TRANSACTION;
INSERT INTO products(category_id,sku,name,pack_size,price,mrp,description)
SELECT c.id,m.sku,m.name,m.pack,m.price,m.price,m.description FROM vm_more m
JOIN categories c ON c.slug=m.category_slug
LEFT JOIN products p ON p.sku=m.sku WHERE p.id IS NULL ORDER BY m.sku;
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
SELECT sh.id,p.id,m.slot_no,(m.slot_no-3.5)*sh.width_m/6,1.157,sh.depth_m/2-0.16,2
FROM vm_more m JOIN products p ON p.sku=m.sku JOIN store_shelves sh ON sh.code=CONCAT('S-',m.aisle)
WHERE NOT EXISTS(SELECT 1 FROM product_shelf_positions pos WHERE pos.product_id=p.id)
AND NOT EXISTS(SELECT 1 FROM product_shelf_positions pos WHERE pos.shelf_id=sh.id AND pos.slot_number=m.slot_no);
COMMIT;
DROP TEMPORARY TABLE vm_more;
