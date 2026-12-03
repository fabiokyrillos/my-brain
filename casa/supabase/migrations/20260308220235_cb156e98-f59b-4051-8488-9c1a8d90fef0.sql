
-- Countries reference table (for destinations)
CREATE TABLE public.countries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text,
  flag_emoji text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read countries" ON public.countries FOR SELECT TO authenticated USING (true);

-- Destinations
CREATE TABLE public.destinations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  country_id uuid REFERENCES public.countries(id),
  description text,
  cover_image_url text,
  default_currency text DEFAULT 'USD',
  is_active boolean NOT NULL DEFAULT false,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.destinations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own destinations" ON public.destinations FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Subdestinations
CREATE TABLE public.subdestinations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  destination_id uuid REFERENCES public.destinations(id) ON DELETE CASCADE,
  parent_subdestination_id uuid REFERENCES public.subdestinations(id) ON DELETE CASCADE,
  description text,
  cover_image_url text,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.subdestinations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own subdestinations" ON public.subdestinations FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Travel categories
CREATE TABLE public.travel_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  color text NOT NULL DEFAULT '#3b82f6',
  icon text,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.travel_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own travel_categories" ON public.travel_categories FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Travel tags
CREATE TABLE public.travel_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  color text NOT NULL DEFAULT '#8b5cf6',
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.travel_tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own travel_tags" ON public.travel_tags FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Tips
CREATE TABLE public.tips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  personal_notes text,
  destination_id uuid NOT NULL REFERENCES public.destinations(id) ON DELETE CASCADE,
  subdestination_id uuid REFERENCES public.subdestinations(id) ON DELETE SET NULL,
  cost text,
  priority text NOT NULL DEFAULT 'medium',
  status text NOT NULL DEFAULT 'want_to_go',
  is_touristic boolean NOT NULL DEFAULT false,
  is_must_see boolean NOT NULL DEFAULT false,
  source text,
  source_url text,
  maps_url text,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.tips ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own tips" ON public.tips FOR ALL TO authenticated USING (auth.uid() = created_by) WITH CHECK (auth.uid() = created_by);

-- Tip categories junction
CREATE TABLE public.tip_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tip_id uuid NOT NULL REFERENCES public.tips(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.travel_categories(id) ON DELETE CASCADE,
  UNIQUE(tip_id, category_id)
);
ALTER TABLE public.tip_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own tip_categories" ON public.tip_categories FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM public.tips WHERE tips.id = tip_categories.tip_id AND tips.created_by = auth.uid())
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.tips WHERE tips.id = tip_categories.tip_id AND tips.created_by = auth.uid())
);

-- Tip tags junction
CREATE TABLE public.tip_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tip_id uuid NOT NULL REFERENCES public.tips(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.travel_tags(id) ON DELETE CASCADE,
  UNIQUE(tip_id, tag_id)
);
ALTER TABLE public.tip_tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own tip_tags" ON public.tip_tags FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM public.tips WHERE tips.id = tip_tags.tip_id AND tips.created_by = auth.uid())
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.tips WHERE tips.id = tip_tags.tip_id AND tips.created_by = auth.uid())
);

-- Tip photos
CREATE TABLE public.tip_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tip_id uuid NOT NULL REFERENCES public.tips(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'external',
  url text NOT NULL,
  storage_path text,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.tip_photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own tip_photos" ON public.tip_photos FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM public.tips WHERE tips.id = tip_photos.tip_id AND tips.created_by = auth.uid())
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.tips WHERE tips.id = tip_photos.tip_id AND tips.created_by = auth.uid())
);

-- Stores
CREATE TABLE public.stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_name text NOT NULL,
  logo_url text,
  website_url text,
  notes text,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own stores" ON public.stores FOR ALL TO authenticated USING (auth.uid() = created_by) WITH CHECK (auth.uid() = created_by);

-- Shopping items
CREATE TABLE public.shopping_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_name text NOT NULL,
  category text,
  image_url text,
  notes text,
  priority text DEFAULT 'medium',
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shopping_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own shopping_items" ON public.shopping_items FOR ALL TO authenticated USING (auth.uid() = created_by) WITH CHECK (auth.uid() = created_by);

