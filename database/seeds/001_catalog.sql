-- Safe to rerun. Stable SKU suffixes 000..029 match the original React IDs.
USE virtualmart_db;
SET NAMES utf8mb4;
SET time_zone = '+00:00';
DROP TEMPORARY TABLE IF EXISTS vm_seed;
CREATE TEMPORARY TABLE vm_seed (
  sku VARCHAR(40) PRIMARY KEY, category_slug VARCHAR(80), name VARCHAR(150),
  pack_size VARCHAR(50), price DECIMAL(12,2), mrp DECIMAL(12,2),
  opening_qty INT, description VARCHAR(500), slot_no INT, model_key VARCHAR(50)
) ENGINE=InnoDB;
INSERT INTO vm_seed VALUES
  ('VM-000', 'fruits', 'Strawberries', '250 g', 120.00, 150.00, 8, 'Sweet red berries for desserts and breakfast bowls.', 1, 'produce'),
  ('VM-001', 'vegetables', 'Fresh broccoli', '1 head', 65.00, 65.00, 10, 'Firm green florets for steaming or stir-frying.', 1, 'produce'),
  ('VM-002', 'groceries', 'Basmati rice', '1 kg', 165.00, 165.00, 12, 'Aromatic long-grain rice for pulao and biryani.', 1, 'pack'),
  ('VM-003', 'dairy', 'Whole milk', '1 L', 75.00, 75.00, 14, 'Full cream milk for tea, coffee and cooking.', 1, 'bottle'),
  ('VM-004', 'beverages', 'Orange juice', '500 ml', 90.00, 100.00, 16, 'Orange juice with pulp, best served chilled.', 1, 'bottle'),
  ('VM-005', 'snacks', 'Potato chips', '100 g', 45.00, 45.00, 8, 'Thin salted potato slices with a crisp bite.', 1, 'pack'),
  ('VM-006', 'personal-care', 'Rose hand wash', '250 ml', 110.00, 110.00, 10, 'Rose scented liquid soap with a pump dispenser.', 1, 'bottle'),
  ('VM-007', 'household-essentials', 'Laundry liquid', '1 L', 220.00, 220.00, 12, 'Liquid laundry detergent for daily washes.', 1, 'bottle'),
  ('VM-008', 'groceries', 'Oats', '500 g', 95.00, 95.00, 14, 'Rolled breakfast oats for porridge or overnight soaking.', 2, 'pack'),
  ('VM-009', 'groceries', 'Pasta', '500 g', 110.00, 110.00, 16, 'Durum wheat penne for salads and sauces.', 3, 'pack'),
  ('VM-010', 'groceries', 'Flour', '1 kg', 60.00, 60.00, 8, 'Whole wheat atta for soft rotis and parathas.', 4, 'pack'),
  ('VM-011', 'dairy', 'Cream', '200 ml', 85.00, 85.00, 10, 'Fresh cream for curries and desserts.', 2, 'bottle'),
  ('VM-012', 'dairy', 'Kefir', '500 ml', 115.00, 115.00, 12, 'Cultured milk drink with a mild tang.', 3, 'bottle'),
  ('VM-013', 'beverages', 'Lime soda', '500 ml', 55.00, 55.00, 14, 'Sparkling lime drink for serving over ice.', 2, 'bottle'),
  ('VM-014', 'beverages', 'Cola', '500 ml', 50.00, 50.00, 16, 'Carbonated cola in a resealable bottle.', 3, 'bottle'),
  ('VM-015', 'beverages', 'Mango juice', '500 ml', 80.00, 80.00, 8, 'Mango drink with a smooth fruity finish.', 4, 'bottle'),
  ('VM-016', 'snacks', 'Corn pops', '80 g', 40.00, 40.00, 10, 'Crunchy puffed corn with light seasoning.', 2, 'pack'),
  ('VM-017', 'snacks', 'Snack bites', '100 g', 55.00, 55.00, 12, 'Savoury multigrain bites in a sharing pouch.', 3, 'pack'),
  ('VM-018', 'snacks', 'Crisps', '100 g', 65.00, 65.00, 14, 'Masala flavoured crisps for teatime.', 4, 'pack'),
  ('VM-019', 'household-essentials', 'Pure detergent', '1 L', 190.00, 190.00, 16, 'Liquid fabric detergent for everyday clothes.', 2, 'bottle'),
  ('VM-020', 'household-essentials', 'Floor cleaner', '1 L', 150.00, 150.00, 8, 'Citrus scented liquid cleaner for tiled floors.', 3, 'bottle'),
  ('VM-021', 'household-essentials', 'Liquid soap', '500 ml', 100.00, 100.00, 10, 'Liquid hand soap refill for pump bottles.', 4, 'bottle'),
  ('VM-022', 'fruits', 'Oranges', '500 g', 65.00, 65.00, 12, 'Juicy sweet oranges for snacking and squeezing.', 2, 'produce'),
  ('VM-023', 'fruits', 'Green apples', '500 g', 130.00, 130.00, 14, 'Tart green apples for baking and salads.', 3, 'produce'),
  ('VM-024', 'fruits', 'Lemons', '250 g', 40.00, 40.00, 16, 'Fresh yellow lemons for drinks and marinades.', 4, 'produce'),
  ('VM-025', 'fruits', 'Red apples', '500 g', 115.00, 115.00, 8, 'Sweet crisp apples for lunchboxes.', 5, 'produce'),
  ('VM-026', 'vegetables', 'Tomatoes', '500 g', 45.00, 45.00, 10, 'Ripe tomatoes for gravies and chutneys.', 2, 'produce'),
  ('VM-027', 'vegetables', 'Green peppers', '250 g', 55.00, 55.00, 12, 'Green capsicum for curries and stir-fries.', 3, 'produce'),
  ('VM-028', 'vegetables', 'Yellow peppers', '250 g', 75.00, 75.00, 14, 'Sweet yellow capsicum for salads and roasting.', 4, 'produce'),
  ('VM-029', 'vegetables', 'Limes', '250 g', 35.00, 35.00, 16, 'Fresh green limes for dressings and beverages.', 5, 'produce'),
  ('VM-030', 'fruits', 'Robusta bananas', '6 pieces', 48.00, 48.00, 8, 'Ripe bananas for smoothies and breakfast.', 6, 'produce'),
  ('VM-031', 'vegetables', 'Carrots', '500 g', 39.00, 39.00, 10, 'Firm orange carrots for salads and sabzi.', 6, 'produce'),
  ('VM-032', 'groceries', 'Toor dal', '1 kg', 179.00, 179.00, 12, 'Split pigeon peas for dal and sambar.', 5, 'pack'),
  ('VM-033', 'groceries', 'Sunflower oil', '1 L', 154.00, 154.00, 14, 'Refined cooking oil in a sealed pouch.', 6, 'pack'),
  ('VM-034', 'dairy', 'Paneer', '200 g', 98.00, 98.00, 16, 'Fresh cottage cheese for grilling and curries.', 4, 'bottle'),
  ('VM-035', 'dairy', 'Plain curd', '400 g', 48.00, 48.00, 8, 'Set curd for raita and curd rice.', 5, 'bottle'),
  ('VM-036', 'dairy', 'Salted butter', '100 g', 62.00, 62.00, 10, 'Creamy butter for toast and cooking.', 6, 'bottle'),
  ('VM-037', 'beverages', 'Coconut water', '200 ml', 49.00, 49.00, 12, 'Tender coconut water in a single serve carton.', 5, 'bottle'),
  ('VM-038', 'beverages', 'Assam tea', '250 g', 135.00, 135.00, 14, 'Strong black tea leaves for masala chai.', 6, 'bottle'),
  ('VM-039', 'snacks', 'Roasted peanuts', '200 g', 70.00, 70.00, 16, 'Dry roasted peanuts with a pinch of salt.', 5, 'pack'),
  ('VM-040', 'snacks', 'Khakhra', '200 g', 85.00, 85.00, 8, 'Thin roasted wheat crisps with cumin.', 6, 'pack'),
  ('VM-041', 'personal-care', 'Neem soap', '125 g', 48.00, 48.00, 10, 'Neem scented bathing bar.', 2, 'bottle'),
  ('VM-042', 'personal-care', 'Aloe shampoo', '180 ml', 145.00, 145.00, 12, 'Aloe scented daily shampoo.', 3, 'bottle'),
  ('VM-043', 'personal-care', 'Mint toothpaste', '150 g', 105.00, 105.00, 14, 'Fresh mint toothpaste in a squeeze tube.', 4, 'bottle'),
  ('VM-044', 'personal-care', 'Body lotion', '200 ml', 189.00, 189.00, 16, 'Light moisturising lotion for daily use.', 5, 'bottle'),
  ('VM-045', 'personal-care', 'Soft toothbrush', '1 piece', 55.00, 55.00, 8, 'Soft bristles and a textured grip.', 6, 'bottle'),
  ('VM-046', 'household-essentials', 'Dishwashing gel', '500 ml', 119.00, 119.00, 10, 'Lemon scented gel for dishes and utensils.', 5, 'bottle'),
  ('VM-047', 'household-essentials', 'Kitchen towels', '2 rolls', 149.00, 149.00, 12, 'Absorbent paper towels for kitchen spills.', 6, 'bottle');

