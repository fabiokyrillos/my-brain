--
-- PostgreSQL database dump
--

-- Dumped from database version 17.6
-- Dumped by pg_dump version 17.12

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: casa; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA "casa";

--
-- Name: accept_household_invite("uuid"); Type: FUNCTION; Schema: casa; Owner: -
--

CREATE FUNCTION "casa"."accept_household_invite"("_invite_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'casa'
    AS $$
DECLARE
  v_household_id uuid;
  v_user_id uuid;
  v_email text;
BEGIN
  v_user_id := auth.uid();
  SELECT email INTO v_email FROM auth.users WHERE id = v_user_id;
  
  SELECT household_id INTO v_household_id
  FROM casa.household_invites
  WHERE id = _invite_id AND invited_email = v_email AND status = 'pending';
  
  IF v_household_id IS NULL THEN
    RAISE EXCEPTION 'Convite não encontrado ou expirado';
  END IF;
  
  -- Add user to household
  INSERT INTO casa.household_members (household_id, user_id, status)
  VALUES (v_household_id, v_user_id, 'active')
  ON CONFLICT (household_id, user_id) DO UPDATE SET status = 'active';
  
  -- Mark invite as accepted
  UPDATE casa.household_invites SET status = 'accepted' WHERE id = _invite_id;
  
  -- Remove any solo household the user might have
  DELETE FROM casa.households
  WHERE owner_id = v_user_id
  AND id != v_household_id
  AND NOT EXISTS (
    SELECT 1 FROM casa.household_members
    WHERE household_id = households.id AND user_id != v_user_id
  );
END;
$$;

--
-- Name: get_auth_email(); Type: FUNCTION; Schema: casa; Owner: -
--

CREATE FUNCTION "casa"."get_auth_email"() RETURNS "text"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'casa'
    AS $$
  SELECT email::text FROM auth.users WHERE id = auth.uid()
$$;

--
-- Name: get_user_household_id("uuid"); Type: FUNCTION; Schema: casa; Owner: -
--

CREATE FUNCTION "casa"."get_user_household_id"("_user_id" "uuid") RETURNS "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'casa'
    AS $$
  SELECT household_id FROM casa.household_members
  WHERE user_id = _user_id AND status = 'active'
  LIMIT 1
$$;

--
-- Name: handle_new_user_household(); Type: FUNCTION; Schema: casa; Owner: -
--

CREATE FUNCTION "casa"."handle_new_user_household"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'casa'
    AS $$
BEGIN
  -- Check if user has a pending invite; if not, create a new household
  IF NOT EXISTS (
    SELECT 1 FROM casa.household_invites
    WHERE invited_email = NEW.email AND status = 'pending'
  ) THEN
    INSERT INTO casa.households (owner_id) VALUES (NEW.id);
    INSERT INTO casa.household_members (household_id, user_id, status)
    VALUES (
      (SELECT id FROM casa.households WHERE owner_id = NEW.id LIMIT 1),
      NEW.id,
      'active'
    );
  END IF;
  RETURN NEW;
END;
$$;

--
-- Name: update_organization_updated_at(); Type: FUNCTION; Schema: casa; Owner: -
--

CREATE FUNCTION "casa"."update_organization_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'casa'
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

SET default_tablespace = '';

SET default_table_access_method = "heap";

--
-- Name: budgets; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."budgets" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "category" "text" NOT NULL,
    "amount" numeric NOT NULL,
    "month" "date" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "user_id" "uuid",
    "household_id" "uuid"
);

--
-- Name: categories; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."categories" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "type" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "user_id" "uuid",
    "household_id" "uuid",
    CONSTRAINT "categories_type_check" CHECK (("type" = ANY (ARRAY['income'::"text", 'expense'::"text"])))
);

--
-- Name: countries; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."countries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "code" "text",
    "flag_emoji" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: destination_visits; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."destination_visits" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "destination_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "start_date" "date" NOT NULL,
    "end_date" "date",
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "household_id" "uuid"
);

--
-- Name: destinations; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."destinations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "country_id" "uuid",
    "description" "text",
    "cover_image_url" "text",
    "default_currency" "text" DEFAULT 'USD'::"text",
    "is_active" boolean DEFAULT false NOT NULL,
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "household_id" "uuid"
);

--
-- Name: dismissed_duplicates; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."dismissed_duplicates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "household_id" "uuid",
    "duplicate_key" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "user_id" "uuid" NOT NULL
);

--
-- Name: exchange_rates; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."exchange_rates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "from_currency" "text" NOT NULL,
    "to_currency" "text" NOT NULL,
    "rate" numeric NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "household_id" "uuid"
);

--
-- Name: expenses; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."expenses" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "date" "date" NOT NULL,
    "description" "text" NOT NULL,
    "category" "text" NOT NULL,
    "origin" "text" NOT NULL,
    "amount" numeric(10,2) NOT NULL,
    "type" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "user_id" "uuid",
    "household_id" "uuid",
    "created_by_name" "text",
    CONSTRAINT "expenses_type_check" CHECK (("type" = ANY (ARRAY['Despesa'::"text", 'Aporte'::"text"])))
);

--
-- Name: experience_place_categories; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."experience_place_categories" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "place_id" "uuid" NOT NULL,
    "category" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: experience_places; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."experience_places" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "household_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "type" "text" DEFAULT 'restaurante'::"text" NOT NULL,
    "address" "text",
    "maps_url" "text",
    "instagram_url" "text",
    "cover_image_url" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "status" "text" DEFAULT 'visited'::"text" NOT NULL,
    "latitude" numeric,
    "longitude" numeric
);

--
-- Name: experience_visit_items; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."experience_visit_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "visit_id" "uuid" NOT NULL,
    "household_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "rating" numeric,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: experience_visit_photos; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."experience_visit_photos" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "visit_id" "uuid" NOT NULL,
    "household_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "file_name" "text" NOT NULL,
    "file_path" "text" NOT NULL,
    "file_size" integer NOT NULL,
    "mime_type" "text" NOT NULL,
    "caption" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: experience_visits; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."experience_visits" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "place_id" "uuid" NOT NULL,
    "household_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "visit_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "rating" numeric,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "companions" "text"
);

--
-- Name: financial_forecasts; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."financial_forecasts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "household_id" "uuid",
    "forecast_data" "jsonb" NOT NULL,
    "summary" "text",
    "forecast_months" integer DEFAULT 3 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: household_invites; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."household_invites" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "household_id" "uuid" NOT NULL,
    "invited_email" "text" NOT NULL,
    "invited_by" "uuid" NOT NULL,
    "token" "text" DEFAULT ("gen_random_uuid"())::"text" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "expires_at" timestamp with time zone DEFAULT ("now"() + '7 days'::interval) NOT NULL,
    "display_name" "text"
);

--
-- Name: household_members; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."household_members" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "household_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "joined_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: households; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."households" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" DEFAULT 'Minha Casa'::"text" NOT NULL,
    "owner_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: important_dates; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."important_dates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "event_date" "date" NOT NULL,
    "is_recurring" boolean DEFAULT true NOT NULL,
    "category" "text" DEFAULT 'outro'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "household_id" "uuid"
);

--
-- Name: incomes; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."incomes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "date" "date" NOT NULL,
    "account" "text" NOT NULL,
    "provider" "text",
    "description" "text" NOT NULL,
    "category" "text" NOT NULL,
    "amount" numeric(10,2) NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "user_id" "uuid",
    "household_id" "uuid",
    "created_by_name" "text"
);

--
-- Name: meal_plans; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."meal_plans" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "date" "date" NOT NULL,
    "meal_type" "text" NOT NULL,
    "description" "text" DEFAULT ''::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "household_id" "uuid",
    "created_by_name" "text"
);

--
-- Name: organization; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."organization" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "title" "text" NOT NULL,
    "frequency_days" integer NOT NULL,
    "next_due_date" "date" NOT NULL,
    "status" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "user_id" "uuid",
    "household_id" "uuid",
    CONSTRAINT "organization_status_check" CHECK (("status" = ANY (ARRAY['completed'::"text", 'overdue'::"text", 'pending'::"text"])))
);

