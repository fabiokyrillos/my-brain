export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  casa: {
    Tables: {
      budgets: {
        Row: {
          amount: number
          category: string
          created_at: string | null
          household_id: string | null
          id: string
          month: string
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          amount: number
          category: string
          created_at?: string | null
          household_id?: string | null
          id?: string
          month: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string | null
          household_id?: string | null
          id?: string
          month?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "budgets_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string | null
          household_id: string | null
          id: string
          name: string
          type: string
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          household_id?: string | null
          id?: string
          name: string
          type: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          household_id?: string | null
          id?: string
          name?: string
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "categories_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      countries: {
        Row: {
          code: string | null
          created_at: string
          flag_emoji: string | null
          id: string
          name: string
        }
        Insert: {
          code?: string | null
          created_at?: string
          flag_emoji?: string | null
          id?: string
          name: string
        }
        Update: {
          code?: string | null
          created_at?: string
          flag_emoji?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      destination_visits: {
        Row: {
          created_at: string
          destination_id: string
          end_date: string | null
          household_id: string | null
          id: string
          notes: string | null
          start_date: string
          user_id: string
        }
        Insert: {
          created_at?: string
          destination_id: string
          end_date?: string | null
          household_id?: string | null
          id?: string
          notes?: string | null
          start_date: string
          user_id: string
        }
        Update: {
          created_at?: string
          destination_id?: string
          end_date?: string | null
          household_id?: string | null
          id?: string
          notes?: string | null
          start_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "destination_visits_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "destination_visits_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      destinations: {
        Row: {
          country_id: string | null
          cover_image_url: string | null
          created_at: string
          default_currency: string | null
          description: string | null
          household_id: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          country_id?: string | null
          cover_image_url?: string | null
          created_at?: string
          default_currency?: string | null
          description?: string | null
          household_id?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          country_id?: string | null
          cover_image_url?: string | null
          created_at?: string
          default_currency?: string | null
          description?: string | null
          household_id?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "destinations_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "destinations_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      dismissed_duplicates: {
        Row: {
          created_at: string
          duplicate_key: string
          household_id: string | null
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          duplicate_key: string
          household_id?: string | null
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          duplicate_key?: string
          household_id?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dismissed_duplicates_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      exchange_rates: {
        Row: {
          from_currency: string
          household_id: string | null
          id: string
          rate: number
          to_currency: string
          updated_at: string
          user_id: string
        }
        Insert: {
          from_currency: string
          household_id?: string | null
          id?: string
          rate: number
          to_currency: string
          updated_at?: string
          user_id: string
        }
        Update: {
          from_currency?: string
          household_id?: string | null
          id?: string
          rate?: number
          to_currency?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exchange_rates_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string | null
          created_by_name: string | null
          date: string
          description: string
          household_id: string | null
          id: string
          origin: string
          type: string
          user_id: string | null
        }
        Insert: {
          amount: number
          category: string
          created_at?: string | null
          created_by_name?: string | null
          date: string
          description: string
          household_id?: string | null
          id?: string
          origin: string
          type: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string | null
          created_by_name?: string | null
          date?: string
          description?: string
          household_id?: string | null
          id?: string
          origin?: string
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      experience_place_categories: {
        Row: {
          category: string
          created_at: string
          id: string
          place_id: string
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          place_id: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          place_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "experience_place_categories_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "experience_places"
            referencedColumns: ["id"]
          },
        ]
      }
      experience_places: {
        Row: {
          address: string | null
          cover_image_url: string | null
          created_at: string
          household_id: string
          id: string
          instagram_url: string | null
          latitude: number | null
          longitude: number | null
          maps_url: string | null
          name: string
          status: string
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          address?: string | null
          cover_image_url?: string | null
          created_at?: string
          household_id: string
          id?: string
          instagram_url?: string | null
          latitude?: number | null
          longitude?: number | null
          maps_url?: string | null
          name: string
          status?: string
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          cover_image_url?: string | null
          created_at?: string
          household_id?: string
          id?: string
          instagram_url?: string | null
          latitude?: number | null
          longitude?: number | null
          maps_url?: string | null
          name?: string
          status?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      experience_visit_items: {
        Row: {
          created_at: string
          household_id: string
          id: string
          name: string
          notes: string | null
          rating: number | null
          visit_id: string
        }
        Insert: {
          created_at?: string
          household_id: string
          id?: string
          name: string
          notes?: string | null
          rating?: number | null
          visit_id: string
        }
        Update: {
          created_at?: string
          household_id?: string
          id?: string
          name?: string
          notes?: string | null
          rating?: number | null
          visit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "experience_visit_items_visit_id_fkey"
            columns: ["visit_id"]
            isOneToOne: false
            referencedRelation: "experience_visits"
            referencedColumns: ["id"]
          },
        ]
      }
      experience_visit_photos: {
        Row: {
          caption: string | null
          created_at: string
          file_name: string
          file_path: string
          file_size: number
          household_id: string
          id: string
          mime_type: string
          user_id: string
          visit_id: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          file_name: string
          file_path: string
          file_size: number
          household_id: string
          id?: string
          mime_type: string
          user_id: string
          visit_id: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number
          household_id?: string
          id?: string
          mime_type?: string
          user_id?: string
          visit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "experience_visit_photos_visit_id_fkey"
            columns: ["visit_id"]
            isOneToOne: false
            referencedRelation: "experience_visits"
            referencedColumns: ["id"]
          },
        ]
      }
      experience_visits: {
        Row: {
          companions: string | null
          created_at: string
          household_id: string
          id: string
          notes: string | null
          place_id: string
          rating: number | null
          user_id: string
          visit_date: string
        }
        Insert: {
          companions?: string | null
          created_at?: string
          household_id: string
          id?: string
          notes?: string | null
          place_id: string
          rating?: number | null
          user_id: string
          visit_date?: string
        }
        Update: {
          companions?: string | null
          created_at?: string
          household_id?: string
          id?: string
          notes?: string | null
          place_id?: string
          rating?: number | null
          user_id?: string
          visit_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "experience_visits_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "experience_places"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_forecasts: {
        Row: {
          created_at: string
          forecast_data: Json
          forecast_months: number
          household_id: string | null
          id: string
          summary: string | null
        }
        Insert: {
          created_at?: string
          forecast_data: Json
          forecast_months?: number
          household_id?: string | null
          id?: string
          summary?: string | null
        }
        Update: {
          created_at?: string
          forecast_data?: Json
          forecast_months?: number
          household_id?: string | null
          id?: string
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "financial_forecasts_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      household_invites: {
        Row: {
          created_at: string
          display_name: string | null
          expires_at: string
          household_id: string
          id: string
          invited_by: string
          invited_email: string
          status: string
          token: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          expires_at?: string
          household_id: string
          id?: string
          invited_by: string
          invited_email: string
          status?: string
          token?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          expires_at?: string
          household_id?: string
          id?: string
          invited_by?: string
          invited_email?: string
          status?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "household_invites_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      household_members: {
        Row: {
          household_id: string
          id: string
          joined_at: string
          status: string
          user_id: string
        }
        Insert: {
          household_id: string
          id?: string
          joined_at?: string
          status?: string
          user_id: string
        }
        Update: {
          household_id?: string
          id?: string
          joined_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "household_members_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name?: string
          owner_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
        }
        Relationships: []
      }
      important_dates: {
        Row: {
          category: string
          created_at: string
          event_date: string
          household_id: string | null
          id: string
          is_recurring: boolean
          title: string
          user_id: string
        }
        Insert: {
          category?: string
          created_at?: string
          event_date: string
          household_id?: string | null
          id?: string
          is_recurring?: boolean
          title: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          event_date?: string
          household_id?: string | null
          id?: string
          is_recurring?: boolean
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "important_dates_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      incomes: {
        Row: {
          account: string
          amount: number
          category: string
          created_at: string | null
          created_by_name: string | null
          date: string
          description: string
          household_id: string | null
          id: string
          provider: string | null
          user_id: string | null
        }
        Insert: {
          account: string
          amount: number
          category: string
          created_at?: string | null
          created_by_name?: string | null
          date: string
          description: string
          household_id?: string | null
          id?: string
          provider?: string | null
          user_id?: string | null
        }
        Update: {
          account?: string
          amount?: number
          category?: string
          created_at?: string | null
          created_by_name?: string | null
          date?: string
          description?: string
          household_id?: string | null
          id?: string
          provider?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "incomes_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_plans: {
        Row: {
          created_at: string
          created_by_name: string | null
          date: string
          description: string
          household_id: string | null
          id: string
          meal_type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          created_by_name?: string | null
          date: string
          description?: string
          household_id?: string | null
          id?: string
          meal_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by_name?: string | null
          date?: string
          description?: string
          household_id?: string | null
          id?: string
          meal_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meal_plans_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      organization: {
        Row: {
          created_at: string
          frequency_days: number
          household_id: string | null
          id: string
          next_due_date: string
          status: string
          title: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          frequency_days: number
          household_id?: string | null
          id?: string
          next_due_date: string
          status: string
          title: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          frequency_days?: number
          household_id?: string | null
          id?: string
          next_due_date?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organization_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_records: {
        Row: {
          completed_by: string
          completed_date: string
          created_at: string
          created_by_name: string | null
          household_id: string | null
          id: string
          notes: string | null
          organization_id: string
          user_id: string | null
        }
        Insert: {
          completed_by: string
          completed_date: string
          created_at?: string
          created_by_name?: string | null
          household_id?: string | null
          id?: string
          notes?: string | null
          organization_id: string
          user_id?: string | null
        }
        Update: {
          completed_by?: string
          completed_date?: string
          created_at?: string
          created_by_name?: string | null
          household_id?: string | null
          id?: string
          notes?: string | null
          organization_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organization_records_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_records_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
        ]
      }
      price_history: {
        Row: {
          currency: string
          destination_id: string
          id: string
          price: number
          recorded_at: string
          shopping_item_id: string
          store_id: string
          store_price_id: string | null
        }
        Insert: {
          currency?: string
          destination_id: string
          id?: string
          price: number
          recorded_at?: string
          shopping_item_id: string
          store_id: string
          store_price_id?: string | null
        }
        Update: {
          currency?: string
          destination_id?: string
          id?: string
          price?: number
          recorded_at?: string
          shopping_item_id?: string
          store_id?: string
          store_price_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "price_history_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_history_shopping_item_id_fkey"
            columns: ["shopping_item_id"]
            isOneToOne: false
            referencedRelation: "shopping_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_history_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_history_store_price_id_fkey"
            columns: ["store_price_id"]
            isOneToOne: false
            referencedRelation: "store_prices"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          household_id: string | null
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          household_id?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          household_id?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_costs: {
        Row: {
          cost_type: string
          created_at: string | null
          due_day: number
          expense_category: string
          expense_name: string
          household_id: string | null
          id: string
          is_active: boolean | null
          is_credit_card: boolean
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          cost_type: string
          created_at?: string | null
          due_day: number
          expense_category: string
          expense_name: string
          household_id?: string | null
          id?: string
          is_active?: boolean | null
          is_credit_card?: boolean
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          cost_type?: string
          created_at?: string | null
          due_day?: number
          expense_category?: string
          expense_name?: string
          household_id?: string | null
          id?: string
          is_active?: boolean | null
          is_credit_card?: boolean
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recurring_costs_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      retrospective_events: {
        Row: {
          created_at: string
          description: string | null
          event_date: string | null
          household_id: string | null
          id: string
          is_in_pot: boolean
          marker: string
          title: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          event_date?: string | null
          household_id?: string | null
          id?: string
          is_in_pot?: boolean
          marker: string
          title: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          event_date?: string | null
          household_id?: string | null
          id?: string
          is_in_pot?: boolean
          marker?: string
          title?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "retrospective_events_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      savings_goals: {
        Row: {
          created_at: string
          current_amount: number
          household_id: string | null
          id: string
          month: string
          target_amount: number
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_amount?: number
          household_id?: string | null
          id?: string
          month: string
          target_amount: number
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_amount?: number
          household_id?: string | null
          id?: string
          month?: string
          target_amount?: number
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "savings_goals_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      shared_notes: {
        Row: {
          content: string
          created_at: string
          household_id: string | null
          id: string
          is_done: boolean
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          household_id?: string | null
          id?: string
          is_done?: boolean
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          household_id?: string | null
          id?: string
          is_done?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shared_notes_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_notes_user_id_profiles_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      shopping_item_destinations: {
        Row: {
          created_at: string
          destination_id: string
          id: string
          shopping_item_id: string
        }
        Insert: {
          created_at?: string
          destination_id: string
          id?: string
          shopping_item_id: string
        }
        Update: {
          created_at?: string
          destination_id?: string
          id?: string
          shopping_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shopping_item_destinations_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_item_destinations_shopping_item_id_fkey"
            columns: ["shopping_item_id"]
            isOneToOne: false
            referencedRelation: "shopping_items"
            referencedColumns: ["id"]
          },
        ]
      }
      shopping_items: {
        Row: {
          category: string | null
          created_at: string
          created_by: string
          household_id: string | null
          id: string
          image_url: string | null
          notes: string | null
          priority: string | null
          product_name: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          created_by: string
          household_id?: string | null
          id?: string
          image_url?: string | null
          notes?: string | null
          priority?: string | null
          product_name: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          created_by?: string
          household_id?: string | null
          id?: string
          image_url?: string | null
          notes?: string | null
          priority?: string | null
          product_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shopping_items_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      shopping_list_items: {
        Row: {
          category: string
          checked_by_name: string | null
          consumption_days: number | null
          created_at: string
          created_by_name: string | null
          estimated_price: number | null
          household_id: string | null
          id: string
          is_checked: boolean
          list_id: string
          name: string
          purchased_at: string | null
          quantity: string | null
          user_id: string | null
        }
        Insert: {
          category?: string
          checked_by_name?: string | null
          consumption_days?: number | null
          created_at?: string
          created_by_name?: string | null
          estimated_price?: number | null
          household_id?: string | null
          id?: string
          is_checked?: boolean
          list_id: string
          name: string
          purchased_at?: string | null
          quantity?: string | null
          user_id?: string | null
        }
        Update: {
          category?: string
          checked_by_name?: string | null
          consumption_days?: number | null
          created_at?: string
          created_by_name?: string | null
          estimated_price?: number | null
          household_id?: string | null
          id?: string
          is_checked?: boolean
          list_id?: string
          name?: string
          purchased_at?: string | null
          quantity?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shopping_list_items_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_items_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "shopping_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      shopping_lists: {
        Row: {
          completed_at: string | null
          created_at: string
          household_id: string | null
          id: string
          name: string
          status: string
          user_id: string | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          household_id?: string | null
          id?: string
          name: string
          status?: string
          user_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          household_id?: string | null
          id?: string
          name?: string
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shopping_lists_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      store_prices: {
        Row: {
          created_at: string
          created_by: string
          currency: string
          destination_id: string
          household_id: string | null
          id: string
          last_checked_date: string | null
          link: string | null
          notes: string | null
          price: number
          shopping_item_id: string
          store_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          currency?: string
          destination_id: string
          household_id?: string | null
          id?: string
          last_checked_date?: string | null
          link?: string | null
          notes?: string | null
          price: number
          shopping_item_id: string
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          currency?: string
          destination_id?: string
          household_id?: string | null
          id?: string
          last_checked_date?: string | null
          link?: string | null
          notes?: string | null
          price?: number
          shopping_item_id?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_prices_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_prices_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_prices_shopping_item_id_fkey"
            columns: ["shopping_item_id"]
            isOneToOne: false
            referencedRelation: "shopping_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_prices_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          created_at: string
          created_by: string
          household_id: string | null
          id: string
          logo_url: string | null
          notes: string | null
          store_name: string
          updated_at: string
          website_url: string | null
        }
        Insert: {
          created_at?: string
          created_by: string
          household_id?: string | null
          id?: string
          logo_url?: string | null
          notes?: string | null
          store_name: string
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          household_id?: string | null
          id?: string
          logo_url?: string | null
          notes?: string | null
          store_name?: string
          updated_at?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stores_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      subdestinations: {
        Row: {
          cover_image_url: string | null
          created_at: string
          description: string | null
          destination_id: string | null
          household_id: string | null
          id: string
          name: string
          parent_subdestination_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          cover_image_url?: string | null
          created_at?: string
          description?: string | null
          destination_id?: string | null
          household_id?: string | null
          id?: string
          name: string
          parent_subdestination_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cover_image_url?: string | null
          created_at?: string
          description?: string | null
          destination_id?: string | null
          household_id?: string | null
          id?: string
          name?: string
          parent_subdestination_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subdestinations_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subdestinations_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subdestinations_parent_subdestination_id_fkey"
            columns: ["parent_subdestination_id"]
            isOneToOne: false
            referencedRelation: "subdestinations"
            referencedColumns: ["id"]
          },
        ]
      }
      tip_categories: {
        Row: {
          category_id: string
          id: string
          tip_id: string
        }
        Insert: {
          category_id: string
          id?: string
          tip_id: string
        }
        Update: {
          category_id?: string
          id?: string
          tip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tip_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "travel_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tip_categories_tip_id_fkey"
            columns: ["tip_id"]
            isOneToOne: false
            referencedRelation: "tips"
            referencedColumns: ["id"]
          },
        ]
      }
      tip_photo_groups: {
        Row: {
          color: string
          created_at: string
          household_id: string
          icon: string | null
          id: string
          is_default: boolean
          name: string
          slug: string
          sort_order: number
          user_id: string
        }
        Insert: {
          color?: string
          created_at?: string
          household_id: string
          icon?: string | null
          id?: string
          is_default?: boolean
          name: string
          slug: string
          sort_order?: number
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          household_id?: string
          icon?: string | null
          id?: string
          is_default?: boolean
          name?: string
          slug?: string
          sort_order?: number
          user_id?: string
        }
        Relationships: []
      }
      tip_photos: {
        Row: {
          created_at: string
          id: string
          is_archived: boolean
          photo_group: string
          sort_order: number
          storage_path: string | null
          tip_id: string
          type: string
          uploaded_by: string | null
          url: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_archived?: boolean
          photo_group?: string
          sort_order?: number
          storage_path?: string | null
          tip_id: string
          type?: string
          uploaded_by?: string | null
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          is_archived?: boolean
          photo_group?: string
          sort_order?: number
          storage_path?: string | null
          tip_id?: string
          type?: string
          uploaded_by?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "tip_photos_tip_id_fkey"
            columns: ["tip_id"]
            isOneToOne: false
            referencedRelation: "tips"
            referencedColumns: ["id"]
          },
        ]
      }
      tip_tags: {
        Row: {
          id: string
          tag_id: string
          tip_id: string
        }
        Insert: {
          id?: string
          tag_id: string
          tip_id: string
        }
        Update: {
          id?: string
          tag_id?: string
          tip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tip_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "travel_tags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tip_tags_tip_id_fkey"
            columns: ["tip_id"]
            isOneToOne: false
            referencedRelation: "tips"
            referencedColumns: ["id"]
          },
        ]
      }
      tips: {
        Row: {
          cost: string | null
          created_at: string
          created_by: string
          description: string | null
          destination_id: string
          household_id: string | null
          id: string
          is_must_see: boolean
          is_touristic: boolean
          maps_url: string | null
          personal_notes: string | null
          priority: string
          source: string | null
          source_url: string | null
          status: string
          subdestination_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          cost?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          destination_id: string
          household_id?: string | null
          id?: string
          is_must_see?: boolean
          is_touristic?: boolean
          maps_url?: string | null
          personal_notes?: string | null
          priority?: string
          source?: string | null
          source_url?: string | null
          status?: string
          subdestination_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          cost?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          destination_id?: string
          household_id?: string | null
          id?: string
          is_must_see?: boolean
          is_touristic?: boolean
          maps_url?: string | null
          personal_notes?: string | null
          priority?: string
          source?: string | null
          source_url?: string | null
          status?: string
          subdestination_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tips_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tips_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tips_subdestination_id_fkey"
            columns: ["subdestination_id"]
            isOneToOne: false
            referencedRelation: "subdestinations"
            referencedColumns: ["id"]
          },
        ]
      }
      transaction_attachments: {
        Row: {
          created_at: string | null
          file_name: string
          file_path: string
          file_size: number
          household_id: string | null
          id: string
          mime_type: string
          transaction_id: string
          transaction_type: string
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          file_name: string
          file_path: string
          file_size: number
          household_id?: string | null
          id?: string
          mime_type: string
          transaction_id: string
          transaction_type: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          file_name?: string
          file_path?: string
          file_size?: number
          household_id?: string | null
          id?: string
          mime_type?: string
          transaction_id?: string
          transaction_type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transaction_attachments_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      travel_categories: {
        Row: {
          color: string
          created_at: string
          household_id: string | null
          icon: string | null
          id: string
          name: string
          user_id: string
        }
        Insert: {
          color?: string
          created_at?: string
          household_id?: string | null
          icon?: string | null
          id?: string
          name: string
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          household_id?: string | null
          icon?: string | null
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "travel_categories_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      travel_photos: {
        Row: {
          caption: string | null
          created_at: string
          file_name: string
          file_path: string
          file_size: number
          household_id: string | null
          id: string
          mime_type: string
          place_code: string
          place_type: string
          user_id: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          file_name: string
          file_path: string
          file_size: number
          household_id?: string | null
          id?: string
          mime_type: string
          place_code: string
          place_type: string
          user_id: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number
          household_id?: string | null
          id?: string
          mime_type?: string
          place_code?: string
          place_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "travel_photos_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      travel_shopping_list_items: {
        Row: {
          created_at: string
          custom_name: string | null
          id: string
          is_checked: boolean
          notes: string | null
          priority: number
          quantity: number
          shopping_item_id: string | null
          shopping_list_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          custom_name?: string | null
          id?: string
          is_checked?: boolean
          notes?: string | null
          priority?: number
          quantity?: number
          shopping_item_id?: string | null
          shopping_list_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          custom_name?: string | null
          id?: string
          is_checked?: boolean
          notes?: string | null
          priority?: number
          quantity?: number
          shopping_item_id?: string | null
          shopping_list_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "travel_shopping_list_items_shopping_item_id_fkey"
            columns: ["shopping_item_id"]
            isOneToOne: false
            referencedRelation: "shopping_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "travel_shopping_list_items_shopping_list_id_fkey"
            columns: ["shopping_list_id"]
            isOneToOne: false
            referencedRelation: "travel_shopping_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      travel_shopping_lists: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          destination_id: string | null
          id: string
          is_completed: boolean
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          destination_id?: string | null
          id?: string
          is_completed?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          destination_id?: string | null
          id?: string
          is_completed?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "travel_shopping_lists_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
        ]
      }
      travel_tags: {
        Row: {
          color: string
          created_at: string
          household_id: string | null
          id: string
          name: string
          user_id: string
        }
        Insert: {
          color?: string
          created_at?: string
          household_id?: string | null
          id?: string
          name: string
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          household_id?: string | null
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "travel_tags_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_budget_categories: {
        Row: {
          created_at: string
          currency: string
          estimated_amount: number
          household_id: string | null
          id: string
          name: string
          updated_at: string
          user_id: string
          visit_id: string
        }
        Insert: {
          created_at?: string
          currency?: string
          estimated_amount?: number
          household_id?: string | null
          id?: string
          name: string
          updated_at?: string
          user_id: string
          visit_id: string
        }
        Update: {
          created_at?: string
          currency?: string
          estimated_amount?: number
          household_id?: string | null
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
          visit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_budget_categories_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_budget_categories_visit_id_fkey"
            columns: ["visit_id"]
            isOneToOne: false
            referencedRelation: "destination_visits"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_budget_expenses: {
        Row: {
          amount: number
          category_id: string
          created_at: string
          description: string
          expense_date: string
          household_id: string | null
          id: string
          user_id: string
        }
        Insert: {
          amount: number
          category_id: string
          created_at?: string
          description: string
          expense_date?: string
          household_id?: string | null
          id?: string
          user_id: string
        }
        Update: {
          amount?: number
          category_id?: string
          created_at?: string
          description?: string
          expense_date?: string
          household_id?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_budget_expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "trip_budget_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_budget_expenses_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_checklist_items: {
        Row: {
          category: string
          checked_by_name: string | null
          created_at: string
          household_id: string | null
          id: string
          is_checked: boolean
          sort_order: number
          title: string
          updated_at: string
          user_id: string
          visit_id: string
        }
        Insert: {
          category?: string
          checked_by_name?: string | null
          created_at?: string
          household_id?: string | null
          id?: string
          is_checked?: boolean
          sort_order?: number
          title: string
          updated_at?: string
          user_id: string
          visit_id: string
        }
        Update: {
          category?: string
          checked_by_name?: string | null
          created_at?: string
          household_id?: string | null
          id?: string
          is_checked?: boolean
          sort_order?: number
          title?: string
          updated_at?: string
          user_id?: string
          visit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_checklist_items_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_checklist_items_visit_id_fkey"
            columns: ["visit_id"]
            isOneToOne: false
            referencedRelation: "destination_visits"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_checklist_templates: {
        Row: {
          created_at: string
          household_id: string | null
          id: string
          items: Json
          name: string
          user_id: string
        }
        Insert: {
          created_at?: string
          household_id?: string | null
          id?: string
          items?: Json
          name: string
          user_id: string
        }
        Update: {
          created_at?: string
          household_id?: string | null
          id?: string
          items?: Json
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_checklist_templates_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_detail_photos: {
        Row: {
          caption: string | null
          created_at: string
          file_name: string
          file_path: string
          file_size: number
          household_id: string | null
          id: string
          mime_type: string
          trip_detail_id: string
          user_id: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          file_name: string
          file_path: string
          file_size: number
          household_id?: string | null
          id?: string
          mime_type: string
          trip_detail_id: string
          user_id: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number
          household_id?: string | null
          id?: string
          mime_type?: string
          trip_detail_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_detail_photos_trip_detail_id_fkey"
            columns: ["trip_detail_id"]
            isOneToOne: false
            referencedRelation: "trip_details"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_details: {
        Row: {
          confirmation_code: string | null
          content: string | null
          created_at: string
          end_datetime: string | null
          household_id: string | null
          id: string
          link: string | null
          location: string | null
          start_datetime: string | null
          title: string
          type: string
          updated_at: string
          user_id: string
          visit_id: string
        }
        Insert: {
          confirmation_code?: string | null
          content?: string | null
          created_at?: string
          end_datetime?: string | null
          household_id?: string | null
          id?: string
          link?: string | null
          location?: string | null
          start_datetime?: string | null
          title: string
          type?: string
          updated_at?: string
          user_id: string
          visit_id: string
        }
        Update: {
          confirmation_code?: string | null
          content?: string | null
          created_at?: string
          end_datetime?: string | null
          household_id?: string | null
          id?: string
          link?: string | null
          location?: string | null
          start_datetime?: string | null
          title?: string
          type?: string
          updated_at?: string
          user_id?: string
          visit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_details_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_details_visit_id_fkey"
            columns: ["visit_id"]
            isOneToOne: false
            referencedRelation: "destination_visits"
            referencedColumns: ["id"]
          },
        ]
      }
      user_settings: {
        Row: {
          created_at: string
          id: string
          notification_hour: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          notification_hour?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          notification_hour?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_shortcuts: {
        Row: {
          created_at: string
          household_id: string | null
          icon: string
          id: string
          label: string
          route: string
          section: string
          shortcut_key: string
          sort_order: number
          user_id: string | null
        }
        Insert: {
          created_at?: string
          household_id?: string | null
          icon: string
          id?: string
          label: string
          route: string
          section?: string
          shortcut_key: string
          sort_order?: number
          user_id?: string | null
        }
        Update: {
          created_at?: string
          household_id?: string | null
          icon?: string
          id?: string
          label?: string
          route?: string
          section?: string
          shortcut_key?: string
          sort_order?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_shortcuts_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      visited_countries: {
        Row: {
          country_code: string
          created_at: string
          household_id: string | null
          id: string
          notes: string | null
          rating: number | null
          user_id: string
          visited_date: string | null
        }
        Insert: {
          country_code: string
          created_at?: string
          household_id?: string | null
          id?: string
          notes?: string | null
          rating?: number | null
          user_id: string
          visited_date?: string | null
        }
        Update: {
          country_code?: string
          created_at?: string
          household_id?: string | null
          id?: string
          notes?: string | null
          rating?: number | null
          user_id?: string
          visited_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "visited_countries_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      visited_states: {
        Row: {
          created_at: string
          household_id: string | null
          id: string
          notes: string | null
          rating: number | null
          state_code: string
          user_id: string
          visited_date: string | null
        }
        Insert: {
          created_at?: string
          household_id?: string | null
          id?: string
          notes?: string | null
          rating?: number | null
          state_code: string
          user_id: string
          visited_date?: string | null
        }
        Update: {
          created_at?: string
          household_id?: string | null
          id?: string
          notes?: string | null
          rating?: number | null
          state_code?: string
          user_id?: string
          visited_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "visited_states_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_household_invite: {
        Args: { _invite_id: string }
        Returns: undefined
      }
      get_auth_email: { Args: never; Returns: string }
      get_user_household_id: { Args: { _user_id: string }; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "casa">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  casa: {
    Enums: {},
  },
} as const