START TRANSACTION;
INSERT INTO roles (code,name) VALUES ('CUSTOMER','Customer'),('ADMIN','Administrator'),('CASHIER','Cashier')
ON DUPLICATE KEY UPDATE code=roles.code;

INSERT INTO categories (slug,name) VALUES
  ('fruits','Fruits'),
  ('vegetables','Vegetables'),
  ('groceries','Groceries'),
  ('dairy','Dairy'),
  ('beverages','Beverages'),
  ('snacks','Snacks'),
  ('personal-care','Personal Care'),
  ('household-essentials','Household Essentials')
ON DUPLICATE KEY UPDATE slug=categories.slug;

INSERT INTO products(category_id,sku,name,pack_size,price,mrp,description)
SELECT c.id,s.sku,s.name,s.pack_size,s.price,s.mrp,s.description
FROM vm_seed s JOIN categories c ON c.slug=s.category_slug
LEFT JOIN products p ON p.sku=s.sku WHERE p.id IS NULL ORDER BY s.sku;

INSERT INTO inventory_transactions(product_id,event_key,reason,quantity_delta)
SELECT p.id,CONCAT('opening:',p.sku),'OPENING',s.opening_qty
FROM vm_seed s JOIN products p ON p.sku=s.sku
WHERE NOT EXISTS (SELECT 1 FROM inventory_transactions t WHERE t.product_id=p.id);

