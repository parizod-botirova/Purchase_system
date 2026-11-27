-- "Tovar qaytarildi" (decision 2026-11-27): set the first time goods are marked non-compliant at
-- step 8 and never cleared, so the list still shows the return after the resent goods are accepted.
ALTER TABLE purchase_deliveries ADD COLUMN goods_returned boolean NOT NULL DEFAULT false;
-- Earlier returns are only known while the goods are still non-compliant.
UPDATE purchase_deliveries SET goods_returned = true WHERE goods_compliant = false;
