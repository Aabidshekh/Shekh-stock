-- Preserve the supplier's invoice date independently from the app's receipt timestamp.
ALTER TABLE purchases ADD COLUMN supplier_bill_date TEXT;