--
-- Name: organization_records; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."organization_records" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "completed_date" "date" NOT NULL,
    "completed_by" "text" NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "user_id" "uuid",
    "household_id" "uuid",
    "created_by_name" "text"
);

--
-- Name: price_history; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."price_history" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "store_price_id" "uuid",
    "shopping_item_id" "uuid" NOT NULL,
    "store_id" "uuid" NOT NULL,
    "destination_id" "uuid" NOT NULL,
    "price" numeric NOT NULL,
    "currency" "text" DEFAULT 'USD'::"text" NOT NULL,
    "recorded_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: profiles; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."profiles" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "display_name" "text",
    "avatar_url" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "household_id" "uuid"
);

--
-- Name: recurring_costs; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."recurring_costs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "expense_name" "text" NOT NULL,
    "expense_category" "text" NOT NULL,
    "due_day" integer NOT NULL,
    "cost_type" "text" NOT NULL,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "user_id" "uuid",
    "household_id" "uuid",
    "is_credit_card" boolean DEFAULT false NOT NULL,
    CONSTRAINT "recurring_costs_cost_type_check" CHECK (("cost_type" = ANY (ARRAY['fixed'::"text", 'variable'::"text"]))),
    CONSTRAINT "recurring_costs_due_day_check" CHECK ((("due_day" >= 0) AND ("due_day" <= 31)))
);

--
-- Name: retrospective_events; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."retrospective_events" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "marker" "text" NOT NULL,
    "is_in_pot" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "event_date" "date",
    "user_id" "uuid",
    "household_id" "uuid"
);

--
-- Name: savings_goals; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."savings_goals" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "target_amount" numeric NOT NULL,
    "current_amount" numeric DEFAULT 0 NOT NULL,
    "month" "date" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "household_id" "uuid"
);

--
-- Name: shared_notes; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."shared_notes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "content" "text" NOT NULL,
    "is_done" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "household_id" "uuid"
);

--
-- Name: shopping_item_destinations; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."shopping_item_destinations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "shopping_item_id" "uuid" NOT NULL,
    "destination_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: shopping_items; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."shopping_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "product_name" "text" NOT NULL,
    "category" "text",
    "image_url" "text",
    "notes" "text",
    "priority" "text" DEFAULT 'medium'::"text",
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "household_id" "uuid"
);

--
-- Name: shopping_list_items; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."shopping_list_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "list_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "category" "text" DEFAULT 'Outros'::"text" NOT NULL,
    "quantity" "text",
    "estimated_price" numeric,
    "is_checked" boolean DEFAULT false NOT NULL,
    "consumption_days" integer,
    "purchased_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "user_id" "uuid",
    "household_id" "uuid",
    "created_by_name" "text",
    "checked_by_name" "text"
);

--
-- Name: shopping_lists; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."shopping_lists" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "completed_at" timestamp with time zone,
    "user_id" "uuid",
    "household_id" "uuid"
);

--
-- Name: store_prices; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."store_prices" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "shopping_item_id" "uuid" NOT NULL,
    "store_id" "uuid" NOT NULL,
    "destination_id" "uuid" NOT NULL,
    "price" numeric NOT NULL,
    "currency" "text" DEFAULT 'USD'::"text" NOT NULL,
    "link" "text",
    "notes" "text",
    "last_checked_date" "date",
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "household_id" "uuid"
);

--
-- Name: stores; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."stores" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "store_name" "text" NOT NULL,
    "logo_url" "text",
    "website_url" "text",
    "notes" "text",
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "household_id" "uuid"
);

--
-- Name: subdestinations; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."subdestinations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "destination_id" "uuid",
    "parent_subdestination_id" "uuid",
    "description" "text",
    "cover_image_url" "text",
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "household_id" "uuid"
);

--
-- Name: tip_categories; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."tip_categories" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tip_id" "uuid" NOT NULL,
    "category_id" "uuid" NOT NULL
);

--
-- Name: tip_photo_groups; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."tip_photo_groups" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "household_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "color" "text" DEFAULT '#3b82f6'::"text" NOT NULL,
    "icon" "text",
    "is_default" boolean DEFAULT false NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: tip_photos; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."tip_photos" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tip_id" "uuid" NOT NULL,
    "type" "text" DEFAULT 'external'::"text" NOT NULL,
    "url" "text" NOT NULL,
    "storage_path" "text",
    "uploaded_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "photo_group" "text" DEFAULT 'avaliando'::"text" NOT NULL,
    "is_archived" boolean DEFAULT false NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL
);

--
-- Name: tip_tags; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."tip_tags" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tip_id" "uuid" NOT NULL,
    "tag_id" "uuid" NOT NULL
);

--
-- Name: tips; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."tips" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "personal_notes" "text",
    "destination_id" "uuid" NOT NULL,
    "subdestination_id" "uuid",
    "cost" "text",
    "priority" "text" DEFAULT 'medium'::"text" NOT NULL,
    "status" "text" DEFAULT 'want_to_go'::"text" NOT NULL,
    "is_touristic" boolean DEFAULT false NOT NULL,
    "is_must_see" boolean DEFAULT false NOT NULL,
    "source" "text",
    "source_url" "text",
    "maps_url" "text",
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "household_id" "uuid"
);

--
-- Name: transaction_attachments; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."transaction_attachments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "transaction_id" "uuid" NOT NULL,
    "transaction_type" "text" NOT NULL,
    "file_name" "text" NOT NULL,
    "file_path" "text" NOT NULL,
    "file_size" integer NOT NULL,
    "mime_type" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "user_id" "uuid",
    "household_id" "uuid",
    CONSTRAINT "transaction_attachments_transaction_type_check" CHECK (("transaction_type" = ANY (ARRAY['income'::"text", 'expense'::"text"])))
);

--
-- Name: travel_categories; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."travel_categories" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "color" "text" DEFAULT '#3b82f6'::"text" NOT NULL,
    "icon" "text",
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "household_id" "uuid"
);

--
-- Name: travel_photos; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."travel_photos" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "place_type" "text" NOT NULL,
    "place_code" "text" NOT NULL,
    "file_path" "text" NOT NULL,
    "file_name" "text" NOT NULL,
    "file_size" integer NOT NULL,
    "mime_type" "text" NOT NULL,
    "caption" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "household_id" "uuid"
);

--
-- Name: travel_shopping_list_items; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."travel_shopping_list_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "shopping_list_id" "uuid" NOT NULL,
    "shopping_item_id" "uuid",
    "custom_name" "text",
    "quantity" integer DEFAULT 1 NOT NULL,
    "is_checked" boolean DEFAULT false NOT NULL,
    "notes" "text",
    "priority" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: travel_shopping_lists; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."travel_shopping_lists" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "destination_id" "uuid",
    "description" "text",
    "is_completed" boolean DEFAULT false NOT NULL,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: travel_tags; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."travel_tags" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "color" "text" DEFAULT '#8b5cf6'::"text" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "household_id" "uuid"
);

--
-- Name: trip_budget_categories; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."trip_budget_categories" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "visit_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "estimated_amount" numeric DEFAULT 0 NOT NULL,
    "currency" "text" DEFAULT 'USD'::"text" NOT NULL,
    "household_id" "uuid",
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: trip_budget_expenses; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."trip_budget_expenses" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "category_id" "uuid" NOT NULL,
    "description" "text" NOT NULL,
    "amount" numeric NOT NULL,
    "expense_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "household_id" "uuid",
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: trip_checklist_items; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."trip_checklist_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "visit_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "category" "text" DEFAULT 'geral'::"text" NOT NULL,
    "is_checked" boolean DEFAULT false NOT NULL,
    "checked_by_name" "text",
    "sort_order" integer DEFAULT 0 NOT NULL,
    "household_id" "uuid",
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: trip_checklist_templates; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."trip_checklist_templates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "items" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "household_id" "uuid",
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: trip_detail_photos; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."trip_detail_photos" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "trip_detail_id" "uuid" NOT NULL,
    "file_path" "text" NOT NULL,
    "file_name" "text" NOT NULL,
    "file_size" integer NOT NULL,
    "mime_type" "text" NOT NULL,
    "caption" "text",
    "user_id" "uuid" NOT NULL,
    "household_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: trip_details; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."trip_details" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "visit_id" "uuid" NOT NULL,
    "type" "text" DEFAULT 'other'::"text" NOT NULL,
    "title" "text" NOT NULL,
    "content" "text",
    "confirmation_code" "text",
    "start_datetime" timestamp with time zone,
    "end_datetime" timestamp with time zone,
    "location" "text",
    "link" "text",
    "household_id" "uuid",
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: user_settings; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."user_settings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "notification_hour" integer DEFAULT 9 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

