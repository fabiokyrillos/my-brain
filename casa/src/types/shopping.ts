export type ShoppingPriority = 'low' | 'medium' | 'high';

export interface ShoppingItem {
  id: string;
  product_name: string;
  category: string | null;
  image_url: string | null;
  notes: string | null;
  priority: ShoppingPriority | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export const SHOPPING_PRIORITIES: { value: ShoppingPriority; label: string; emoji: string }[] = [
  { value: 'high', label: 'Alta', emoji: '🔴' },
  { value: 'medium', label: 'Média', emoji: '🟡' },
  { value: 'low', label: 'Baixa', emoji: '🟢' },
];

export interface Store {
  id: string;
  store_name: string;
  logo_url: string | null;
  website_url: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface StorePrice {
  id: string;
  shopping_item_id: string;
  store_id: string;
  destination_id: string;
  price: number;
  currency: string;
  link: string | null;
  notes: string | null;
  last_checked_date: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  store?: Store;
  shopping_item?: ShoppingItem;
}

export interface ShoppingItemWithPrices extends ShoppingItem {
  prices: StorePrice[];
  min_price?: number;
  best_store?: Store;
  savings?: number;
  savings_percent?: number;
}

export const SHOPPING_CATEGORIES = [
  'Eletrônicos', 'Roupas', 'Calçados', 'Acessórios', 'Cosméticos',
  'Alimentos', 'Brinquedos', 'Esportes', 'Casa', 'Outros'
] as const;

export const CURRENCIES = [
  { code: 'USD', symbol: '$', name: 'Dólar Americano' },
  { code: 'BRL', symbol: 'R$', name: 'Real Brasileiro' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'Libra Esterlina' },
  { code: 'PYG', symbol: '₲', name: 'Guarani Paraguaio' },
  { code: 'ARS', symbol: '$', name: 'Peso Argentino' },
  { code: 'CLP', symbol: '$', name: 'Peso Chileno' },
  { code: 'JPY', symbol: '¥', name: 'Iene Japonês' },
] as const;
