-- 003_seed_data.sql
-- Demo data for Bombay Spice House

-- Insert demo developer profile (you'll need to create this user via Neon Auth signup first)
-- For now, we'll just insert the restaurant and menu data

-- Insert demo restaurant
insert into public.restaurants (
  id,
  name,
  slug,
  description,
  cuisine,
  address,
  city,
  phone,
  whatsapp,
  google_maps_url,
  instagram_url,
  opening_hours,
  status
) values (
  'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid,
  'Bombay Spice House',
  'bombay-spice-house',
  'Authentic Indian cuisine with a modern twist. Family recipes passed down through generations.',
  array['Indian', 'North Indian', 'Street Food'],
  '123 MG Road, Fort',
  'Mumbai',
  '+91 22 1234 5678',
  '+91 98765 43210',
  'https://maps.google.com/?q=Bombay+Spice+House',
  'https://instagram.com/bombayspicehouse',
  '{"monday": "11:00-23:00", "tuesday": "11:00-23:00", "wednesday": "11:00-23:00", "thursday": "11:00-23:00", "friday": "11:00-23:30", "saturday": "11:00-23:30", "sunday": "11:00-22:00"}'::jsonb,
  'active'
) on conflict (id) do nothing;

-- Insert categories
insert into public.categories (id, restaurant_id, name, name_i18n, sort_order) values
  ('c1000000-0000-0000-0000-000000000001'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'Starters', '{"hi": "शुरुआती", "mr": "स्टार्टर्स"}'::jsonb, 1),
  ('c1000000-0000-0000-0000-000000000002'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'Main Course', '{"hi": "मुख्य व्यंजन", "mr": "मुख्य जेवण"}'::jsonb, 2),
  ('c1000000-0000-0000-0000-000000000003'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'Breads', '{"hi": "रोटी", "mr": "भाकरी"}'::jsonb, 3),
  ('c1000000-0000-0000-0000-000000000004'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'Beverages', '{"hi": "पेय", "mr": "पेय"}'::jsonb, 4),
  ('c1000000-0000-0000-0000-000000000005'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'Desserts', '{"hi": "मिठाई", "mr": "मिठाई"}'::jsonb, 5)
on conflict (id) do nothing;

-- Insert items
insert into public.items (id, restaurant_id, category_id, name, description, base_price, diet, spice_level, tags, sort_order) values
  -- Starters
  ('i1000000-0000-0000-0000-000000000001'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'c1000000-0000-0000-0000-000000000001'::uuid, 
   'Paneer Tikka', 'Cottage cheese marinated in spices and grilled', 280.00, 'veg', 2, array['Bestseller'], 1),
  ('i1000000-0000-0000-0000-000000000002'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'c1000000-0000-0000-0000-000000000001'::uuid,
   'Chicken Tikka', 'Tender chicken pieces marinated and grilled', 320.00, 'non_veg', 3, array['Bestseller'], 2),
  ('i1000000-0000-0000-0000-000000000003'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'c1000000-0000-0000-0000-000000000001'::uuid,
   'Samosa Chaat', 'Crispy samosas topped with chickpeas and chutneys', 180.00, 'veg', 1, array['Chef''s Special'], 3),
  
  -- Main Course
  ('i1000000-0000-0000-0000-000000000004'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'c1000000-0000-0000-0000-000000000002'::uuid,
   'Butter Chicken', 'Creamy tomato-based chicken curry', 450.00, 'non_veg', 2, array['Bestseller'], 1),
  ('i1000000-0000-0000-0000-000000000005'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'c1000000-0000-0000-0000-000000000002'::uuid,
   'Paneer Butter Masala', 'Rich and creamy paneer curry', 380.00, 'veg', 2, array['Bestseller'], 2),
  ('i1000000-0000-0000-0000-000000000006'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'c1000000-0000-0000-0000-000000000002'::uuid,
   'Biryani', 'Fragrant basmati rice with spices', 420.00, 'non_veg', 3, array['Chef''s Special'], 3),
  
  -- Breads
  ('i1000000-0000-0000-0000-000000000007'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'c1000000-0000-0000-0000-000000000003'::uuid,
   'Butter Naan', 'Soft leavened bread with butter', 60.00, 'veg', 0, array[], 1),
  ('i1000000-0000-0000-0000-000000000008'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'c1000000-0000-0000-0000-000000000003'::uuid,
   'Garlic Naan', 'Naan with fresh garlic and cilantro', 80.00, 'veg', 0, array[], 2),
  ('i1000000-0000-0000-0000-000000000009'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'c1000000-0000-0000-0000-000000000003'::uuid,
   'Tandoori Roti', 'Whole wheat flatbread', 40.00, 'veg', 0, array[], 3),
  
  -- Beverages
  ('i1000000-0000-0000-0000-00000000000a'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'c1000000-0000-0000-0000-000000000004'::uuid,
   'Mango Lassi', 'Sweet yogurt drink with mango', 120.00, 'veg', 0, array[], 1),
  ('i1000000-0000-0000-0000-00000000000b'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'c1000000-0000-0000-0000-000000000004'::uuid,
   'Masala Chai', 'Spiced Indian tea', 60.00, 'veg', 0, array[], 2),
  
  -- Desserts
  ('i1000000-0000-0000-0000-00000000000c'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'c1000000-0000-0000-0000-000000000005'::uuid,
   'Gulab Jamun', 'Soft milk dumplings in sugar syrup', 150.00, 'veg', 0, array[], 1),
  ('i1000000-0000-0000-0000-00000000000d'::uuid, 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid, 'c1000000-0000-0000-0000-000000000005'::uuid,
   'Kulfi', 'Traditional Indian ice cream', 180.00, 'veg', 0, array[], 2)
on conflict (id) do nothing;

-- Add variants for Biryani
insert into public.item_variants (item_id, label, price, sort_order) values
  ('i1000000-0000-0000-0000-000000000006'::uuid, 'Chicken Biryani', 420.00, 1),
  ('i1000000-0000-0000-0000-000000000006'::uuid, 'Veg Biryani', 350.00, 2),
  ('i1000000-0000-0000-0000-000000000006'::uuid, 'Mutton Biryani', 520.00, 3)
on conflict do nothing;

-- Add an active offer (20% off on starters)
insert into public.offers (
  id,
  restaurant_id,
  title,
  description,
  discount_type,
  discount_value,
  scope,
  starts_at,
  ends_at,
  is_active
) values (
  'o1000000-0000-0000-0000-000000000001'::uuid,
  'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid,
  '20% Off on Starters',
  'Get 20% discount on all starter items',
  'percent',
  20.00,
  'category',
  now() - interval '1 day',
  now() + interval '7 days',
  true
) on conflict (id) do nothing;

-- Link offer to starters category
insert into public.offer_targets (offer_id, category_id) values
  ('o1000000-0000-0000-0000-000000000001'::uuid, 'c1000000-0000-0000-0000-000000000001'::uuid)
on conflict do nothing;

-- Add today's special
insert into public.daily_specials (
  restaurant_id,
  item_id,
  title,
  description,
  valid_date,
  expires_at
) values (
  'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid,
  'i1000000-0000-0000-0000-000000000004'::uuid,
  'Today''s Special: Butter Chicken',
  'Our signature butter chicken at a special price today!',
  current_date,
  current_date + interval '1 day' - interval '1 second'
) on conflict do nothing;

-- Add some sample menu views
insert into public.menu_views (restaurant_id, source, viewed_at) 
select 
  'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid,
  case when random() < 0.5 then 'nfc' else 'qr' end,
  now() - (random() * interval '7 days')
from generate_series(1, 50);
