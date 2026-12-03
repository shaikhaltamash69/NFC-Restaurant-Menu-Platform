-- seed.sql
-- Seeds 1 demo Indian restaurant ("Bombay Spice House", slug: bombay-spice-house)
-- Safe to run multiple times (uses fixed UUIDs + ON CONFLICT DO NOTHING)

do $$
declare
  v_rest_id uuid := '11111111-1111-4111-8111-111111111111';
  v_cat_starters uuid := '22222222-2222-4222-8222-222222222201';
  v_cat_tandoor uuid := '22222222-2222-4222-8222-222222222202';
  v_cat_mains uuid := '22222222-2222-4222-8222-222222222203';
  v_cat_breads uuid := '22222222-2222-4222-8222-222222222204';
  v_cat_desserts uuid := '22222222-2222-4222-8222-222222222205';
  v_cat_drinks uuid := '22222222-2222-4222-8222-222222222206';

  v_item_paneer uuid := '33333333-3333-4333-8333-333333333301';
  v_item_samosa uuid := '33333333-3333-4333-8333-333333333302';
  v_item_chicken_tikka uuid := '33333333-3333-4333-8333-333333333303';
  v_item_butter_chicken uuid := '33333333-3333-4333-8333-333333333304';
  v_item_dal_makhani uuid := '33333333-3333-4333-8333-333333333305';
  v_item_palak_paneer uuid := '33333333-3333-4333-8333-333333333306';
  v_item_biryani uuid := '33333333-3333-4333-8333-333333333307';
  v_item_garlic_naan uuid := '33333333-3333-4333-8333-333333333308';
  v_item_gulab_jamun uuid := '33333333-3333-4333-8333-333333333309';
  v_item_mango_lassi uuid := '33333333-3333-4333-8333-333333333310';
  v_item_masala_chai uuid := '33333333-3333-4333-8333-333333333311';
  v_item_egg_bhurji uuid := '33333333-3333-4333-8333-333333333312';

  v_offer_starters uuid := '44444444-4444-4444-8444-444444444401';
  v_offer_special uuid := '44444444-4444-4444-8444-444444444402';
