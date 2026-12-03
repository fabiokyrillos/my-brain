
-- Drop old user_id-based policies and create household-based ones

-- EXPENSES
DROP POLICY IF EXISTS "Users delete own expenses" ON public.expenses;
DROP POLICY IF EXISTS "Users insert own expenses" ON public.expenses;
DROP POLICY IF EXISTS "Users read own expenses" ON public.expenses;
DROP POLICY IF EXISTS "Users update own expenses" ON public.expenses;

CREATE POLICY "Household access expenses" ON public.expenses FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- INCOMES
DROP POLICY IF EXISTS "Users delete own incomes" ON public.incomes;
DROP POLICY IF EXISTS "Users insert own incomes" ON public.incomes;
DROP POLICY IF EXISTS "Users read own incomes" ON public.incomes;
DROP POLICY IF EXISTS "Users update own incomes" ON public.incomes;

CREATE POLICY "Household access incomes" ON public.incomes FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- BUDGETS
DROP POLICY IF EXISTS "Users delete own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users insert own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users read own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users update own budgets" ON public.budgets;

CREATE POLICY "Household access budgets" ON public.budgets FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- RECURRING_COSTS
DROP POLICY IF EXISTS "Users delete own recurring_costs" ON public.recurring_costs;
DROP POLICY IF EXISTS "Users insert own recurring_costs" ON public.recurring_costs;
DROP POLICY IF EXISTS "Users read own recurring_costs" ON public.recurring_costs;
DROP POLICY IF EXISTS "Users update own recurring_costs" ON public.recurring_costs;

CREATE POLICY "Household access recurring_costs" ON public.recurring_costs FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- SAVINGS_GOALS
DROP POLICY IF EXISTS "Users delete own savings_goals" ON public.savings_goals;
DROP POLICY IF EXISTS "Users insert own savings_goals" ON public.savings_goals;
DROP POLICY IF EXISTS "Users read own savings_goals" ON public.savings_goals;
DROP POLICY IF EXISTS "Users update own savings_goals" ON public.savings_goals;

CREATE POLICY "Household access savings_goals" ON public.savings_goals FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- ORGANIZATION
DROP POLICY IF EXISTS "Users delete own organization" ON public.organization;
DROP POLICY IF EXISTS "Users insert own organization" ON public.organization;
DROP POLICY IF EXISTS "Users read own organization" ON public.organization;
DROP POLICY IF EXISTS "Users update own organization" ON public.organization;

CREATE POLICY "Household access organization" ON public.organization FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- ORGANIZATION_RECORDS
DROP POLICY IF EXISTS "Users delete own organization_records" ON public.organization_records;
DROP POLICY IF EXISTS "Users insert own organization_records" ON public.organization_records;
DROP POLICY IF EXISTS "Users read own organization_records" ON public.organization_records;
DROP POLICY IF EXISTS "Users update own organization_records" ON public.organization_records;

CREATE POLICY "Household access organization_records" ON public.organization_records FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- SHOPPING_LISTS
DROP POLICY IF EXISTS "Users delete own shopping_lists" ON public.shopping_lists;
DROP POLICY IF EXISTS "Users insert own shopping_lists" ON public.shopping_lists;
DROP POLICY IF EXISTS "Users read own shopping_lists" ON public.shopping_lists;
DROP POLICY IF EXISTS "Users update own shopping_lists" ON public.shopping_lists;

CREATE POLICY "Household access shopping_lists" ON public.shopping_lists FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- SHOPPING_LIST_ITEMS
DROP POLICY IF EXISTS "Users delete own shopping_list_items" ON public.shopping_list_items;
DROP POLICY IF EXISTS "Users insert own shopping_list_items" ON public.shopping_list_items;
DROP POLICY IF EXISTS "Users read own shopping_list_items" ON public.shopping_list_items;
DROP POLICY IF EXISTS "Users update own shopping_list_items" ON public.shopping_list_items;

CREATE POLICY "Household access shopping_list_items" ON public.shopping_list_items FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- IMPORTANT_DATES
DROP POLICY IF EXISTS "Authenticated users CRUD important_dates" ON public.important_dates;

CREATE POLICY "Household access important_dates" ON public.important_dates FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- SHARED_NOTES
DROP POLICY IF EXISTS "Authenticated users CRUD shared_notes" ON public.shared_notes;

CREATE POLICY "Household access shared_notes" ON public.shared_notes FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- MEAL_PLANS
DROP POLICY IF EXISTS "Authenticated users CRUD meal_plans" ON public.meal_plans;

CREATE POLICY "Household access meal_plans" ON public.meal_plans FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- DESTINATIONS
DROP POLICY IF EXISTS "Users CRUD own destinations" ON public.destinations;

