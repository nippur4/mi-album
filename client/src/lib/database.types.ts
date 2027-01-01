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
    PostgrestVersion: "14.5"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      album_qr_secrets: {
        Row: {
          album_id: string
          qr_secret: string
        }
        ComputedFields: never
        Insert: {
          album_id: string
          qr_secret: string
        }
        Update: {
          album_id?: string
          qr_secret?: string
        }
        Relationships: [
          {
            foreignKeyName: "album_qr_secrets_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: true
            referencedRelation: "albums"
            referencedColumns: ["id"]
          },
        ]
      }
      album_reports: {
        Row: {
          album_id: string
          created_at: string
          details: string | null
          id: string
          reason: string
          reporter_id: string
          resolved_at: string | null
        }
        ComputedFields: never
        Insert: {
          album_id: string
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reporter_id: string
          resolved_at?: string | null
        }
        Update: {
          album_id?: string
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          resolved_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "album_reports_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "album_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      albums: {
        Row: {
          blocked_at: string | null
          cover_large_key: string | null
          cover_thumb_key: string | null
          created_at: string
          id: string
          is_public: boolean
          name: string
          number_start: number
          owner_hidden: boolean
          owner_id: string | null
          pack_config: NonNullable<Json>
          pack_large_key: string | null
          pack_thumb_key: string | null
          page_bg_color: string
          page_cell_aspect: string
          page_layout: string
          page_overrides: NonNullable<Json>
          page_texture: string
          public_rank: number
          public_request_note: string | null
          public_requested_at: string | null
          published_at: string | null
          retired_at: string | null
          share_code: string
          status: Database["public"]["Enums"]["album_status"]
          total_stickers: number
          trade_config: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          blocked_at?: string | null
          cover_large_key?: string | null
          cover_thumb_key?: string | null
          created_at?: string
          id?: string
          is_public?: boolean
          name: string
          number_start?: number
          owner_hidden?: boolean
          owner_id?: string | null
          pack_config?: NonNullable<Json>
          pack_large_key?: string | null
          pack_thumb_key?: string | null
          page_bg_color?: string
          page_cell_aspect?: string
          page_layout?: string
          page_overrides?: NonNullable<Json>
          page_texture?: string
          public_rank?: number
          public_request_note?: string | null
          public_requested_at?: string | null
          published_at?: string | null
          retired_at?: string | null
          share_code: string
          status?: Database["public"]["Enums"]["album_status"]
          total_stickers: number
          trade_config?: NonNullable<Json>
        }
        Update: {
          blocked_at?: string | null
          cover_large_key?: string | null
          cover_thumb_key?: string | null
          created_at?: string
          id?: string
          is_public?: boolean
          name?: string
          number_start?: number
          owner_hidden?: boolean
          owner_id?: string | null
          pack_config?: NonNullable<Json>
          pack_large_key?: string | null
          pack_thumb_key?: string | null
          page_bg_color?: string
          page_cell_aspect?: string
          page_layout?: string
          page_overrides?: NonNullable<Json>
          page_texture?: string
          public_rank?: number
          public_request_note?: string | null
          public_requested_at?: string | null
          published_at?: string | null
          retired_at?: string | null
          share_code?: string
          status?: Database["public"]["Enums"]["album_status"]
          total_stickers?: number
          trade_config?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "albums_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      packs: {
        Row: {
          album_id: string
          contents: Json | null
          granted_at: string
          id: string
          opened_at: string | null
          source: Database["public"]["Enums"]["pack_source"]
          special: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          album_id: string
          contents?: Json | null
          granted_at?: string
          id?: string
          opened_at?: string | null
          source: Database["public"]["Enums"]["pack_source"]
          special?: boolean
          user_id: string
        }
        Update: {
          album_id?: string
          contents?: Json | null
          granted_at?: string
          id?: string
          opened_at?: string | null
          source?: Database["public"]["Enums"]["pack_source"]
          special?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "packs_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      preset_images: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          kind: string
          large_key: string
          name: string
          sort_order: number
          thumb_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          large_key: string
          name: string
          sort_order?: number
          thumb_key: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          large_key?: string
          name?: string
          sort_order?: number
          thumb_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "preset_images_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_push_tokens: {
        Row: {
          push_token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          push_token: string
          user_id: string
        }
        Update: {
          push_token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_push_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_thumb_key: string | null
          avatar_url: string | null
          created_at: string
          display_name: string
          id: string
          is_admin: boolean
        }
        ComputedFields: never
        Insert: {
          avatar_thumb_key?: string | null
          avatar_url?: string | null
          created_at?: string
          display_name: string
          id: string
          is_admin?: boolean
        }
        Update: {
          avatar_thumb_key?: string | null
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id?: string
          is_admin?: boolean
        }
        Relationships: []
      }
      stickers: {
        Row: {
          album_id: string
          created_at: string
          id: string
          large_key: string
          name: string
          number: number
          qr_only: boolean
          rarity: Database["public"]["Enums"]["sticker_rarity"]
          thumb_key: string
          traits: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          album_id: string
          created_at?: string
          id?: string
          large_key: string
          name: string
          number: number
          qr_only?: boolean
          rarity?: Database["public"]["Enums"]["sticker_rarity"]
          thumb_key: string
          traits?: NonNullable<Json>
        }
        Update: {
          album_id?: string
          created_at?: string
          id?: string
          large_key?: string
          name?: string
          number?: number
          qr_only?: boolean
          rarity?: Database["public"]["Enums"]["sticker_rarity"]
          thumb_key?: string
          traits?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "stickers_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "albums"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          entitlement_id: string
          expires_at: string
          original_transaction_id: string
          plan: Database["public"]["Enums"]["subscription_plan"]
          provider: string
          status: Database["public"]["Enums"]["subscription_status"]
          store: Database["public"]["Enums"]["subscription_store"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          entitlement_id: string
          expires_at: string
          original_transaction_id: string
          plan: Database["public"]["Enums"]["subscription_plan"]
          provider?: string
          status: Database["public"]["Enums"]["subscription_status"]
          store: Database["public"]["Enums"]["subscription_store"]
          updated_at?: string
          user_id: string
        }
        Update: {
          entitlement_id?: string
          expires_at?: string
          original_transaction_id?: string
          plan?: Database["public"]["Enums"]["subscription_plan"]
          provider?: string
          status?: Database["public"]["Enums"]["subscription_status"]
          store?: Database["public"]["Enums"]["subscription_store"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_offers: {
        Row: {
          album_id: string
          created_at: string
          expires_at: string
          from_user: string
          id: string
          offered_sticker_id: string
          requested_sticker_id: string
          resolved_at: string | null
          status: Database["public"]["Enums"]["trade_status"]
          to_user: string
        }
        ComputedFields: never
        Insert: {
          album_id: string
          created_at?: string
          expires_at?: string
          from_user: string
          id?: string
          offered_sticker_id: string
          requested_sticker_id: string
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["trade_status"]
          to_user: string
        }
        Update: {
          album_id?: string
          created_at?: string
          expires_at?: string
          from_user?: string
          id?: string
          offered_sticker_id?: string
          requested_sticker_id?: string
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["trade_status"]
          to_user?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_offers_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_offers_from_user_fkey"
            columns: ["from_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_offers_offered_sticker_id_fkey"
            columns: ["offered_sticker_id"]
            isOneToOne: false
            referencedRelation: "stickers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_offers_offered_sticker_id_fkey"
            columns: ["offered_sticker_id"]
            isOneToOne: false
            referencedRelation: "v_user_album_inventory"
            referencedColumns: ["sticker_id"]
          },
          {
            foreignKeyName: "trade_offers_requested_sticker_id_fkey"
            columns: ["requested_sticker_id"]
            isOneToOne: false
            referencedRelation: "stickers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_offers_requested_sticker_id_fkey"
            columns: ["requested_sticker_id"]
            isOneToOne: false
            referencedRelation: "v_user_album_inventory"
            referencedColumns: ["sticker_id"]
          },
          {
            foreignKeyName: "trade_offers_to_user_fkey"
            columns: ["to_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_album_membership: {
        Row: {
          accept_owned: boolean
          album_id: string
          daily_muted: boolean
          daily_notified_at: string | null
          hidden: boolean
          joined_at: string
          last_daily_claim_at: string | null
          last_qr_redeem_at: string | null
          last_special_redeem_at: string | null
          trade_when_complete: boolean
          user_id: string
          welcome_granted: boolean
        }
        ComputedFields: never
        Insert: {
          accept_owned?: boolean
          album_id: string
          daily_muted?: boolean
          daily_notified_at?: string | null
          hidden?: boolean
          joined_at?: string
          last_daily_claim_at?: string | null
          last_qr_redeem_at?: string | null
          last_special_redeem_at?: string | null
          trade_when_complete?: boolean
          user_id: string
          welcome_granted?: boolean
        }
        Update: {
          accept_owned?: boolean
          album_id?: string
          daily_muted?: boolean
          daily_notified_at?: string | null
          hidden?: boolean
          joined_at?: string
          last_daily_claim_at?: string | null
          last_qr_redeem_at?: string | null
          last_special_redeem_at?: string | null
          trade_when_complete?: boolean
          user_id?: string
          welcome_granted?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "user_album_membership_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_album_membership_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_collection: {
        Row: {
          first_obtained_at: string
          last_obtained_at: string
          pasted: boolean
          quantity: number
          sticker_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          first_obtained_at?: string
          last_obtained_at?: string
          pasted?: boolean
          quantity: number
          sticker_id: string
          user_id: string
        }
        Update: {
          first_obtained_at?: string
          last_obtained_at?: string
          pasted?: boolean
          quantity?: number
          sticker_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_collection_sticker_id_fkey"
            columns: ["sticker_id"]
            isOneToOne: false
            referencedRelation: "stickers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_collection_sticker_id_fkey"
            columns: ["sticker_id"]
            isOneToOne: false
            referencedRelation: "v_user_album_inventory"
            referencedColumns: ["sticker_id"]
          },
          {
            foreignKeyName: "user_collection_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_favorites: {
        Row: {
          created_at: string
          favorite_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          favorite_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          favorite_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_favorites_favorite_id_fkey"
            columns: ["favorite_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      v_user_album_inventory: {
        Row: {
          album_id: string | null
          missing: boolean | null
          pasted: boolean | null
          quantity: number | null
          rarity: Database["public"]["Enums"]["sticker_rarity"] | null
          sticker_id: string | null
          sticker_number: number | null
          tradable_stock: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "user_album_membership_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_album_membership_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _cron_notify_daily_available: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      _fn_ad_albums: { Args: Record<PropertyKey, never>; Returns: string[] }
      _fn_ad_packs_today: { Args: { p_user_id: string }; Returns: number }
      _fn_album_completed: {
        Args: { p_album_id: string; p_total: number; p_user: string }
        Returns: boolean
      }
      _fn_daily_interval: {
        Args: { p_cooldown_hours: number }
        Returns: string
      }
      _fn_notify_admins: {
        Args: { p_body: string; p_data: Json; p_title: string }
        Returns: undefined
      }
      _send_push: {
        Args: {
          p_body: string
          p_data?: Json
          p_title: string
          p_user_id: string
        }
        Returns: undefined
      }
      fn_ad_pack_status: { Args: { p_album_id: string }; Returns: Json }
      fn_ad_pack_summary: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_add_sticker: {
        Args: {
          p_album_id: string
          p_large_key: string
          p_name: string
          p_number: number
          p_rarity: Database["public"]["Enums"]["sticker_rarity"]
          p_thumb_key: string
          p_traits?: Json
        }
        Returns: string
      }
      fn_admin_album_review: { Args: { p_album_id: string }; Returns: Json }
      fn_admin_block_album: { Args: { p_album_id: string }; Returns: undefined }
      fn_admin_create_preset: {
        Args: {
          p_id: string
          p_kind: string
          p_large_key: string
          p_name: string
          p_sort_order?: number
          p_thumb_key: string
        }
        Returns: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          kind: string
          large_key: string
          name: string
          sort_order: number
          thumb_key: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "preset_images"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_admin_delete_album: {
        Args: { p_album_id: string }
        Returns: undefined
      }
      fn_admin_delete_preset: { Args: { p_id: string }; Returns: undefined }
      fn_admin_list_album_reports: {
        Args: Record<PropertyKey, never>
        Returns: {
          album_id: string
          album_name: string
          blocked_at: string
          is_public: boolean
          last_reported_at: string
          owner_id: string
          owner_name: string
          report_count: number
          reports: Json
          status: Database["public"]["Enums"]["album_status"]
        }[]
      }
      fn_admin_list_albums: {
        Args: Record<PropertyKey, never>
        Returns: {
          blocked_at: string
          created_at: string
          id: string
          is_public: boolean
          member_count: number
          name: string
          owner_id: string
          owner_name: string
          public_rank: number
          public_request_note: string
          public_requested_at: string
          published_at: string
          report_count: number
          status: Database["public"]["Enums"]["album_status"]
          total_stickers: number
        }[]
      }
      fn_admin_list_presets: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          kind: string
          large_key: string
          name: string
          sort_order: number
          thumb_key: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "preset_images"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      fn_admin_pending_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          public_requests: number
          reports: number
        }[]
      }
      fn_admin_resolve_album_reports: {
        Args: { p_album_id: string }
        Returns: undefined
      }
      fn_admin_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_admin_unblock_album: {
        Args: { p_album_id: string }
        Returns: undefined
      }
      fn_admin_update_preset: {
        Args: {
          p_active?: boolean
          p_id: string
          p_name?: string
          p_sort_order?: number
        }
        Returns: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          kind: string
          large_key: string
          name: string
          sort_order: number
          thumb_key: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "preset_images"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_album_matches: {
        Args: { p_album_id: string; p_limit?: number }
        Returns: {
          i_give_sticker_id: string
          i_give_sticker_name: string
          i_give_sticker_number: number
          i_give_sticker_rarity: Database["public"]["Enums"]["sticker_rarity"]
          i_give_sticker_thumb_key: string
          other_user_avatar_url: string
          other_user_id: string
          other_user_name: string
          they_give_sticker_id: string
          they_give_sticker_name: string
          they_give_sticker_number: number
          they_give_sticker_rarity: Database["public"]["Enums"]["sticker_rarity"]
          they_give_sticker_thumb_key: string
        }[]
      }
      fn_album_player_count: { Args: { p_album_id: string }; Returns: number }
      fn_album_progress: {
        Args: { p_album_ids: string[] }
        Returns: {
          album_id: string
          my_pasted_count: number
          stickers_loaded: number
          total_stickers: number
        }[]
      }
      fn_apply_pack_open: {
        Args: { p_pack_id: string; p_sticker_ids: string[]; p_user: string }
        Returns: Json
      }
      fn_apply_qr_redeem: {
        Args: { p_album_id: string; p_special?: boolean; p_user: string }
        Returns: Json
      }
      fn_archive_album: { Args: { p_album_id: string }; Returns: undefined }
      fn_archive_album_by_owner: {
        Args: { p_album_id: string }
        Returns: undefined
      }
      fn_assert_owner: {
        Args: { p_album_id: string }
        Returns: {
          blocked_at: string | null
          cover_large_key: string | null
          cover_thumb_key: string | null
          created_at: string
          id: string
          is_public: boolean
          name: string
          number_start: number
          owner_hidden: boolean
          owner_id: string | null
          pack_config: NonNullable<Json>
          pack_large_key: string | null
          pack_thumb_key: string | null
          page_bg_color: string
          page_cell_aspect: string
          page_layout: string
          page_overrides: NonNullable<Json>
          page_texture: string
          public_rank: number
          public_request_note: string | null
          public_requested_at: string | null
          published_at: string | null
          retired_at: string | null
          share_code: string
          status: Database["public"]["Enums"]["album_status"]
          total_stickers: number
          trade_config: NonNullable<Json>
        }
        SetofOptions: {
          from: "*"
          to: "albums"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_block_user: { Args: { p_blocked: string }; Returns: undefined }
      fn_cancel_album_public_request: {
        Args: { p_album_id: string }
        Returns: undefined
      }
      fn_claim_ad_pack: { Args: { p_album_id: string }; Returns: Json }
      fn_claim_daily_pack: { Args: { p_album_id: string }; Returns: Json }
      fn_count_active_albums: { Args: { p_owner: string }; Returns: number }
      fn_create_album: {
        Args: {
          p_cover_large_key?: string
          p_cover_thumb_key?: string
          p_name: string
          p_pack_large_key?: string
          p_pack_thumb_key?: string
          p_total_stickers: number
        }
        Returns: string
      }
      fn_create_trade_offer: {
        Args: {
          p_album_id: string
          p_offered_sticker_id: string
          p_requested_sticker_id: string
          p_to_user: string
        }
        Returns: Json
      }
      fn_delete_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fn_delete_album: {
        Args: { p_album_id: string; p_confirm_email: string }
        Returns: string
      }
      fn_delete_sticker: { Args: { p_sticker_id: string }; Returns: undefined }
      fn_enable_album_qr: { Args: { p_album_id: string }; Returns: undefined }
      fn_enforce_expired_subscriptions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fn_enforce_subscription_gates: {
        Args: { p_owner_id: string }
        Returns: undefined
      }
      fn_favorite_trades: {
        Args: Record<PropertyKey, never>
        Returns: {
          album_id: string
          album_name: string
          matches: number
          user_id: string
        }[]
      }
      fn_gen_share_code: { Args: Record<PropertyKey, never>; Returns: string }
      fn_grant_packs: {
        Args: {
          p_album: string
          p_count: number
          p_source: Database["public"]["Enums"]["pack_source"]
          p_user: string
        }
        Returns: string[]
      }
      fn_hide_album_by_player: {
        Args: { p_album_id: string }
        Returns: undefined
      }
      fn_home_bundle: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_is_pro: { Args: { p_user: string }; Returns: boolean }
      fn_join_album: { Args: { p_share_code: string }; Returns: Json }
      fn_my_achievement_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      fn_my_avatar_unlocks: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_my_blocks: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_thumb_key: string
          blocked_id: string
          created_at: string
          display_name: string
        }[]
      }
      fn_my_favorites: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_thumb_key: string
          display_name: string
          user_id: string
        }[]
      }
      fn_my_offer_flags: {
        Args: Record<PropertyKey, never>
        Returns: {
          incoming_qty: number
          offer_id: string
          sender_blocked: boolean
        }[]
      }
      fn_my_packs_tab_data: { Args: Record<PropertyKey, never>; Returns: Json }
      fn_my_pending_packs: {
        Args: Record<PropertyKey, never>
        Returns: {
          album_id: string
          album_name: string
          cover_thumb_key: string
          pack_thumb_key: string
          pending_count: number
        }[]
      }
      fn_my_trade_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          album_id: string
          matches: number
          trade_limit: Json
        }[]
      }
      fn_paste_sticker: { Args: { p_sticker_id: string }; Returns: undefined }
      fn_player_album_sidedata: { Args: { p_album_id: string }; Returns: Json }
      fn_publish_album: { Args: { p_album_id: string }; Returns: undefined }
      fn_register_push_token: { Args: { p_token: string }; Returns: undefined }
      fn_reject_album_public_request: {
        Args: { p_album_id: string }
        Returns: undefined
      }
      fn_release_album_specials: {
        Args: { p_album_id: string }
        Returns: undefined
      }
      fn_report_album: {
        Args: { p_album: string; p_details?: string; p_reason: string }
        Returns: undefined
      }
      fn_request_album_public: {
        Args: { p_album_id: string; p_note: string }
        Returns: undefined
      }
      fn_resolve_trade_offer: {
        Args: { p_action: string; p_offer_id: string }
        Returns: Json
      }
      fn_rotate_qr_secret: { Args: { p_album_id: string }; Returns: undefined }
      fn_search_users: {
        Args: { p_query: string }
        Returns: {
          avatar_thumb_key: string
          display_name: string
          user_id: string
        }[]
      }
      fn_set_album_public: {
        Args: { p_album_id: string; p_is_public: boolean }
        Returns: undefined
      }
      fn_set_album_public_rank: {
        Args: { p_album_id: string; p_rank: number }
        Returns: undefined
      }
      fn_set_album_special: {
        Args: { p_album_id: string; p_enabled: boolean; p_pack_size?: number }
        Returns: undefined
      }
      fn_set_daily_muted: {
        Args: { p_album_id: string; p_muted: boolean }
        Returns: undefined
      }
      fn_set_favorite: {
        Args: { p_on: boolean; p_user: string }
        Returns: undefined
      }
      fn_set_free_active_album: {
        Args: { p_album_id: string }
        Returns: undefined
      }
      fn_set_sticker_qr_only: {
        Args: { p_qr_only: boolean; p_sticker_id: string }
        Returns: undefined
      }
      fn_set_trade_prefs: {
        Args: {
          p_accept_owned: boolean
          p_album_id: string
          p_trade_when_complete: boolean
        }
        Returns: undefined
      }
      fn_subscription_upsert: {
        Args: {
          p_entitlement_id: string
          p_expires_at: string
          p_original_transaction_id: string
          p_plan: Database["public"]["Enums"]["subscription_plan"]
          p_status: Database["public"]["Enums"]["subscription_status"]
          p_store: Database["public"]["Enums"]["subscription_store"]
          p_user_id: string
        }
        Returns: undefined
      }
      fn_swap_sticker_positions: {
        Args: { p_album_id: string; p_number_a: number; p_number_b: number }
        Returns: undefined
      }
      fn_trade_limit_reached: {
        Args: { p_album_id: string; p_trade_config: Json; p_user: string }
        Returns: boolean
      }
      fn_trade_limit_status: { Args: { p_album_id: string }; Returns: Json }
      fn_unarchive_album_by_owner: {
        Args: { p_album_id: string }
        Returns: undefined
      }
      fn_unblock_user: { Args: { p_blocked: string }; Returns: undefined }
      fn_unhide_album_by_player: {
        Args: { p_album_id: string }
        Returns: undefined
      }
      fn_update_album_content: {
        Args: {
          p_album_id: string
          p_cover_large_key?: string
          p_cover_thumb_key?: string
          p_name?: string
          p_pack_large_key?: string
          p_pack_thumb_key?: string
          p_total_stickers?: number
        }
        Returns: undefined
      }
      fn_update_album_economy: {
        Args: {
          p_album_id: string
          p_pack_config?: Json
          p_trade_config?: Json
        }
        Returns: undefined
      }
      fn_update_album_pages: {
        Args: {
          p_album_id: string
          p_bg_color: string
          p_cell_aspect: string
          p_layout: string
          p_overrides: Json
          p_texture: string
        }
        Returns: undefined
      }
      fn_update_avatar: { Args: { p_thumb_key?: string }; Returns: undefined }
      fn_update_display_name: {
        Args: { p_new_name: string }
        Returns: undefined
      }
      fn_update_sticker: {
        Args: {
          p_large_key?: string
          p_name?: string
          p_rarity?: Database["public"]["Enums"]["sticker_rarity"]
          p_sticker_id: string
          p_thumb_key?: string
          p_traits?: Json
        }
        Returns: undefined
      }
    }
    Enums: {
      album_status: "draft" | "published" | "read_only" | "archived"
      pack_source: "welcome" | "daily" | "qr" | "admin" | "ad"
      sticker_rarity: "common" | "rare" | "epic" | "legendary"
      subscription_plan: "monthly" | "annual"
      subscription_status: "active" | "in_grace" | "expired" | "cancelled"
      subscription_store: "app_store" | "play_store"
      trade_status:
        | "pending"
        | "accepted"
        | "rejected"
        | "cancelled"
        | "expired"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      album_status: ["draft", "published", "read_only", "archived"],
      pack_source: ["welcome", "daily", "qr", "admin", "ad"],
      sticker_rarity: ["common", "rare", "epic", "legendary"],
      subscription_plan: ["monthly", "annual"],
      subscription_status: ["active", "in_grace", "expired", "cancelled"],
      subscription_store: ["app_store", "play_store"],
      trade_status: ["pending", "accepted", "rejected", "cancelled", "expired"],
    },
  },
} as const