INSERT INTO product_3d_assets(product_id,asset_format,asset_uri)
SELECT p.id,'PROCEDURAL',CONCAT('procedural:',s.model_key,'/',p.sku)
FROM vm_seed s JOIN products p ON p.sku=s.sku
WHERE NOT EXISTS (SELECT 1 FROM product_3d_assets a WHERE a.product_id=p.id AND a.lod=0);

INSERT INTO store_aisles(code,name,category_id)
SELECT CONCAT('A-',c.slug),c.name,c.id FROM categories c
WHERE EXISTS (SELECT 1 FROM vm_seed s WHERE s.category_slug=c.slug)
AND NOT EXISTS (SELECT 1 FROM store_aisles a WHERE a.code=CONCAT('A-',c.slug));

INSERT INTO store_shelves(aisle_id,code,origin_x,origin_y,origin_z,width_m,depth_m)
SELECT a.id,CONCAT('S-',c.slug),
  CASE c.slug WHEN 'fruits' THEN -3.9
    WHEN 'vegetables' THEN 3.9
    WHEN 'groceries' THEN -3.9
    WHEN 'dairy' THEN 0
    WHEN 'beverages' THEN -3.9
    WHEN 'snacks' THEN 3.9
    WHEN 'personal-care' THEN 8.6
    WHEN 'household-essentials' THEN 3.9 END,
  0, CASE c.slug WHEN 'fruits' THEN 3
    WHEN 'vegetables' THEN 3
    WHEN 'groceries' THEN -1
    WHEN 'dairy' THEN -11
    WHEN 'beverages' THEN -5
    WHEN 'snacks' THEN -1
    WHEN 'personal-care' THEN -5
    WHEN 'household-essentials' THEN -5 END,
  CASE c.slug WHEN 'dairy' THEN 8 WHEN 'personal-care' THEN 3 ELSE 5 END,
  IF(c.slug IN ('dairy','fruits','vegetables'),1.5,1.4)
FROM store_aisles a JOIN categories c ON c.id=a.category_id AND a.code=CONCAT('A-',c.slug)
WHERE EXISTS (SELECT 1 FROM vm_seed s WHERE s.category_slug=c.slug)
AND NOT EXISTS (SELECT 1 FROM store_shelves sh WHERE sh.code=CONCAT('S-',c.slug));

-- Product centres local to each fixture, +Z facing. One anchor per product.
INSERT INTO product_shelf_positions(shelf_id,product_id,slot_number,local_x,local_y,local_z,facings)
SELECT sh.id,p.id,s.slot_no,
  (s.slot_no - 3.5) * sh.width_m / 6,
  IF(s.category_slug IN ('fruits','vegetables'),1.12,1.157),
  IF(s.category_slug IN ('fruits','vegetables'),0,sh.depth_m/2-0.16),
  IF(s.category_slug='personal-care',1,2)
FROM vm_seed s JOIN products p ON p.sku=s.sku
JOIN store_shelves sh ON sh.code=CONCAT('S-',s.category_slug)
WHERE NOT EXISTS (SELECT 1 FROM product_shelf_positions pos WHERE pos.shelf_id=sh.id AND pos.product_id=p.id);

COMMIT;
DROP TEMPORARY TABLE vm_seed;