CREATE POLICY "Household access destinations" ON public.destinations FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- SUBDESTINATIONS
DROP POLICY IF EXISTS "Users CRUD own subdestinations" ON public.subdestinations;

CREATE POLICY "Household access subdestinations" ON public.subdestinations FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- TIPS
DROP POLICY IF EXISTS "Users CRUD own tips" ON public.tips;

CREATE POLICY "Household access tips" ON public.tips FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- DESTINATION_VISITS
DROP POLICY IF EXISTS "Users CRUD own destination_visits" ON public.destination_visits;

CREATE POLICY "Household access destination_visits" ON public.destination_visits FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- TRAVEL_CATEGORIES
DROP POLICY IF EXISTS "Users CRUD own travel_categories" ON public.travel_categories;

CREATE POLICY "Household access travel_categories" ON public.travel_categories FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- TRAVEL_TAGS
DROP POLICY IF EXISTS "Users CRUD own travel_tags" ON public.travel_tags;

CREATE POLICY "Household access travel_tags" ON public.travel_tags FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- VISITED_COUNTRIES
DROP POLICY IF EXISTS "Users delete own visited_countries" ON public.visited_countries;
DROP POLICY IF EXISTS "Users insert own visited_countries" ON public.visited_countries;
DROP POLICY IF EXISTS "Users read own visited_countries" ON public.visited_countries;
DROP POLICY IF EXISTS "Users update own visited_countries" ON public.visited_countries;

CREATE POLICY "Household access visited_countries" ON public.visited_countries FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- VISITED_STATES
DROP POLICY IF EXISTS "Users delete own visited_states" ON public.visited_states;
DROP POLICY IF EXISTS "Users insert own visited_states" ON public.visited_states;
DROP POLICY IF EXISTS "Users read own visited_states" ON public.visited_states;
DROP POLICY IF EXISTS "Users update own visited_states" ON public.visited_states;

CREATE POLICY "Household access visited_states" ON public.visited_states FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- TRAVEL_PHOTOS
DROP POLICY IF EXISTS "Users delete own travel_photos" ON public.travel_photos;
DROP POLICY IF EXISTS "Users insert own travel_photos" ON public.travel_photos;
DROP POLICY IF EXISTS "Users read own travel_photos" ON public.travel_photos;
DROP POLICY IF EXISTS "Users update own travel_photos" ON public.travel_photos;

CREATE POLICY "Household access travel_photos" ON public.travel_photos FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- TRANSACTION_ATTACHMENTS
DROP POLICY IF EXISTS "Users delete own attachments" ON public.transaction_attachments;
DROP POLICY IF EXISTS "Users insert own attachments" ON public.transaction_attachments;
DROP POLICY IF EXISTS "Users read own attachments" ON public.transaction_attachments;

CREATE POLICY "Household access transaction_attachments" ON public.transaction_attachments FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- USER_SHORTCUTS
DROP POLICY IF EXISTS "Users delete own shortcuts" ON public.user_shortcuts;
DROP POLICY IF EXISTS "Users insert own shortcuts" ON public.user_shortcuts;
DROP POLICY IF EXISTS "Users read own shortcuts" ON public.user_shortcuts;
DROP POLICY IF EXISTS "Users update own shortcuts" ON public.user_shortcuts;

CREATE POLICY "Household access user_shortcuts" ON public.user_shortcuts FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- CATEGORIES
DROP POLICY IF EXISTS "Users insert own categories" ON public.categories;
DROP POLICY IF EXISTS "Users read own categories" ON public.categories;

CREATE POLICY "Household access categories" ON public.categories FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- STORES
DROP POLICY IF EXISTS "Users CRUD own stores" ON public.stores;

CREATE POLICY "Household access stores" ON public.stores FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- SHOPPING_ITEMS
DROP POLICY IF EXISTS "Users CRUD own shopping_items" ON public.shopping_items;

CREATE POLICY "Household access shopping_items" ON public.shopping_items FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- STORE_PRICES
DROP POLICY IF EXISTS "Users CRUD own store_prices" ON public.store_prices;

CREATE POLICY "Household access store_prices" ON public.store_prices FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- EXCHANGE_RATES
DROP POLICY IF EXISTS "Users CRUD own exchange_rates" ON public.exchange_rates;

CREATE POLICY "Household access exchange_rates" ON public.exchange_rates FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- RETROSPECTIVE_EVENTS
DROP POLICY IF EXISTS "Users delete own retrospective_events" ON public.retrospective_events;
DROP POLICY IF EXISTS "Users insert own retrospective_events" ON public.retrospective_events;
DROP POLICY IF EXISTS "Users read own retrospective_events" ON public.retrospective_events;
DROP POLICY IF EXISTS "Users update own retrospective_events" ON public.retrospective_events;

