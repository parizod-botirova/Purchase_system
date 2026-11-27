-- Steps 4 and 6 renamed (decision 2026-11-27): both are the accountant's transfers to the
-- exchange, so the names now say which money moves — the deposit (returned at step 10) or the
-- contract payment. The seed skips existing rows, so existing databases are updated here.
UPDATE stage_definitions
   SET name_uz = 'Garov mablag''ini o''tkazish', name_ru = 'Перечисление залога', name_en = 'Deposit transfer'
 WHERE stage_no = 4;
UPDATE stage_definitions
   SET name_uz = 'Shartnoma to''lovi', name_ru = 'Оплата по договору', name_en = 'Contract payment'
 WHERE stage_no = 6;