-- Shopping item destinations junction
CREATE TABLE public.shopping_item_destinations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shopping_item_id uuid NOT NULL REFERENCES public.shopping_items(id) ON DELETE CASCADE,
  destination_id uuid NOT NULL REFERENCES public.destinations(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(shopping_item_id, destination_id)
);
ALTER TABLE public.shopping_item_destinations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own shopping_item_destinations" ON public.shopping_item_destinations FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM public.shopping_items WHERE shopping_items.id = shopping_item_destinations.shopping_item_id AND shopping_items.created_by = auth.uid())
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.shopping_items WHERE shopping_items.id = shopping_item_destinations.shopping_item_id AND shopping_items.created_by = auth.uid())
);

-- Store prices
CREATE TABLE public.store_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shopping_item_id uuid NOT NULL REFERENCES public.shopping_items(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  destination_id uuid NOT NULL REFERENCES public.destinations(id) ON DELETE CASCADE,
  price numeric NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  link text,
  notes text,
  last_checked_date date,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(shopping_item_id, store_id, destination_id)
);
ALTER TABLE public.store_prices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own store_prices" ON public.store_prices FOR ALL TO authenticated USING (auth.uid() = created_by) WITH CHECK (auth.uid() = created_by);

-- Exchange rates
CREATE TABLE public.exchange_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_currency text NOT NULL,
  to_currency text NOT NULL,
  rate numeric NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid NOT NULL,
  UNIQUE(from_currency, to_currency, user_id)
);
ALTER TABLE public.exchange_rates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own exchange_rates" ON public.exchange_rates FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Price history
CREATE TABLE public.price_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_price_id uuid REFERENCES public.store_prices(id) ON DELETE SET NULL,
  shopping_item_id uuid NOT NULL REFERENCES public.shopping_items(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  destination_id uuid NOT NULL REFERENCES public.destinations(id) ON DELETE CASCADE,
  price numeric NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  recorded_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.price_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own price_history" ON public.price_history FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM public.shopping_items WHERE shopping_items.id = price_history.shopping_item_id AND shopping_items.created_by = auth.uid())
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.shopping_items WHERE shopping_items.id = price_history.shopping_item_id AND shopping_items.created_by = auth.uid())
);

-- Travel shopping lists
CREATE TABLE public.travel_shopping_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  destination_id uuid REFERENCES public.destinations(id) ON DELETE SET NULL,
  description text,
  is_completed boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.travel_shopping_lists ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own travel_shopping_lists" ON public.travel_shopping_lists FOR ALL TO authenticated USING (auth.uid() = created_by) WITH CHECK (auth.uid() = created_by);

-- Travel shopping list items
CREATE TABLE public.travel_shopping_list_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shopping_list_id uuid NOT NULL REFERENCES public.travel_shopping_lists(id) ON DELETE CASCADE,
  shopping_item_id uuid REFERENCES public.shopping_items(id) ON DELETE SET NULL,
  custom_name text,
  quantity integer NOT NULL DEFAULT 1,
  is_checked boolean NOT NULL DEFAULT false,
  notes text,
  priority integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.travel_shopping_list_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users CRUD own travel_shopping_list_items" ON public.travel_shopping_list_items FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM public.travel_shopping_lists WHERE travel_shopping_lists.id = travel_shopping_list_items.shopping_list_id AND travel_shopping_lists.created_by = auth.uid())
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.travel_shopping_lists WHERE travel_shopping_lists.id = travel_shopping_list_items.shopping_list_id AND travel_shopping_lists.created_by = auth.uid())
);

-- Tip photos storage bucket
INSERT INTO storage.buckets (id, name, public) VALUES ('tip-photos', 'tip-photos', true);

-- Storage policies for tip-photos bucket
CREATE POLICY "Users upload tip photos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'tip-photos');
CREATE POLICY "Anyone can view tip photos" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'tip-photos');
CREATE POLICY "Users delete own tip photos" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'tip-photos' AND (auth.uid())::text = (storage.foldername(name))[1]);