CREATE POLICY "Household access retrospective_events" ON public.retrospective_events FOR ALL TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()))
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

-- PROFILES - keep user-based (personal)
-- TIP_PHOTOS, TIP_CATEGORIES, TIP_TAGS - use household via tips table
DROP POLICY IF EXISTS "Users CRUD own tip_photos" ON public.tip_photos;
CREATE POLICY "Household access tip_photos" ON public.tip_photos FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM tips WHERE tips.id = tip_photos.tip_id AND tips.household_id = public.get_user_household_id(auth.uid())))
WITH CHECK (EXISTS (SELECT 1 FROM tips WHERE tips.id = tip_photos.tip_id AND tips.household_id = public.get_user_household_id(auth.uid())));

DROP POLICY IF EXISTS "Users CRUD own tip_categories" ON public.tip_categories;
CREATE POLICY "Household access tip_categories" ON public.tip_categories FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM tips WHERE tips.id = tip_categories.tip_id AND tips.household_id = public.get_user_household_id(auth.uid())))
WITH CHECK (EXISTS (SELECT 1 FROM tips WHERE tips.id = tip_categories.tip_id AND tips.household_id = public.get_user_household_id(auth.uid())));

DROP POLICY IF EXISTS "Users CRUD own tip_tags" ON public.tip_tags;
CREATE POLICY "Household access tip_tags" ON public.tip_tags FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM tips WHERE tips.id = tip_tags.tip_id AND tips.household_id = public.get_user_household_id(auth.uid())))
WITH CHECK (EXISTS (SELECT 1 FROM tips WHERE tips.id = tip_tags.tip_id AND tips.household_id = public.get_user_household_id(auth.uid())));

-- SHOPPING_ITEM_DESTINATIONS
DROP POLICY IF EXISTS "Users CRUD own shopping_item_destinations" ON public.shopping_item_destinations;
CREATE POLICY "Household access shopping_item_destinations" ON public.shopping_item_destinations FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM shopping_items WHERE shopping_items.id = shopping_item_destinations.shopping_item_id AND shopping_items.household_id = public.get_user_household_id(auth.uid())))
WITH CHECK (EXISTS (SELECT 1 FROM shopping_items WHERE shopping_items.id = shopping_item_destinations.shopping_item_id AND shopping_items.household_id = public.get_user_household_id(auth.uid())));

-- PRICE_HISTORY
DROP POLICY IF EXISTS "Users CRUD own price_history" ON public.price_history;
CREATE POLICY "Household access price_history" ON public.price_history FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM shopping_items WHERE shopping_items.id = price_history.shopping_item_id AND shopping_items.household_id = public.get_user_household_id(auth.uid())))
WITH CHECK (EXISTS (SELECT 1 FROM shopping_items WHERE shopping_items.id = price_history.shopping_item_id AND shopping_items.household_id = public.get_user_household_id(auth.uid())));

-- TRAVEL_SHOPPING_LISTS
DROP POLICY IF EXISTS "Users CRUD own travel_shopping_lists" ON public.travel_shopping_lists;
CREATE POLICY "Household access travel_shopping_lists" ON public.travel_shopping_lists FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM household_members WHERE household_members.user_id = auth.uid() AND household_members.status = 'active' AND household_members.household_id = (SELECT hm2.household_id FROM household_members hm2 WHERE hm2.user_id = travel_shopping_lists.created_by AND hm2.status = 'active' LIMIT 1)))
WITH CHECK (auth.uid() = created_by);

-- TRAVEL_SHOPPING_LIST_ITEMS
DROP POLICY IF EXISTS "Users CRUD own travel_shopping_list_items" ON public.travel_shopping_list_items;
CREATE POLICY "Household access travel_shopping_list_items" ON public.travel_shopping_list_items FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM travel_shopping_lists WHERE travel_shopping_lists.id = travel_shopping_list_items.shopping_list_id AND EXISTS (SELECT 1 FROM household_members WHERE household_members.user_id = auth.uid() AND household_members.status = 'active' AND household_members.household_id = (SELECT hm2.household_id FROM household_members hm2 WHERE hm2.user_id = travel_shopping_lists.created_by AND hm2.status = 'active' LIMIT 1))))
WITH CHECK (EXISTS (SELECT 1 FROM travel_shopping_lists WHERE travel_shopping_lists.id = travel_shopping_list_items.shopping_list_id AND travel_shopping_lists.created_by = auth.uid()));
