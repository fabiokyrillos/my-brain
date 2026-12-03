export type TipCost = 'cheap' | 'medium' | 'expensive';
export type TipPriority = 'low' | 'medium' | 'high';
export type TipStatus = 'want_to_go' | 'been_there' | 'discarded';
export type TipSource = 'instagram' | 'youtube' | 'tiktok' | 'website' | 'other';
export type PhotoType = 'external' | 'upload';

export interface TravelCountry {
  id: string;
  name: string;
  code: string | null;
  flag_emoji: string | null;
  created_at: string;
}

export interface Destination {
  id: string;
  name: string;
  country_id: string;
  description: string | null;
  cover_image_url: string | null;
  default_currency: string | null;
  is_active: boolean;
  user_id: string;
  created_at: string;
  updated_at: string;
  country?: TravelCountry;
  tips_count?: number;
}

export interface Subdestination {
  id: string;
  name: string;
  destination_id: string | null;
  parent_subdestination_id: string | null;
  description: string | null;
  cover_image_url: string | null;
  user_id: string;
  created_at: string;
  updated_at: string;
  destination?: Destination;
  parent?: Subdestination;
  children?: Subdestination[];
  tips_count?: number;
}

export interface TravelCategory {
  id: string;
  name: string;
  color: string;
  icon: string | null;
  user_id: string;
  created_at: string;
}

export interface TravelTag {
  id: string;
  name: string;
  color: string;
  user_id: string;
  created_at: string;
}

export interface TipPhoto {
  id: string;
  tip_id: string;
  type: PhotoType;
  url: string;
  storage_path: string | null;
  uploaded_by: string | null;
  created_at: string;
  photo_group?: string;
  is_archived?: boolean;
  sort_order?: number;
}

export interface TipPhotoGroup {
  id: string;
  household_id: string;
  user_id: string;
  name: string;
  slug: string;
  color: string;
  icon: string | null;
  is_default: boolean;
  sort_order: number;
  created_at: string;
}

export interface Tip {
  id: string;
  title: string;
  description: string | null;
  personal_notes: string | null;
  destination_id: string;
  subdestination_id: string | null;
  cost: TipCost | null;
  priority: TipPriority;
  status: TipStatus;
  is_touristic: boolean;
  is_must_see: boolean;
  source: TipSource | null;
  source_url: string | null;
  maps_url: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  destination?: Destination;
  subdestination?: Subdestination;
  categories?: TravelCategory[];
  tags?: TravelTag[];
  photos?: TipPhoto[];
}

export interface TipFormData {
  title: string;
  description?: string;
  personal_notes?: string;
  destination_id: string;
  subdestination_id?: string;
  category_ids: string[];
  tag_ids?: string[];
  cost?: TipCost;
  priority: TipPriority;
  status: TipStatus;
  is_touristic: boolean;
  is_must_see: boolean;
  source?: TipSource;
  source_url?: string;
  maps_url?: string;
  photo_urls?: string[];
}
