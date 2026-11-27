-- 014_plan_position_quantity: FEAT-05 addition (developer decision 2026-11-25, Figma "Yangi reja
-- qo'shish"). How much is to be bought, as the department wrote it ("60 dona", "120 kg").
-- Free text: the Figma form has one field, and units vary by subject. Optional for old rows.
ALTER TABLE plan_positions ADD COLUMN quantity text;
ALTER TABLE plan_positions
  ADD CONSTRAINT ck_plan_positions_quantity CHECK (quantity IS NULL OR length(quantity) BETWEEN 1 AND 100);
