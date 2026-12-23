-- Adicional comprado junto com a oferta (somado no mesmo link de pagamento).
ALTER TABLE orders ADD COLUMN addon_cents integer NOT NULL DEFAULT 0 CHECK (addon_cents >= 0);
ALTER TABLE orders ADD COLUMN addon_name text;