-- Seed countries table
INSERT INTO public.countries (name, code, flag_emoji) VALUES
('Afeganistão','AF','🇦🇫'),('Albânia','AL','🇦🇱'),('Argélia','DZ','🇩🇿'),('Andorra','AD','🇦🇩'),('Angola','AO','🇦🇴'),
('Antígua e Barbuda','AG','🇦🇬'),('Argentina','AR','🇦🇷'),('Armênia','AM','🇦🇲'),('Austrália','AU','🇦🇺'),('Áustria','AT','🇦🇹'),
('Azerbaijão','AZ','🇦🇿'),('Bahamas','BS','🇧🇸'),('Bahrein','BH','🇧🇭'),('Bangladesh','BD','🇧🇩'),('Barbados','BB','🇧🇧'),
('Belarus','BY','🇧🇾'),('Bélgica','BE','🇧🇪'),('Belize','BZ','🇧🇿'),('Benin','BJ','🇧🇯'),('Butão','BT','🇧🇹'),
('Bolívia','BO','🇧🇴'),('Bósnia e Herzegovina','BA','🇧🇦'),('Botsuana','BW','🇧🇼'),('Brasil','BR','🇧🇷'),('Brunei','BN','🇧🇳'),
('Bulgária','BG','🇧🇬'),('Burkina Faso','BF','🇧🇫'),('Burundi','BI','🇧🇮'),('Cabo Verde','CV','🇨🇻'),('Camboja','KH','🇰🇭'),
('Camarões','CM','🇨🇲'),('Canadá','CA','🇨🇦'),('Rep. Centro-Africana','CF','🇨🇫'),('Chade','TD','🇹🇩'),('Chile','CL','🇨🇱'),
('China','CN','🇨🇳'),('Colômbia','CO','🇨🇴'),('Comores','KM','🇰🇲'),('Congo','CG','🇨🇬'),('Rep. Dem. Congo','CD','🇨🇩'),
('Costa Rica','CR','🇨🇷'),('Costa do Marfim','CI','🇨🇮'),('Croácia','HR','🇭🇷'),('Cuba','CU','🇨🇺'),('Chipre','CY','🇨🇾'),
('República Tcheca','CZ','🇨🇿'),('Dinamarca','DK','🇩🇰'),('Djibuti','DJ','🇩🇯'),('Dominica','DM','🇩🇲'),('Rep. Dominicana','DO','🇩🇴'),
('Equador','EC','🇪🇨'),('Egito','EG','🇪🇬'),('El Salvador','SV','🇸🇻'),('Guiné Equatorial','GQ','🇬🇶'),('Eritreia','ER','🇪🇷'),
('Estônia','EE','🇪🇪'),('Eswatini','SZ','🇸🇿'),('Etiópia','ET','🇪🇹'),('Fiji','FJ','🇫🇯'),('Finlândia','FI','🇫🇮'),
('França','FR','🇫🇷'),('Gabão','GA','🇬🇦'),('Gâmbia','GM','🇬🇲'),('Geórgia','GE','🇬🇪'),('Alemanha','DE','🇩🇪'),
('Gana','GH','🇬🇭'),('Grécia','GR','🇬🇷'),('Granada','GD','🇬🇩'),('Guatemala','GT','🇬🇹'),('Guiné','GN','🇬🇳'),
('Guiné-Bissau','GW','🇬🇼'),('Guiana','GY','🇬🇾'),('Haiti','HT','🇭🇹'),('Honduras','HN','🇭🇳'),('Hungria','HU','🇭🇺'),
('Islândia','IS','🇮🇸'),('Índia','IN','🇮🇳'),('Indonésia','ID','🇮🇩'),('Irã','IR','🇮🇷'),('Iraque','IQ','🇮🇶'),
('Irlanda','IE','🇮🇪'),('Israel','IL','🇮🇱'),('Itália','IT','🇮🇹'),('Jamaica','JM','🇯🇲'),('Japão','JP','🇯🇵'),
('Jordânia','JO','🇯🇴'),('Cazaquistão','KZ','🇰🇿'),('Quênia','KE','🇰🇪'),('Kiribati','KI','🇰🇮'),('Coreia do Norte','KP','🇰🇵'),
('Coreia do Sul','KR','🇰🇷'),('Kuwait','KW','🇰🇼'),('Quirguistão','KG','🇰🇬'),('Laos','LA','🇱🇦'),('Letônia','LV','🇱🇻'),
('Líbano','LB','🇱🇧'),('Lesoto','LS','🇱🇸'),('Libéria','LR','🇱🇷'),('Líbia','LY','🇱🇾'),('Liechtenstein','LI','🇱🇮'),
('Lituânia','LT','🇱🇹'),('Luxemburgo','LU','🇱🇺'),('Madagascar','MG','🇲🇬'),('Malawi','MW','🇲🇼'),('Malásia','MY','🇲🇾'),
('Maldivas','MV','🇲🇻'),('Mali','ML','🇲🇱'),('Malta','MT','🇲🇹'),('Ilhas Marshall','MH','🇲🇭'),('Mauritânia','MR','🇲🇷'),
('Maurício','MU','🇲🇺'),('México','MX','🇲🇽'),('Micronésia','FM','🇫🇲'),('Moldávia','MD','🇲🇩'),('Mônaco','MC','🇲🇨'),
('Mongólia','MN','🇲🇳'),('Montenegro','ME','🇲🇪'),('Marrocos','MA','🇲🇦'),('Moçambique','MZ','🇲🇿'),('Mianmar','MM','🇲🇲'),
('Namíbia','NA','🇳🇦'),('Nauru','NR','🇳🇷'),('Nepal','NP','🇳🇵'),('Holanda','NL','🇳🇱'),('Nova Zelândia','NZ','🇳🇿'),
('Nicarágua','NI','🇳🇮'),('Níger','NE','🇳🇪'),('Nigéria','NG','🇳🇬'),('Macedônia do Norte','MK','🇲🇰'),('Noruega','NO','🇳🇴'),
('Omã','OM','🇴🇲'),('Paquistão','PK','🇵🇰'),('Palau','PW','🇵🇼'),('Palestina','PS','🇵🇸'),('Panamá','PA','🇵🇦'),
('Papua Nova Guiné','PG','🇵🇬'),('Paraguai','PY','🇵🇾'),('Peru','PE','🇵🇪'),('Filipinas','PH','🇵🇭'),('Polônia','PL','🇵🇱'),
('Portugal','PT','🇵🇹'),('Catar','QA','🇶🇦'),('Romênia','RO','🇷🇴'),('Rússia','RU','🇷🇺'),('Ruanda','RW','🇷🇼'),
('São Cristóvão e Nevis','KN','🇰🇳'),('Santa Lúcia','LC','🇱🇨'),('São Vicente e Granadinas','VC','🇻🇨'),('Samoa','WS','🇼🇸'),
('San Marino','SM','🇸🇲'),('São Tomé e Príncipe','ST','🇸🇹'),('Arábia Saudita','SA','🇸🇦'),('Senegal','SN','🇸🇳'),('Sérvia','RS','🇷🇸'),
('Seicheles','SC','🇸🇨'),('Serra Leoa','SL','🇸🇱'),('Singapura','SG','🇸🇬'),('Eslováquia','SK','🇸🇰'),('Eslovênia','SI','🇸🇮'),
('Ilhas Salomão','SB','🇸🇧'),('Somália','SO','🇸🇴'),('África do Sul','ZA','🇿🇦'),('Sudão do Sul','SS','🇸🇸'),('Espanha','ES','🇪🇸'),
('Sri Lanka','LK','🇱🇰'),('Sudão','SD','🇸🇩'),('Suriname','SR','🇸🇷'),('Suécia','SE','🇸🇪'),('Suíça','CH','🇨🇭'),
('Síria','SY','🇸🇾'),('Taiwan','TW','🇹🇼'),('Tajiquistão','TJ','🇹🇯'),('Tanzânia','TZ','🇹🇿'),('Tailândia','TH','🇹🇭'),
('Timor-Leste','TL','🇹🇱'),('Togo','TG','🇹🇬'),('Tonga','TO','🇹🇴'),('Trinidad e Tobago','TT','🇹🇹'),('Tunísia','TN','🇹🇳'),
('Turquia','TR','🇹🇷'),('Turcomenistão','TM','🇹🇲'),('Tuvalu','TV','🇹🇻'),('Uganda','UG','🇺🇬'),('Ucrânia','UA','🇺🇦'),
('Emirados Árabes','AE','🇦🇪'),('Reino Unido','GB','🇬🇧'),('Estados Unidos','US','🇺🇸'),('Uruguai','UY','🇺🇾'),('Uzbequistão','UZ','🇺🇿'),
('Vanuatu','VU','🇻🇺'),('Vaticano','VA','🇻🇦'),('Venezuela','VE','🇻🇪'),('Vietnã','VN','🇻🇳'),('Iêmen','YE','🇾🇪'),
('Zâmbia','ZM','🇿🇲'),('Zimbábue','ZW','🇿🇼');
