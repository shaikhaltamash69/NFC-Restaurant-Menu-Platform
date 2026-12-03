-- 003_seed_data_simple.sql
-- Demo data for Bombay Spice House using gen_random_uuid()

-- Insert demo restaurant (using a fixed UUID for reference)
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
) on conflict (id) do update set status = 'active';

-- Store restaurant ID in a variable for reuse
do $$ 
declare
  restaurant_uuid uuid := 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid;
  starters_id uuid := gen_random_uuid();
  mains_id uuid := gen_random_uuid();
  breads_id uuid := gen_random_uuid();
  beverages_id uuid := gen_random_uuid();
  desserts_id uuid := gen_random_uuid();
  
  paneer_tikka_id uuid := gen_random_uuid();
  chicken_tikka_id uuid := gen_random_uuid();
  samosa_id uuid := gen_random_uuid();
  butter_chicken_id uuid := gen_random_uuid();
  paneer_masala_id uuid := gen_random_uuid();
  biryani_id uuid := gen_random_uuid();
  offer_id uuid := gen_random_uuid();
begin
  -- Insert categories
  insert into public.categories (id, restaurant_id, name, name_i18n, sort_order) values
    (starters_id, restaurant_uuid, 'Starters', '{"hi": "शुरुआती", "mr": "स्टार्टर्स"}'::jsonb, 1),
    (mains_id, restaurant_uuid, 'Main Course', '{"hi": "मुख्य व्यंजन", "mr": "मुख्य जेवण"}'::jsonb, 2),
    (breads_id, restaurant_uuid, 'Breads', '{"hi": "रोटी", "mr": "भाकरी"}'::jsonb, 3),
    (beverages_id, restaurant_uuid, 'Beverages', '{"hi": "पेय", "mr": "पेय"}'::jsonb, 4),
    (desserts_id, restaurant_uuid, 'Desserts', '{"hi": "मिठाई", "mr": "मिठाई"}'::jsonb, 5)
  on conflict (id) do nothing;

  -- Insert items
  insert into public.items (id, restaurant_id, category_id, name, description, base_price, diet, spice_level, tags, sort_order) values
    -- Starters
    (paneer_tikka_id, restaurant_uuid, starters_id, 'Paneer Tikka', 'Cottage cheese marinated in spices and grilled', 280.00, 'veg', 2, array['Bestseller'], 1),
    (chicken_tikka_id, restaurant_uuid, starters_id, 'Chicken Tikka', 'Tender chicken pieces marinated and grilled', 320.00, 'non_veg', 3, array['Bestseller'], 2),
    (samosa_id, restaurant_uuid, starters_id, 'Samosa Chaat', 'Crispy samosas topped with chickpeas and chutneys', 180.00, 'veg', 1, array['Chef''s Special'], 3),
    
    -- Main Course
    (butter_chicken_id, restaurant_uuid, mains_id, 'Butter Chicken', 'Creamy tomato-based chicken curry', 450.00, 'non_veg', 2, array['Bestseller'], 1),
    (paneer_masala_id, restaurant_uuid, mains_id, 'Paneer Butter Masala', 'Rich and creamy paneer curry', 380.00, 'veg', 2, array['Bestseller'], 2),
    (biryani_id, restaurant_uuid, mains_id, 'Biryani', 'Fragrant basmati rice with spices', 420.00, 'non_veg', 3, array['Chef''s Special'], 3),
    
    -- Breads
    (gen_random_uuid(), restaurant_uuid, breads_id, 'Butter Naan', 'Soft leavened bread with butter', 60.00, 'veg', 0, array[]::text[], 1),
    (gen_random_uuid(), restaurant_uuid, breads_id, 'Garlic Naan', 'Naan with fresh garlic and cilantro', 80.00, 'veg', 0, array[]::text[], 2),
    (gen_random_uuid(), restaurant_uuid, breads_id, 'Tandoori Roti', 'Whole wheat flatbread', 40.00, 'veg', 0, array[]::text[], 3),
    
    -- Beverages
    (gen_random_uuid(), restaurant_uuid, beverages_id, 'Mango Lassi', 'Sweet yogurt drink with mango', 120.00, 'veg', 0, array[]::text[], 1),
    (gen_random_uuid(), restaurant_uuid, beverages_id, 'Masala Chai', 'Spiced Indian tea', 60.00, 'veg', 0, array[]::text[], 2),
    
    -- Desserts
    (gen_random_uuid(), restaurant_uuid, desserts_id, 'Gulab Jamun', 'Soft milk dumplings in sugar syrup', 150.00, 'veg', 0, array[]::text[], 1),
    (gen_random_uuid(), restaurant_uuid, desserts_id, 'Kulfi', 'Traditional Indian ice cream', 180.00, 'veg', 0, array[]::text[], 2)
  on conflict (id) do nothing;

  -- Add variants for Biryani
  insert into public.item_variants (item_id, label, price, sort_order) values
    (biryani_id, 'Chicken Biryani', 420.00, 1),
    (biryani_id, 'Veg Biryani', 350.00, 2),
    (biryani_id, 'Mutton Biryani', 520.00, 3);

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
    offer_id,
    restaurant_uuid,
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
    (offer_id, starters_id);

  -- Add today's special
  insert into public.daily_specials (
    restaurant_id,
    item_id,
    title,
    description,
    valid_date,
    expires_at
  ) values (
    restaurant_uuid,
    butter_chicken_id,
    'Today''s Special: Butter Chicken',
    'Our signature butter chicken at a special price today!',
    current_date,
    current_date + interval '1 day' - interval '1 second'
  );

  -- Add some sample menu views
  insert into public.menu_views (restaurant_id, source, viewed_at) 
  select 
    restaurant_uuid,
    case when random() < 0.5 then 'nfc' else 'qr' end,
    now() - (random() * interval '7 days')
  from generate_series(1, 50);
  
end $$;