--
-- Name: user_shortcuts; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."user_shortcuts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "shortcut_key" "text" NOT NULL,
    "label" "text" NOT NULL,
    "icon" "text" NOT NULL,
    "route" "text" NOT NULL,
    "section" "text" DEFAULT 'home'::"text" NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "user_id" "uuid",
    "household_id" "uuid"
);

--
-- Name: visited_countries; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."visited_countries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "country_code" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "visited_date" "date",
    "notes" "text",
    "rating" numeric,
    "household_id" "uuid"
);

--
-- Name: visited_states; Type: TABLE; Schema: casa; Owner: -
--

CREATE TABLE "casa"."visited_states" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "state_code" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "visited_date" "date",
    "notes" "text",
    "rating" numeric,
    "household_id" "uuid"
);

--
-- Name: budgets budgets_category_month_key; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."budgets"
    ADD CONSTRAINT "budgets_category_month_key" UNIQUE ("category", "month");

--
-- Name: budgets budgets_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."budgets"
    ADD CONSTRAINT "budgets_pkey" PRIMARY KEY ("id");

--
-- Name: categories categories_name_key; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."categories"
    ADD CONSTRAINT "categories_name_key" UNIQUE ("name");

--
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."categories"
    ADD CONSTRAINT "categories_pkey" PRIMARY KEY ("id");

--
-- Name: countries countries_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."countries"
    ADD CONSTRAINT "countries_pkey" PRIMARY KEY ("id");

--
-- Name: destination_visits destination_visits_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."destination_visits"
    ADD CONSTRAINT "destination_visits_pkey" PRIMARY KEY ("id");

--
-- Name: destinations destinations_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."destinations"
    ADD CONSTRAINT "destinations_pkey" PRIMARY KEY ("id");

--
-- Name: dismissed_duplicates dismissed_duplicates_household_id_duplicate_key_key; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."dismissed_duplicates"
    ADD CONSTRAINT "dismissed_duplicates_household_id_duplicate_key_key" UNIQUE ("household_id", "duplicate_key");

--
-- Name: dismissed_duplicates dismissed_duplicates_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."dismissed_duplicates"
    ADD CONSTRAINT "dismissed_duplicates_pkey" PRIMARY KEY ("id");

--
-- Name: exchange_rates exchange_rates_from_currency_to_currency_user_id_key; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."exchange_rates"
    ADD CONSTRAINT "exchange_rates_from_currency_to_currency_user_id_key" UNIQUE ("from_currency", "to_currency", "user_id");

--
-- Name: exchange_rates exchange_rates_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."exchange_rates"
    ADD CONSTRAINT "exchange_rates_pkey" PRIMARY KEY ("id");

--
-- Name: expenses expenses_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."expenses"
    ADD CONSTRAINT "expenses_pkey" PRIMARY KEY ("id");

--
-- Name: experience_place_categories experience_place_categories_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."experience_place_categories"
    ADD CONSTRAINT "experience_place_categories_pkey" PRIMARY KEY ("id");

--
-- Name: experience_places experience_places_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."experience_places"
    ADD CONSTRAINT "experience_places_pkey" PRIMARY KEY ("id");

--
-- Name: experience_visit_items experience_visit_items_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."experience_visit_items"
    ADD CONSTRAINT "experience_visit_items_pkey" PRIMARY KEY ("id");

--
-- Name: experience_visit_photos experience_visit_photos_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."experience_visit_photos"
    ADD CONSTRAINT "experience_visit_photos_pkey" PRIMARY KEY ("id");

--
-- Name: experience_visits experience_visits_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."experience_visits"
    ADD CONSTRAINT "experience_visits_pkey" PRIMARY KEY ("id");

--
-- Name: financial_forecasts financial_forecasts_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."financial_forecasts"
    ADD CONSTRAINT "financial_forecasts_pkey" PRIMARY KEY ("id");

--
-- Name: household_invites household_invites_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."household_invites"
    ADD CONSTRAINT "household_invites_pkey" PRIMARY KEY ("id");

--
-- Name: household_members household_members_household_id_user_id_key; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."household_members"
    ADD CONSTRAINT "household_members_household_id_user_id_key" UNIQUE ("household_id", "user_id");

--
-- Name: household_members household_members_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."household_members"
    ADD CONSTRAINT "household_members_pkey" PRIMARY KEY ("id");

--
-- Name: households households_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."households"
    ADD CONSTRAINT "households_pkey" PRIMARY KEY ("id");

--
-- Name: important_dates important_dates_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."important_dates"
    ADD CONSTRAINT "important_dates_pkey" PRIMARY KEY ("id");

--
-- Name: incomes incomes_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."incomes"
    ADD CONSTRAINT "incomes_pkey" PRIMARY KEY ("id");

--
-- Name: meal_plans meal_plans_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."meal_plans"
    ADD CONSTRAINT "meal_plans_pkey" PRIMARY KEY ("id");

--
-- Name: organization organization_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."organization"
    ADD CONSTRAINT "organization_pkey" PRIMARY KEY ("id");

--
-- Name: organization_records organization_records_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."organization_records"
    ADD CONSTRAINT "organization_records_pkey" PRIMARY KEY ("id");

--
-- Name: price_history price_history_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."price_history"
    ADD CONSTRAINT "price_history_pkey" PRIMARY KEY ("id");

--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");

--
-- Name: profiles profiles_user_id_key; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."profiles"
    ADD CONSTRAINT "profiles_user_id_key" UNIQUE ("user_id");

--
-- Name: recurring_costs recurring_costs_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."recurring_costs"
    ADD CONSTRAINT "recurring_costs_pkey" PRIMARY KEY ("id");

--
-- Name: retrospective_events retrospective_events_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."retrospective_events"
    ADD CONSTRAINT "retrospective_events_pkey" PRIMARY KEY ("id");

--
-- Name: savings_goals savings_goals_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."savings_goals"
    ADD CONSTRAINT "savings_goals_pkey" PRIMARY KEY ("id");

--
-- Name: shared_notes shared_notes_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."shared_notes"
    ADD CONSTRAINT "shared_notes_pkey" PRIMARY KEY ("id");

--
-- Name: shopping_item_destinations shopping_item_destinations_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."shopping_item_destinations"
    ADD CONSTRAINT "shopping_item_destinations_pkey" PRIMARY KEY ("id");

--
-- Name: shopping_item_destinations shopping_item_destinations_shopping_item_id_destination_id_key; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."shopping_item_destinations"
    ADD CONSTRAINT "shopping_item_destinations_shopping_item_id_destination_id_key" UNIQUE ("shopping_item_id", "destination_id");

--
-- Name: shopping_items shopping_items_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."shopping_items"
    ADD CONSTRAINT "shopping_items_pkey" PRIMARY KEY ("id");

--
-- Name: shopping_list_items shopping_list_items_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."shopping_list_items"
    ADD CONSTRAINT "shopping_list_items_pkey" PRIMARY KEY ("id");

--
-- Name: shopping_lists shopping_lists_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."shopping_lists"
    ADD CONSTRAINT "shopping_lists_pkey" PRIMARY KEY ("id");

--
-- Name: store_prices store_prices_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."store_prices"
    ADD CONSTRAINT "store_prices_pkey" PRIMARY KEY ("id");

--
-- Name: store_prices store_prices_shopping_item_id_store_id_destination_id_key; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."store_prices"
    ADD CONSTRAINT "store_prices_shopping_item_id_store_id_destination_id_key" UNIQUE ("shopping_item_id", "store_id", "destination_id");

--
-- Name: stores stores_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."stores"
    ADD CONSTRAINT "stores_pkey" PRIMARY KEY ("id");

--
-- Name: subdestinations subdestinations_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."subdestinations"
    ADD CONSTRAINT "subdestinations_pkey" PRIMARY KEY ("id");

