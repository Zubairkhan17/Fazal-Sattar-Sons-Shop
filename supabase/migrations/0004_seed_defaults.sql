-- ============================================================================
-- Fazal Sattar & Sons — Rice Business Management System
-- Migration 0004: Default Business Settings, Markas & Expense Categories
-- ============================================================================

INSERT INTO public.business_settings (business_name, tagline, kg_per_bag, default_low_stock_threshold)
SELECT 'Fazal Sattar & Sons', 'Wholesale & Retail Rice Merchants', 20, 20
WHERE NOT EXISTS (SELECT 1 FROM public.business_settings);

-- Default manageable Rice Markas (all start at 0 bags; owner can add/edit/disable)
INSERT INTO public.rice_markas (name, description, low_stock_threshold)
VALUES
  ('Super Kernel', 'Premium long-grain Basmati Super Kernel', 20),
  ('1121', 'Extra-long grain 1121 Steam/Sella Basmati', 20),
  ('Kainat', 'Kainat Basmati variety', 20),
  ('IRRI-6', 'Non-Basmati IRRI-6 white rice', 20)
ON CONFLICT (name) DO NOTHING;

-- Default manageable Expense Categories
INSERT INTO public.expense_categories (name)
VALUES
  ('Transport'),
  ('Labour'),
  ('Electricity'),
  ('Shop expenses'),
  ('Loading/unloading'),
  ('Maintenance'),
  ('Other')
ON CONFLICT (name) DO NOTHING;