begin
  insert into public.restaurants (
    id, name, slug, description, cuisine, address, city, phone, whatsapp,
    google_maps_url, instagram_url, website_url, opening_hours, theme,
    currency, status, show_sold_out
  ) values (
    v_rest_id,
    'Bombay Spice House',
    'bombay-spice-house',
    'Modern North Indian & Coastal kitchen serving slow-simmered curries, charcoal tandoor classics, and house-made chai.',
    array['North Indian', 'Mughlai', 'Coastal'],
    '14 Carter Road, Bandra West',
    'Mumbai',
    '+91 98201 55432',
    '+919820155432',
    'https://maps.google.com/?q=Bandra+West+Mumbai',
    'https://instagram.com/bombayspicehouse',
    'https://bombayspicehouse.example.com',
    '{"mon_sun":"11:30 AM – 11:30 PM"}'::jsonb,
    '{"primary":"#c2410c","font":"plus_jakarta"}'::jsonb,
    'INR',
    'active',
    true
  ) on conflict (id) do nothing;

  insert into public.categories (id, restaurant_id, name, name_i18n, sort_order, is_visible) values
    (v_cat_starters, v_rest_id, 'Starters', '{"hi":"शुरुआत (स्टार्टर्स)","mr":"स्टार्टर्स"}'::jsonb, 1, true),
    (v_cat_tandoor, v_rest_id, 'Tandoor & Kebabs', '{"hi":"तंदूर और कबाब","mr":"तंदूर आणि कबाब"}'::jsonb, 2, true),
    (v_cat_mains, v_rest_id, 'Mains & Curries', '{"hi":"मुख्य व्यंजन","mr":"मुख्य जेवण"}'::jsonb, 3, true),
    (v_cat_breads, v_rest_id, 'Breads & Biryani', '{"hi":"रोटी और बिरयानी","mr":"रोटी आणि बिर्याणी"}'::jsonb, 4, true),
    (v_cat_desserts, v_rest_id, 'Desserts', '{"hi":"मिठाई","mr":"गोड पदार्थ"}'::jsonb, 5, true),
    (v_cat_drinks, v_rest_id, 'Drinks & Chai', '{"hi":"पेय और चाय","mr":"पेये आणि चहा"}'::jsonb, 6, true)
  on conflict (id) do nothing;

  insert into public.items (
    id, restaurant_id, category_id, name, name_i18n, description, description_i18n,
    base_price, diet, spice_level, tags, allergens, is_available, is_visible, sort_order, status
  ) values
    (
      v_item_samosa, v_rest_id, v_cat_starters,
      'Punjabi Samosa Chaat', '{"hi":"पंजाबी समोसा चाट","mr":"पंजाबी समोसा चाट"}'::jsonb,
      'Crisp potato-pea samosas crushed with spiced chickpeas, yoghurt, tamarind & mint chutney.',
      '{"hi":"दही, इमली और पुदीने की चटनी के साथ कुरकुरा समोसा चाट।"}'::jsonb,
      195.00, 'veg', 2, array['bestseller'], array['gluten','dairy'], true, true, 1, 'published'
    ),
    (
      v_item_egg_bhurji, v_rest_id, v_cat_starters,
      'Mumbai Street Egg Bhurji', '{"hi":"मुंबई एग भुर्जी","mr":"मुंबई अंडा भुर्जी"}'::jsonb,
      'Soft scrambled eggs tossed with charred onions, green chillies, coriander & buttered pav.',
      '{"hi":"मक्खन पाव के साथ मसालेदार भुर्जी।"}'::jsonb,
      210.00, 'egg', 2, array['new'], array['gluten','dairy'], true, true, 2, 'published'
    ),
    (
      v_item_paneer, v_rest_id, v_cat_tandoor,
      'Malai Paneer Tikka', '{"hi":"मलाई पनीर टिक्का","mr":"मलाई पनीर टिक्का"}'::jsonb,
      'Cottage cheese marinated in cashew cream, cardamom & green chilli, charred in clay tandoor.',
      '{"hi":"काजू क्रीम और इलायची में मैरिनेट किया हुआ पनीर टिक्का।"}'::jsonb,
      340.00, 'veg', 1, array['bestseller','chefs_special'], array['dairy','nuts'], true, true, 1, 'published'
    ),
    (
      v_item_chicken_tikka, v_rest_id, v_cat_tandoor,
      'Old Delhi Chicken Tikka', '{"hi":"पुरानी दिल्ली चिकन टिक्का","mr":"ओल्ड दिल्ली चिकन टिक्का"}'::jsonb,
      'Boneless chicken thighs marinated overnight in Kashmiri chilli, hung curd & roasted cumin.',
      '{"hi":"कश्मीरी मिर्च और दही में मैरिनेट किया हुआ तंदूरी चिकन।"}'::jsonb,
      390.00, 'non_veg', 2, array['bestseller'], array['dairy'], true, true, 2, 'published'
    ),
    (
      v_item_butter_chicken, v_rest_id, v_cat_mains,
      'Smoked Butter Chicken', '{"hi":"स्मोक्ड बटर चिकन","mr":"स्मोक्ड बटर चिकन"}'::jsonb,
      'Tandoor-roasted chicken simmered in velvety tomato-fenugreek makhani gravy with white butter.',
      '{"hi":"टमाटर और कसूरी मेथी की मखनी ग्रेवी में बटर चिकन।"}'::jsonb,
      440.00, 'non_veg', 1, array['bestseller','chefs_special'], array['dairy','nuts'], true, true, 1, 'published'
    ),
    (
      v_item_dal_makhani, v_rest_id, v_cat_mains,
      '24-Hour Dal Makhani', '{"hi":"24 घंटे की दाल मखनी","mr":"२४ तासांची डाळ मखनी"}'::jsonb,
      'Whole black urad lentils slow-simmered overnight over charcoal with cream and ginger.',
      '{"hi":"धीमी आंच पर पकी क्रीमी काली उड़द दाल।"}'::jsonb,
      320.00, 'veg', 1, array['bestseller'], array['dairy'], true, true, 2, 'published'
    ),
    (
      v_item_palak_paneer, v_rest_id, v_cat_mains,
      'Lasooni Palak Paneer', '{"hi":"लसूनी पालक पनीर","mr":"लसूनी पालक पनीर"}'::jsonb,
      'Fresh baby spinach puree tempered with golden burnt garlic and soft house paneer.',
      '{"hi":"भुने लहसुन के तड़के के साथ ताज़ा पालक पनीर।"}'::jsonb,
      340.00, 'veg', 1, array[]::text[], array['dairy'], false, true, 3, 'published'
    ),
    (
      v_item_biryani, v_rest_id, v_cat_breads,
      'Awadhi Subz Dum Biryani', '{"hi":"अवधी सब्ज़ दम बिरयानी","mr":"अवधी व्हेज दम बिर्याणी"}'::jsonb,
      'Aged basmati rice slow-cooked on dum with saffron, caramelised onions, mint & mirchi ka salan.',
      '{"hi":"केसर और पुदीने के साथ दम पर पकी बासमती बिरयानी।"}'::jsonb,
      360.00, 'vegan', 2, array['chefs_special'], array[]::text[], true, true, 1, 'published'
    ),
    (
      v_item_garlic_naan, v_rest_id, v_cat_breads,
      'Burnt Garlic Butter Naan', '{"hi":"गार्लिक बटर नान","mr":"गार्लिक बटर नान"}'::jsonb,
      'Hand-stretched tandoori flatbread brushed with roasted garlic and cultured butter.',
      '{"hi":"भुने लहसुन और मक्खन से बना नरम नान।"}'::jsonb,
      95.00, 'veg', 0, array['bestseller'], array['gluten','dairy'], true, true, 2, 'published'
    ),
    (
      v_item_gulab_jamun, v_rest_id, v_cat_desserts,
      'Warm Gulab Jamun with Rabri', '{"hi":"गर्म गुलाब जामुन रबड़ी","mr":"गरम गुलाब जामून रबडी"}'::jsonb,
      'Two khoya dumplings soaked in rose-cardamom syrup, served with chilled saffron rabri.',
      '{"hi":"केसर रबड़ी के साथ गर्म गुलाब जामुन।"}'::jsonb,
      180.00, 'veg', 0, array['bestseller'], array['dairy','nuts'], true, true, 1, 'published'
    ),
    (
      v_item_mango_lassi, v_rest_id, v_cat_drinks,
      'Alphonso Mango Lassi', '{"hi":"अल्फांसो आम लस्सी","mr":"हापूस आंबा लस्सी"}'::jsonb,
      'Ratnagiri Alphonso mango churned with thick farm dahi and crushed pistachios.',
      '{"hi":"रत्नागिरी आम और ताज़े दही की मीठी लस्सी।"}'::jsonb,
      165.00, 'veg', 0, array['new'], array['dairy','nuts'], true, true, 1, 'published'
    ),
    (
      v_item_masala_chai, v_rest_id, v_cat_drinks,
      'Cutting Masala Chai', '{"hi":"कटिंग मसाला चाय","mr":"कटिंग मसाला चहा"}'::jsonb,
      'Assam CTC brewed with crushed ginger, green cardamom, cinnamon & fresh milk.',
      '{"hi":"अदरक और इलायची वाली कड़क मसाला चाय।"}'::jsonb,
      70.00, 'veg', 0, array['bestseller'], array['dairy'], true, true, 2, 'published'
    )
  on conflict (id) do nothing;

  -- Variants (Half / Full)
  insert into public.item_variants (item_id, label, price, sort_order) values
    (v_item_butter_chicken, 'Half', 290.00, 1),
    (v_item_butter_chicken, 'Full', 440.00, 2),
    (v_item_dal_makhani, 'Half', 210.00, 1),
    (v_item_dal_makhani, 'Full', 320.00, 2),
    (v_item_biryani, 'Regular', 360.00, 1),
    (v_item_biryani, 'Family Handi', 650.00, 2)
  on conflict do nothing;

  -- Add-ons
  insert into public.item_addons (item_id, label, price, sort_order) values
    (v_item_butter_chicken, 'Extra Butter Naan', 75.00, 1),
    (v_item_biryani, 'Extra Burhani Raita', 50.00, 1),
    (v_item_samosa, 'Extra Tamarind Chutney', 25.00, 1)
  on conflict do nothing;

  -- Active Offer: 20% off on Starters
  insert into public.offers (
    id, restaurant_id, title, description, discount_type, discount_value, scope,
    starts_at, ends_at, is_active
  ) values (
    v_offer_starters,
    v_rest_id,
    '20% Off All Starters',
    'Enjoy 20% off every starter to kick off your meal.',
    'percent',
    20.00,
    'category',
    now() - interval '1 day',
    now() + interval '90 days',
    true
  ) on conflict (id) do nothing;

  insert into public.offer_targets (offer_id, category_id)
  values (v_offer_starters, v_cat_starters)
  on conflict do nothing;

  -- Active Offer: Flat ₹50 off Smoked Butter Chicken
  insert into public.offers (
    id, restaurant_id, title, description, discount_type, discount_value, scope,
    starts_at, ends_at, is_active
  ) values (
    v_offer_special,
    v_rest_id,
    '₹50 Off Butter Chicken',
    'House favourite weekend treat.',
    'flat',
    50.00,
    'items',
    now() - interval '1 day',
    now() + interval '90 days',
    true
  ) on conflict (id) do nothing;

  insert into public.offer_targets (offer_id, item_id)
  values (v_offer_special, v_item_butter_chicken)
  on conflict do nothing;

  -- Today's Special
  insert into public.daily_specials (
    restaurant_id, item_id, title, description, valid_date, expires_at
  ) values (
    v_rest_id,
    v_item_paneer,
    'Chef''s Today''s Special: Malai Paneer Tikka',
    'Charred fresh over mango-wood coals, served with smoked mint emulsion.',
    current_date,
    now() + interval '30 days'
  ) on conflict do nothing;

  -- Sample Menu Views
  insert into public.menu_views (restaurant_id, viewed_at, source, user_agent) values
    (v_rest_id, now() - interval '2 hours', 'nfc', 'Mozilla/5.0 (Linux; Android 14)'),
    (v_rest_id, now() - interval '1 hour', 'nfc', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5)'),
    (v_rest_id, now() - interval '35 minutes', 'qr', 'Mozilla/5.0 (Linux; Android 13)'),
    (v_rest_id, now() - interval '10 minutes', 'nfc', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)')
  on conflict do nothing;
end $$;