--
-- Name: tip_categories tip_categories_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."tip_categories"
    ADD CONSTRAINT "tip_categories_pkey" PRIMARY KEY ("id");

--
-- Name: tip_categories tip_categories_tip_id_category_id_key; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."tip_categories"
    ADD CONSTRAINT "tip_categories_tip_id_category_id_key" UNIQUE ("tip_id", "category_id");

--
-- Name: tip_photo_groups tip_photo_groups_household_id_slug_key; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."tip_photo_groups"
    ADD CONSTRAINT "tip_photo_groups_household_id_slug_key" UNIQUE ("household_id", "slug");

--
-- Name: tip_photo_groups tip_photo_groups_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."tip_photo_groups"
    ADD CONSTRAINT "tip_photo_groups_pkey" PRIMARY KEY ("id");

--
-- Name: tip_photos tip_photos_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."tip_photos"
    ADD CONSTRAINT "tip_photos_pkey" PRIMARY KEY ("id");

--
-- Name: tip_tags tip_tags_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."tip_tags"
    ADD CONSTRAINT "tip_tags_pkey" PRIMARY KEY ("id");

--
-- Name: tip_tags tip_tags_tip_id_tag_id_key; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."tip_tags"
    ADD CONSTRAINT "tip_tags_tip_id_tag_id_key" UNIQUE ("tip_id", "tag_id");

--
-- Name: tips tips_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."tips"
    ADD CONSTRAINT "tips_pkey" PRIMARY KEY ("id");

--
-- Name: transaction_attachments transaction_attachments_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."transaction_attachments"
    ADD CONSTRAINT "transaction_attachments_pkey" PRIMARY KEY ("id");

--
-- Name: travel_categories travel_categories_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."travel_categories"
    ADD CONSTRAINT "travel_categories_pkey" PRIMARY KEY ("id");

--
-- Name: travel_photos travel_photos_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."travel_photos"
    ADD CONSTRAINT "travel_photos_pkey" PRIMARY KEY ("id");

--
-- Name: travel_shopping_list_items travel_shopping_list_items_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."travel_shopping_list_items"
    ADD CONSTRAINT "travel_shopping_list_items_pkey" PRIMARY KEY ("id");

--
-- Name: travel_shopping_lists travel_shopping_lists_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."travel_shopping_lists"
    ADD CONSTRAINT "travel_shopping_lists_pkey" PRIMARY KEY ("id");

--
-- Name: travel_tags travel_tags_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."travel_tags"
    ADD CONSTRAINT "travel_tags_pkey" PRIMARY KEY ("id");

--
-- Name: trip_budget_categories trip_budget_categories_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."trip_budget_categories"
    ADD CONSTRAINT "trip_budget_categories_pkey" PRIMARY KEY ("id");

--
-- Name: trip_budget_expenses trip_budget_expenses_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."trip_budget_expenses"
    ADD CONSTRAINT "trip_budget_expenses_pkey" PRIMARY KEY ("id");

--
-- Name: trip_checklist_items trip_checklist_items_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."trip_checklist_items"
    ADD CONSTRAINT "trip_checklist_items_pkey" PRIMARY KEY ("id");

--
-- Name: trip_checklist_templates trip_checklist_templates_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."trip_checklist_templates"
    ADD CONSTRAINT "trip_checklist_templates_pkey" PRIMARY KEY ("id");

--
-- Name: trip_detail_photos trip_detail_photos_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."trip_detail_photos"
    ADD CONSTRAINT "trip_detail_photos_pkey" PRIMARY KEY ("id");

--
-- Name: trip_details trip_details_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."trip_details"
    ADD CONSTRAINT "trip_details_pkey" PRIMARY KEY ("id");

--
-- Name: user_settings user_settings_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."user_settings"
    ADD CONSTRAINT "user_settings_pkey" PRIMARY KEY ("id");

--
-- Name: user_shortcuts user_shortcuts_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."user_shortcuts"
    ADD CONSTRAINT "user_shortcuts_pkey" PRIMARY KEY ("id");

--
-- Name: visited_countries visited_countries_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."visited_countries"
    ADD CONSTRAINT "visited_countries_pkey" PRIMARY KEY ("id");

--
-- Name: visited_countries visited_countries_user_id_country_code_key; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."visited_countries"
    ADD CONSTRAINT "visited_countries_user_id_country_code_key" UNIQUE ("user_id", "country_code");

--
-- Name: visited_states visited_states_pkey; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."visited_states"
    ADD CONSTRAINT "visited_states_pkey" PRIMARY KEY ("id");

--
-- Name: visited_states visited_states_user_id_state_code_key; Type: CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."visited_states"
    ADD CONSTRAINT "visited_states_user_id_state_code_key" UNIQUE ("user_id", "state_code");

--
-- Name: idx_expenses_category; Type: INDEX; Schema: casa; Owner: -
--

CREATE INDEX "idx_expenses_category" ON "casa"."expenses" USING "btree" ("category");

--
-- Name: idx_expenses_date; Type: INDEX; Schema: casa; Owner: -
--

CREATE INDEX "idx_expenses_date" ON "casa"."expenses" USING "btree" ("date" DESC);

--
-- Name: idx_experience_places_household; Type: INDEX; Schema: casa; Owner: -
--

CREATE INDEX "idx_experience_places_household" ON "casa"."experience_places" USING "btree" ("household_id");

--
-- Name: idx_experience_visit_items_visit; Type: INDEX; Schema: casa; Owner: -
--

CREATE INDEX "idx_experience_visit_items_visit" ON "casa"."experience_visit_items" USING "btree" ("visit_id");

--
-- Name: idx_experience_visits_household; Type: INDEX; Schema: casa; Owner: -
--

CREATE INDEX "idx_experience_visits_household" ON "casa"."experience_visits" USING "btree" ("household_id");

--
-- Name: idx_experience_visits_place; Type: INDEX; Schema: casa; Owner: -
--

CREATE INDEX "idx_experience_visits_place" ON "casa"."experience_visits" USING "btree" ("place_id");

--
-- Name: idx_incomes_category; Type: INDEX; Schema: casa; Owner: -
--

CREATE INDEX "idx_incomes_category" ON "casa"."incomes" USING "btree" ("category");

--
-- Name: idx_incomes_date; Type: INDEX; Schema: casa; Owner: -
--

CREATE INDEX "idx_incomes_date" ON "casa"."incomes" USING "btree" ("date" DESC);

--
-- Name: idx_tip_photos_archived; Type: INDEX; Schema: casa; Owner: -
--

CREATE INDEX "idx_tip_photos_archived" ON "casa"."tip_photos" USING "btree" ("is_archived");

--
-- Name: idx_tip_photos_group; Type: INDEX; Schema: casa; Owner: -
--

CREATE INDEX "idx_tip_photos_group" ON "casa"."tip_photos" USING "btree" ("photo_group");

--
-- Name: user_settings_user_id_idx; Type: INDEX; Schema: casa; Owner: -
--

CREATE UNIQUE INDEX "user_settings_user_id_idx" ON "casa"."user_settings" USING "btree" ("user_id");

--
-- Name: budgets update_budgets_updated_at; Type: TRIGGER; Schema: casa; Owner: -
--

CREATE TRIGGER "update_budgets_updated_at" BEFORE UPDATE ON "casa"."budgets" FOR EACH ROW EXECUTE FUNCTION "casa"."update_organization_updated_at"();

--
-- Name: organization update_organization_updated_at; Type: TRIGGER; Schema: casa; Owner: -
--

CREATE TRIGGER "update_organization_updated_at" BEFORE UPDATE ON "casa"."organization" FOR EACH ROW EXECUTE FUNCTION "casa"."update_organization_updated_at"();

--
-- Name: recurring_costs update_recurring_costs_updated_at; Type: TRIGGER; Schema: casa; Owner: -
--

CREATE TRIGGER "update_recurring_costs_updated_at" BEFORE UPDATE ON "casa"."recurring_costs" FOR EACH ROW EXECUTE FUNCTION "casa"."update_organization_updated_at"();

--
-- Name: budgets budgets_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."budgets"
    ADD CONSTRAINT "budgets_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: budgets budgets_user_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."budgets"
    ADD CONSTRAINT "budgets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

--
-- Name: categories categories_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."categories"
    ADD CONSTRAINT "categories_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: categories categories_user_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."categories"
    ADD CONSTRAINT "categories_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

--
-- Name: destination_visits destination_visits_destination_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."destination_visits"
    ADD CONSTRAINT "destination_visits_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "casa"."destinations"("id") ON DELETE CASCADE;

--
-- Name: destination_visits destination_visits_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."destination_visits"
    ADD CONSTRAINT "destination_visits_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: destinations destinations_country_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."destinations"
    ADD CONSTRAINT "destinations_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "casa"."countries"("id");

--
-- Name: destinations destinations_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."destinations"
    ADD CONSTRAINT "destinations_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: dismissed_duplicates dismissed_duplicates_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."dismissed_duplicates"
    ADD CONSTRAINT "dismissed_duplicates_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: exchange_rates exchange_rates_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."exchange_rates"
    ADD CONSTRAINT "exchange_rates_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: expenses expenses_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."expenses"
    ADD CONSTRAINT "expenses_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: expenses expenses_user_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."expenses"
    ADD CONSTRAINT "expenses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

--
-- Name: experience_place_categories experience_place_categories_place_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."experience_place_categories"
    ADD CONSTRAINT "experience_place_categories_place_id_fkey" FOREIGN KEY ("place_id") REFERENCES "casa"."experience_places"("id") ON DELETE CASCADE;

--
-- Name: experience_visit_items experience_visit_items_visit_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."experience_visit_items"
    ADD CONSTRAINT "experience_visit_items_visit_id_fkey" FOREIGN KEY ("visit_id") REFERENCES "casa"."experience_visits"("id") ON DELETE CASCADE;

--
-- Name: experience_visit_photos experience_visit_photos_visit_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."experience_visit_photos"
    ADD CONSTRAINT "experience_visit_photos_visit_id_fkey" FOREIGN KEY ("visit_id") REFERENCES "casa"."experience_visits"("id") ON DELETE CASCADE;

--
-- Name: experience_visits experience_visits_place_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."experience_visits"
    ADD CONSTRAINT "experience_visits_place_id_fkey" FOREIGN KEY ("place_id") REFERENCES "casa"."experience_places"("id") ON DELETE CASCADE;

--
-- Name: financial_forecasts financial_forecasts_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."financial_forecasts"
    ADD CONSTRAINT "financial_forecasts_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id") ON DELETE CASCADE;

--
-- Name: household_invites household_invites_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."household_invites"
    ADD CONSTRAINT "household_invites_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id") ON DELETE CASCADE;

--
-- Name: household_members household_members_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."household_members"
    ADD CONSTRAINT "household_members_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id") ON DELETE CASCADE;

--
-- Name: important_dates important_dates_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."important_dates"
    ADD CONSTRAINT "important_dates_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: incomes incomes_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."incomes"
    ADD CONSTRAINT "incomes_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: incomes incomes_user_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."incomes"
    ADD CONSTRAINT "incomes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

--
-- Name: meal_plans meal_plans_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."meal_plans"
    ADD CONSTRAINT "meal_plans_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: organization organization_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."organization"
    ADD CONSTRAINT "organization_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: organization_records organization_records_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."organization_records"
    ADD CONSTRAINT "organization_records_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: organization_records organization_records_organization_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."organization_records"
    ADD CONSTRAINT "organization_records_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "casa"."organization"("id") ON DELETE CASCADE;

--
-- Name: organization_records organization_records_user_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."organization_records"
    ADD CONSTRAINT "organization_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

--
-- Name: organization organization_user_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."organization"
    ADD CONSTRAINT "organization_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

--
-- Name: price_history price_history_destination_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."price_history"
    ADD CONSTRAINT "price_history_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "casa"."destinations"("id") ON DELETE CASCADE;

--
-- Name: price_history price_history_shopping_item_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."price_history"
    ADD CONSTRAINT "price_history_shopping_item_id_fkey" FOREIGN KEY ("shopping_item_id") REFERENCES "casa"."shopping_items"("id") ON DELETE CASCADE;

--
-- Name: price_history price_history_store_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."price_history"
    ADD CONSTRAINT "price_history_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "casa"."stores"("id") ON DELETE CASCADE;

--
-- Name: price_history price_history_store_price_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."price_history"
    ADD CONSTRAINT "price_history_store_price_id_fkey" FOREIGN KEY ("store_price_id") REFERENCES "casa"."store_prices"("id") ON DELETE SET NULL;

--
-- Name: profiles profiles_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."profiles"
    ADD CONSTRAINT "profiles_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: recurring_costs recurring_costs_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."recurring_costs"
    ADD CONSTRAINT "recurring_costs_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: recurring_costs recurring_costs_user_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."recurring_costs"
    ADD CONSTRAINT "recurring_costs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

--
-- Name: retrospective_events retrospective_events_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."retrospective_events"
    ADD CONSTRAINT "retrospective_events_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: retrospective_events retrospective_events_user_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."retrospective_events"
    ADD CONSTRAINT "retrospective_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

--
-- Name: savings_goals savings_goals_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."savings_goals"
    ADD CONSTRAINT "savings_goals_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: shared_notes shared_notes_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."shared_notes"
    ADD CONSTRAINT "shared_notes_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: shared_notes shared_notes_user_id_profiles_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."shared_notes"
    ADD CONSTRAINT "shared_notes_user_id_profiles_fkey" FOREIGN KEY ("user_id") REFERENCES "casa"."profiles"("user_id");

--
-- Name: shopping_item_destinations shopping_item_destinations_destination_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."shopping_item_destinations"
    ADD CONSTRAINT "shopping_item_destinations_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "casa"."destinations"("id") ON DELETE CASCADE;

--
-- Name: shopping_item_destinations shopping_item_destinations_shopping_item_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."shopping_item_destinations"
    ADD CONSTRAINT "shopping_item_destinations_shopping_item_id_fkey" FOREIGN KEY ("shopping_item_id") REFERENCES "casa"."shopping_items"("id") ON DELETE CASCADE;

--
-- Name: shopping_items shopping_items_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."shopping_items"
    ADD CONSTRAINT "shopping_items_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: shopping_list_items shopping_list_items_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."shopping_list_items"
    ADD CONSTRAINT "shopping_list_items_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: shopping_list_items shopping_list_items_list_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."shopping_list_items"
    ADD CONSTRAINT "shopping_list_items_list_id_fkey" FOREIGN KEY ("list_id") REFERENCES "casa"."shopping_lists"("id") ON DELETE CASCADE;

--
-- Name: shopping_list_items shopping_list_items_user_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."shopping_list_items"
    ADD CONSTRAINT "shopping_list_items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

--
-- Name: shopping_lists shopping_lists_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."shopping_lists"
    ADD CONSTRAINT "shopping_lists_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: shopping_lists shopping_lists_user_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."shopping_lists"
    ADD CONSTRAINT "shopping_lists_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

--
-- Name: store_prices store_prices_destination_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."store_prices"
    ADD CONSTRAINT "store_prices_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "casa"."destinations"("id") ON DELETE CASCADE;

--
-- Name: store_prices store_prices_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."store_prices"
    ADD CONSTRAINT "store_prices_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: store_prices store_prices_shopping_item_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."store_prices"
    ADD CONSTRAINT "store_prices_shopping_item_id_fkey" FOREIGN KEY ("shopping_item_id") REFERENCES "casa"."shopping_items"("id") ON DELETE CASCADE;

--
-- Name: store_prices store_prices_store_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."store_prices"
    ADD CONSTRAINT "store_prices_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "casa"."stores"("id") ON DELETE CASCADE;

--
-- Name: stores stores_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."stores"
    ADD CONSTRAINT "stores_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: subdestinations subdestinations_destination_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."subdestinations"
    ADD CONSTRAINT "subdestinations_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "casa"."destinations"("id") ON DELETE CASCADE;

--
-- Name: subdestinations subdestinations_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."subdestinations"
    ADD CONSTRAINT "subdestinations_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: subdestinations subdestinations_parent_subdestination_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."subdestinations"
    ADD CONSTRAINT "subdestinations_parent_subdestination_id_fkey" FOREIGN KEY ("parent_subdestination_id") REFERENCES "casa"."subdestinations"("id") ON DELETE CASCADE;

--
-- Name: tip_categories tip_categories_category_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."tip_categories"
    ADD CONSTRAINT "tip_categories_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "casa"."travel_categories"("id") ON DELETE CASCADE;

--
-- Name: tip_categories tip_categories_tip_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."tip_categories"
    ADD CONSTRAINT "tip_categories_tip_id_fkey" FOREIGN KEY ("tip_id") REFERENCES "casa"."tips"("id") ON DELETE CASCADE;

--
-- Name: tip_photos tip_photos_tip_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."tip_photos"
    ADD CONSTRAINT "tip_photos_tip_id_fkey" FOREIGN KEY ("tip_id") REFERENCES "casa"."tips"("id") ON DELETE CASCADE;

--
-- Name: tip_tags tip_tags_tag_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."tip_tags"
    ADD CONSTRAINT "tip_tags_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "casa"."travel_tags"("id") ON DELETE CASCADE;

--
-- Name: tip_tags tip_tags_tip_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."tip_tags"
    ADD CONSTRAINT "tip_tags_tip_id_fkey" FOREIGN KEY ("tip_id") REFERENCES "casa"."tips"("id") ON DELETE CASCADE;

--
-- Name: tips tips_destination_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."tips"
    ADD CONSTRAINT "tips_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "casa"."destinations"("id") ON DELETE CASCADE;

--
-- Name: tips tips_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."tips"
    ADD CONSTRAINT "tips_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: tips tips_subdestination_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."tips"
    ADD CONSTRAINT "tips_subdestination_id_fkey" FOREIGN KEY ("subdestination_id") REFERENCES "casa"."subdestinations"("id") ON DELETE SET NULL;

--
-- Name: transaction_attachments transaction_attachments_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."transaction_attachments"
    ADD CONSTRAINT "transaction_attachments_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: transaction_attachments transaction_attachments_user_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."transaction_attachments"
    ADD CONSTRAINT "transaction_attachments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

--
-- Name: travel_categories travel_categories_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."travel_categories"
    ADD CONSTRAINT "travel_categories_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: travel_photos travel_photos_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."travel_photos"
    ADD CONSTRAINT "travel_photos_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: travel_shopping_list_items travel_shopping_list_items_shopping_item_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."travel_shopping_list_items"
    ADD CONSTRAINT "travel_shopping_list_items_shopping_item_id_fkey" FOREIGN KEY ("shopping_item_id") REFERENCES "casa"."shopping_items"("id") ON DELETE SET NULL;

--
-- Name: travel_shopping_list_items travel_shopping_list_items_shopping_list_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."travel_shopping_list_items"
    ADD CONSTRAINT "travel_shopping_list_items_shopping_list_id_fkey" FOREIGN KEY ("shopping_list_id") REFERENCES "casa"."travel_shopping_lists"("id") ON DELETE CASCADE;

--
-- Name: travel_shopping_lists travel_shopping_lists_destination_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."travel_shopping_lists"
    ADD CONSTRAINT "travel_shopping_lists_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "casa"."destinations"("id") ON DELETE SET NULL;

--
-- Name: travel_tags travel_tags_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."travel_tags"
    ADD CONSTRAINT "travel_tags_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: trip_budget_categories trip_budget_categories_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."trip_budget_categories"
    ADD CONSTRAINT "trip_budget_categories_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: trip_budget_categories trip_budget_categories_visit_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."trip_budget_categories"
    ADD CONSTRAINT "trip_budget_categories_visit_id_fkey" FOREIGN KEY ("visit_id") REFERENCES "casa"."destination_visits"("id") ON DELETE CASCADE;

--
-- Name: trip_budget_expenses trip_budget_expenses_category_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."trip_budget_expenses"
    ADD CONSTRAINT "trip_budget_expenses_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "casa"."trip_budget_categories"("id") ON DELETE CASCADE;

--
-- Name: trip_budget_expenses trip_budget_expenses_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."trip_budget_expenses"
    ADD CONSTRAINT "trip_budget_expenses_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: trip_checklist_items trip_checklist_items_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."trip_checklist_items"
    ADD CONSTRAINT "trip_checklist_items_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: trip_checklist_items trip_checklist_items_visit_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."trip_checklist_items"
    ADD CONSTRAINT "trip_checklist_items_visit_id_fkey" FOREIGN KEY ("visit_id") REFERENCES "casa"."destination_visits"("id") ON DELETE CASCADE;

--
-- Name: trip_checklist_templates trip_checklist_templates_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."trip_checklist_templates"
    ADD CONSTRAINT "trip_checklist_templates_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: trip_detail_photos trip_detail_photos_trip_detail_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."trip_detail_photos"
    ADD CONSTRAINT "trip_detail_photos_trip_detail_id_fkey" FOREIGN KEY ("trip_detail_id") REFERENCES "casa"."trip_details"("id") ON DELETE CASCADE;

--
-- Name: trip_details trip_details_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."trip_details"
    ADD CONSTRAINT "trip_details_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: trip_details trip_details_visit_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."trip_details"
    ADD CONSTRAINT "trip_details_visit_id_fkey" FOREIGN KEY ("visit_id") REFERENCES "casa"."destination_visits"("id") ON DELETE CASCADE;

--
-- Name: user_shortcuts user_shortcuts_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."user_shortcuts"
    ADD CONSTRAINT "user_shortcuts_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: user_shortcuts user_shortcuts_user_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."user_shortcuts"
    ADD CONSTRAINT "user_shortcuts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

--
-- Name: visited_countries visited_countries_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."visited_countries"
    ADD CONSTRAINT "visited_countries_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: visited_states visited_states_household_id_fkey; Type: FK CONSTRAINT; Schema: casa; Owner: -
--

ALTER TABLE ONLY "casa"."visited_states"
    ADD CONSTRAINT "visited_states_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "casa"."households"("id");

--
-- Name: countries Anyone can read countries; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Anyone can read countries" ON "casa"."countries" FOR SELECT TO "authenticated" USING (true);

--
-- Name: budgets Household access budgets; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access budgets" ON "casa"."budgets" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: categories Household access categories; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access categories" ON "casa"."categories" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: destination_visits Household access destination_visits; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access destination_visits" ON "casa"."destination_visits" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: destinations Household access destinations; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access destinations" ON "casa"."destinations" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: dismissed_duplicates Household access dismissed_duplicates; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access dismissed_duplicates" ON "casa"."dismissed_duplicates" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: exchange_rates Household access exchange_rates; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access exchange_rates" ON "casa"."exchange_rates" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: expenses Household access expenses; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access expenses" ON "casa"."expenses" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: experience_place_categories Household access experience_place_categories; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access experience_place_categories" ON "casa"."experience_place_categories" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "casa"."experience_places"
  WHERE (("experience_places"."id" = "experience_place_categories"."place_id") AND ("experience_places"."household_id" = "casa"."get_user_household_id"("auth"."uid"())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "casa"."experience_places"
  WHERE (("experience_places"."id" = "experience_place_categories"."place_id") AND ("experience_places"."household_id" = "casa"."get_user_household_id"("auth"."uid"()))))));

--
-- Name: experience_places Household access experience_places; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access experience_places" ON "casa"."experience_places" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: experience_visit_items Household access experience_visit_items; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access experience_visit_items" ON "casa"."experience_visit_items" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: experience_visit_photos Household access experience_visit_photos; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access experience_visit_photos" ON "casa"."experience_visit_photos" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: experience_visits Household access experience_visits; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access experience_visits" ON "casa"."experience_visits" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: financial_forecasts Household access financial_forecasts; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access financial_forecasts" ON "casa"."financial_forecasts" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: important_dates Household access important_dates; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access important_dates" ON "casa"."important_dates" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: incomes Household access incomes; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access incomes" ON "casa"."incomes" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: meal_plans Household access meal_plans; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access meal_plans" ON "casa"."meal_plans" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: organization Household access organization; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access organization" ON "casa"."organization" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: organization_records Household access organization_records; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access organization_records" ON "casa"."organization_records" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: price_history Household access price_history; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access price_history" ON "casa"."price_history" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "casa"."shopping_items"
  WHERE (("shopping_items"."id" = "price_history"."shopping_item_id") AND ("shopping_items"."household_id" = "casa"."get_user_household_id"("auth"."uid"())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "casa"."shopping_items"
  WHERE (("shopping_items"."id" = "price_history"."shopping_item_id") AND ("shopping_items"."household_id" = "casa"."get_user_household_id"("auth"."uid"()))))));

--
-- Name: recurring_costs Household access recurring_costs; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access recurring_costs" ON "casa"."recurring_costs" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: retrospective_events Household access retrospective_events; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access retrospective_events" ON "casa"."retrospective_events" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: savings_goals Household access savings_goals; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access savings_goals" ON "casa"."savings_goals" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: shared_notes Household access shared_notes; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access shared_notes" ON "casa"."shared_notes" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: shopping_item_destinations Household access shopping_item_destinations; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access shopping_item_destinations" ON "casa"."shopping_item_destinations" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "casa"."shopping_items"
  WHERE (("shopping_items"."id" = "shopping_item_destinations"."shopping_item_id") AND ("shopping_items"."household_id" = "casa"."get_user_household_id"("auth"."uid"())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "casa"."shopping_items"
  WHERE (("shopping_items"."id" = "shopping_item_destinations"."shopping_item_id") AND ("shopping_items"."household_id" = "casa"."get_user_household_id"("auth"."uid"()))))));

--
-- Name: shopping_items Household access shopping_items; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access shopping_items" ON "casa"."shopping_items" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: shopping_list_items Household access shopping_list_items; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access shopping_list_items" ON "casa"."shopping_list_items" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: shopping_lists Household access shopping_lists; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access shopping_lists" ON "casa"."shopping_lists" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: store_prices Household access store_prices; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access store_prices" ON "casa"."store_prices" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: stores Household access stores; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access stores" ON "casa"."stores" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: subdestinations Household access subdestinations; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access subdestinations" ON "casa"."subdestinations" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: tip_categories Household access tip_categories; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access tip_categories" ON "casa"."tip_categories" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "casa"."tips"
  WHERE (("tips"."id" = "tip_categories"."tip_id") AND ("tips"."household_id" = "casa"."get_user_household_id"("auth"."uid"())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "casa"."tips"
  WHERE (("tips"."id" = "tip_categories"."tip_id") AND ("tips"."household_id" = "casa"."get_user_household_id"("auth"."uid"()))))));

--
-- Name: tip_photo_groups Household access tip_photo_groups; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access tip_photo_groups" ON "casa"."tip_photo_groups" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: tip_photos Household access tip_photos; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access tip_photos" ON "casa"."tip_photos" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "casa"."tips"
  WHERE (("tips"."id" = "tip_photos"."tip_id") AND ("tips"."household_id" = "casa"."get_user_household_id"("auth"."uid"())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "casa"."tips"
  WHERE (("tips"."id" = "tip_photos"."tip_id") AND ("tips"."household_id" = "casa"."get_user_household_id"("auth"."uid"()))))));

--
-- Name: tip_tags Household access tip_tags; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access tip_tags" ON "casa"."tip_tags" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "casa"."tips"
  WHERE (("tips"."id" = "tip_tags"."tip_id") AND ("tips"."household_id" = "casa"."get_user_household_id"("auth"."uid"())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "casa"."tips"
  WHERE (("tips"."id" = "tip_tags"."tip_id") AND ("tips"."household_id" = "casa"."get_user_household_id"("auth"."uid"()))))));

--
-- Name: tips Household access tips; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access tips" ON "casa"."tips" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: transaction_attachments Household access transaction_attachments; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access transaction_attachments" ON "casa"."transaction_attachments" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: travel_categories Household access travel_categories; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access travel_categories" ON "casa"."travel_categories" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: travel_photos Household access travel_photos; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access travel_photos" ON "casa"."travel_photos" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: travel_shopping_list_items Household access travel_shopping_list_items; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access travel_shopping_list_items" ON "casa"."travel_shopping_list_items" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "casa"."travel_shopping_lists"
  WHERE (("travel_shopping_lists"."id" = "travel_shopping_list_items"."shopping_list_id") AND (EXISTS ( SELECT 1
           FROM "casa"."household_members"
          WHERE (("household_members"."user_id" = "auth"."uid"()) AND ("household_members"."status" = 'active'::"text") AND ("household_members"."household_id" = ( SELECT "hm2"."household_id"
                   FROM "casa"."household_members" "hm2"
                  WHERE (("hm2"."user_id" = "travel_shopping_lists"."created_by") AND ("hm2"."status" = 'active'::"text"))
                 LIMIT 1))))))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "casa"."travel_shopping_lists"
  WHERE (("travel_shopping_lists"."id" = "travel_shopping_list_items"."shopping_list_id") AND ("travel_shopping_lists"."created_by" = "auth"."uid"())))));

--
-- Name: travel_shopping_lists Household access travel_shopping_lists; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access travel_shopping_lists" ON "casa"."travel_shopping_lists" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "casa"."household_members" "hm"
  WHERE (("hm"."user_id" = "auth"."uid"()) AND ("hm"."status" = 'active'::"text") AND ("hm"."household_id" = ( SELECT "hm2"."household_id"
           FROM "casa"."household_members" "hm2"
          WHERE (("hm2"."user_id" = "travel_shopping_lists"."created_by") AND ("hm2"."status" = 'active'::"text"))
         LIMIT 1)))))) WITH CHECK ((("auth"."uid"() = "created_by") AND (EXISTS ( SELECT 1
   FROM "casa"."household_members" "hm"
  WHERE (("hm"."user_id" = "auth"."uid"()) AND ("hm"."status" = 'active'::"text")))) AND (("destination_id" IS NULL) OR (EXISTS ( SELECT 1
   FROM ("casa"."destinations" "d"
     JOIN "casa"."household_members" "hm" ON (("hm"."household_id" = "d"."household_id")))
  WHERE (("d"."id" = "travel_shopping_lists"."destination_id") AND ("hm"."user_id" = "auth"."uid"()) AND ("hm"."status" = 'active'::"text")))))));

--
-- Name: travel_tags Household access travel_tags; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access travel_tags" ON "casa"."travel_tags" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: trip_budget_categories Household access trip_budget_categories; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access trip_budget_categories" ON "casa"."trip_budget_categories" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: trip_budget_expenses Household access trip_budget_expenses; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access trip_budget_expenses" ON "casa"."trip_budget_expenses" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: trip_checklist_items Household access trip_checklist_items; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access trip_checklist_items" ON "casa"."trip_checklist_items" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: trip_checklist_templates Household access trip_checklist_templates; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access trip_checklist_templates" ON "casa"."trip_checklist_templates" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: trip_detail_photos Household access trip_detail_photos; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access trip_detail_photos" ON "casa"."trip_detail_photos" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: trip_details Household access trip_details; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access trip_details" ON "casa"."trip_details" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: user_shortcuts Household access user_shortcuts; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access user_shortcuts" ON "casa"."user_shortcuts" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: visited_countries Household access visited_countries; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access visited_countries" ON "casa"."visited_countries" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: visited_states Household access visited_states; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household access visited_states" ON "casa"."visited_states" TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"()))) WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: household_invites Household members can create invites; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household members can create invites" ON "casa"."household_invites" FOR INSERT TO "authenticated" WITH CHECK (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: household_invites Household members can delete invites; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household members can delete invites" ON "casa"."household_invites" FOR DELETE TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: household_invites Household members can read invites; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household members can read invites" ON "casa"."household_invites" FOR SELECT TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: profiles Household members can read profiles; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Household members can read profiles" ON "casa"."profiles" FOR SELECT TO "authenticated" USING (("user_id" IN ( SELECT "hm"."user_id"
   FROM "casa"."household_members" "hm"
  WHERE (("hm"."household_id" = "casa"."get_user_household_id"("auth"."uid"())) AND ("hm"."status" = 'active'::"text")))));

--
-- Name: household_invites Invited user can read own invites by email; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Invited user can read own invites by email" ON "casa"."household_invites" FOR SELECT TO "authenticated" USING (("invited_email" = "casa"."get_auth_email"()));

--
-- Name: household_invites Invited user can update own invites; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Invited user can update own invites" ON "casa"."household_invites" FOR UPDATE TO "authenticated" USING (("invited_email" = "casa"."get_auth_email"()));

--
-- Name: household_members Members can read household members; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Members can read household members" ON "casa"."household_members" FOR SELECT TO "authenticated" USING (("household_id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: households Members can read own household; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Members can read own household" ON "casa"."households" FOR SELECT TO "authenticated" USING (("id" = "casa"."get_user_household_id"("auth"."uid"())));

--
-- Name: household_members Owner can manage members; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Owner can manage members" ON "casa"."household_members" FOR DELETE TO "authenticated" USING (("household_id" IN ( SELECT "households"."id"
   FROM "casa"."households"
  WHERE ("households"."owner_id" = "auth"."uid"()))));

--
-- Name: households Owner can update household; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Owner can update household" ON "casa"."households" FOR UPDATE TO "authenticated" USING (("owner_id" = "auth"."uid"()));

--
-- Name: expenses Service role full access expenses; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Service role full access expenses" ON "casa"."expenses" TO "service_role" USING (true) WITH CHECK (true);

--
-- Name: incomes Service role full access incomes; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Service role full access incomes" ON "casa"."incomes" TO "service_role" USING (true) WITH CHECK (true);

--
-- Name: households Users can insert household; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Users can insert household" ON "casa"."households" FOR INSERT TO "authenticated" WITH CHECK (("owner_id" = "auth"."uid"()));

--
-- Name: household_members Users can insert own membership; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Users can insert own membership" ON "casa"."household_members" FOR INSERT TO "authenticated" WITH CHECK (("user_id" = "auth"."uid"()));

--
-- Name: profiles Users insert own profile; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Users insert own profile" ON "casa"."profiles" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));

--
-- Name: user_settings Users insert own settings; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Users insert own settings" ON "casa"."user_settings" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));

--
-- Name: profiles Users read own profile; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Users read own profile" ON "casa"."profiles" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));

--
-- Name: user_settings Users read own settings; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Users read own settings" ON "casa"."user_settings" FOR SELECT USING (("auth"."uid"() = "user_id"));

--
-- Name: profiles Users update own profile; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Users update own profile" ON "casa"."profiles" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));

--
-- Name: user_settings Users update own settings; Type: POLICY; Schema: casa; Owner: -
--

CREATE POLICY "Users update own settings" ON "casa"."user_settings" FOR UPDATE USING (("auth"."uid"() = "user_id"));

--
-- Name: budgets; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."budgets" ENABLE ROW LEVEL SECURITY;

--
-- Name: categories; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."categories" ENABLE ROW LEVEL SECURITY;

--
-- Name: countries; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."countries" ENABLE ROW LEVEL SECURITY;

--
-- Name: destination_visits; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."destination_visits" ENABLE ROW LEVEL SECURITY;

--
-- Name: destinations; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."destinations" ENABLE ROW LEVEL SECURITY;

--
-- Name: dismissed_duplicates; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."dismissed_duplicates" ENABLE ROW LEVEL SECURITY;

--
-- Name: exchange_rates; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."exchange_rates" ENABLE ROW LEVEL SECURITY;

--
-- Name: expenses; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."expenses" ENABLE ROW LEVEL SECURITY;

--
-- Name: experience_place_categories; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."experience_place_categories" ENABLE ROW LEVEL SECURITY;

--
-- Name: experience_places; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."experience_places" ENABLE ROW LEVEL SECURITY;

--
-- Name: experience_visit_items; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."experience_visit_items" ENABLE ROW LEVEL SECURITY;

--
-- Name: experience_visit_photos; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."experience_visit_photos" ENABLE ROW LEVEL SECURITY;

--
-- Name: experience_visits; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."experience_visits" ENABLE ROW LEVEL SECURITY;

--
-- Name: financial_forecasts; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."financial_forecasts" ENABLE ROW LEVEL SECURITY;

--
-- Name: household_invites; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."household_invites" ENABLE ROW LEVEL SECURITY;

--
-- Name: household_members; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."household_members" ENABLE ROW LEVEL SECURITY;

--
-- Name: households; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."households" ENABLE ROW LEVEL SECURITY;

--
-- Name: important_dates; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."important_dates" ENABLE ROW LEVEL SECURITY;

--
-- Name: incomes; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."incomes" ENABLE ROW LEVEL SECURITY;

--
-- Name: meal_plans; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."meal_plans" ENABLE ROW LEVEL SECURITY;

--
-- Name: organization; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."organization" ENABLE ROW LEVEL SECURITY;

--
-- Name: organization_records; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."organization_records" ENABLE ROW LEVEL SECURITY;

--
-- Name: price_history; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."price_history" ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."profiles" ENABLE ROW LEVEL SECURITY;

--
-- Name: recurring_costs; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."recurring_costs" ENABLE ROW LEVEL SECURITY;

--
-- Name: retrospective_events; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."retrospective_events" ENABLE ROW LEVEL SECURITY;

--
-- Name: savings_goals; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."savings_goals" ENABLE ROW LEVEL SECURITY;

--
-- Name: shared_notes; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."shared_notes" ENABLE ROW LEVEL SECURITY;

--
-- Name: shopping_item_destinations; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."shopping_item_destinations" ENABLE ROW LEVEL SECURITY;

--
-- Name: shopping_items; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."shopping_items" ENABLE ROW LEVEL SECURITY;

--
-- Name: shopping_list_items; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."shopping_list_items" ENABLE ROW LEVEL SECURITY;

--
-- Name: shopping_lists; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."shopping_lists" ENABLE ROW LEVEL SECURITY;

--
-- Name: store_prices; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."store_prices" ENABLE ROW LEVEL SECURITY;

--
-- Name: stores; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."stores" ENABLE ROW LEVEL SECURITY;

--
-- Name: subdestinations; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."subdestinations" ENABLE ROW LEVEL SECURITY;

--
-- Name: tip_categories; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."tip_categories" ENABLE ROW LEVEL SECURITY;

--
-- Name: tip_photo_groups; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."tip_photo_groups" ENABLE ROW LEVEL SECURITY;

--
-- Name: tip_photos; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."tip_photos" ENABLE ROW LEVEL SECURITY;

--
-- Name: tip_tags; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."tip_tags" ENABLE ROW LEVEL SECURITY;

--
-- Name: tips; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."tips" ENABLE ROW LEVEL SECURITY;

--
-- Name: transaction_attachments; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."transaction_attachments" ENABLE ROW LEVEL SECURITY;

--
-- Name: travel_categories; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."travel_categories" ENABLE ROW LEVEL SECURITY;

--
-- Name: travel_photos; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."travel_photos" ENABLE ROW LEVEL SECURITY;

--
-- Name: travel_shopping_list_items; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."travel_shopping_list_items" ENABLE ROW LEVEL SECURITY;

--
-- Name: travel_shopping_lists; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."travel_shopping_lists" ENABLE ROW LEVEL SECURITY;

--
-- Name: travel_tags; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."travel_tags" ENABLE ROW LEVEL SECURITY;

--
-- Name: trip_budget_categories; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."trip_budget_categories" ENABLE ROW LEVEL SECURITY;

--
-- Name: trip_budget_expenses; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."trip_budget_expenses" ENABLE ROW LEVEL SECURITY;

--
-- Name: trip_checklist_items; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."trip_checklist_items" ENABLE ROW LEVEL SECURITY;

--
-- Name: trip_checklist_templates; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."trip_checklist_templates" ENABLE ROW LEVEL SECURITY;

--
-- Name: trip_detail_photos; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."trip_detail_photos" ENABLE ROW LEVEL SECURITY;

--
-- Name: trip_details; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."trip_details" ENABLE ROW LEVEL SECURITY;

--
-- Name: user_settings; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."user_settings" ENABLE ROW LEVEL SECURITY;

--
-- Name: user_shortcuts; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."user_shortcuts" ENABLE ROW LEVEL SECURITY;

--
-- Name: visited_countries; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."visited_countries" ENABLE ROW LEVEL SECURITY;

--
-- Name: visited_states; Type: ROW SECURITY; Schema: casa; Owner: -
--

ALTER TABLE "casa"."visited_states" ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--

