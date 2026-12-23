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
    PostgrestVersion: "17.2"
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
      katalog: {
        Row: {
          created_at: string
          deskripsi: string | null
          foto_url: string | null
          harga: number
          harga_diskon: number | null
          id: string
          kategori: string
          kondisi: string
          min_order: number
          nama: string
          pajak: string
          satuan: string
          status: string
          stok: number
          umkm: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deskripsi?: string | null
          foto_url?: string | null
          harga?: number
          harga_diskon?: number | null
          id?: string
          kategori: string
          kondisi?: string
          min_order?: number
          nama: string
          pajak?: string
          satuan?: string
          status?: string
          stok?: number
          umkm?: boolean
        }
        Update: {
          created_at?: string
          deskripsi?: string | null
          foto_url?: string | null
          harga?: number
          harga_diskon?: number | null
          id?: string
          kategori?: string
          kondisi?: string
          min_order?: number
          nama?: string
          pajak?: string
          satuan?: string
          status?: string
          stok?: number
          umkm?: boolean
        }
        Relationships: []
      }
      pesanan: {
        Row: {
          alamat: string
          catatan: string | null
          created_at: string
          id: string
          instansi: string
          kode_referensi: string
          kurir: string
          lama_pekerjaan: string
          status: string
          sumber_dana: string
          total_harga: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          alamat: string
          catatan?: string | null
          created_at?: string
          id?: string
          instansi: string
          kode_referensi: string
          kurir?: string
          lama_pekerjaan?: string
          status?: string
          sumber_dana?: string
          total_harga?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          alamat?: string
          catatan?: string | null
          created_at?: string
          id?: string
          instansi?: string
          kode_referensi?: string
          kurir?: string
          lama_pekerjaan?: string
          status?: string
          sumber_dana?: string
          total_harga?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      pesanan_item: {
        Row: {
          balasan_admin: string | null
          catatan_nego: string | null
          harga_nego: number | null
          harga_satuan: number
          harga_tawar_admin: number | null
          id: string
          jumlah: number
          katalog_id: string | null
          nama_produk_snapshot: string
          pesanan_id: string
          satuan: string
          status_nego: string
        }
        ComputedFields: never
        Insert: {
          balasan_admin?: string | null
          catatan_nego?: string | null
          harga_nego?: number | null
          harga_satuan?: number
          harga_tawar_admin?: number | null
          id?: string
          jumlah?: number
          katalog_id?: string | null
          nama_produk_snapshot: string
          pesanan_id: string
          satuan?: string
          status_nego?: string
        }
        Update: {
          balasan_admin?: string | null
          catatan_nego?: string | null
          harga_nego?: number | null
          harga_satuan?: number
          harga_tawar_admin?: number | null
          id?: string
          jumlah?: number
          katalog_id?: string | null
          nama_produk_snapshot?: string
          pesanan_id?: string
          satuan?: string
          status_nego?: string
        }
        Relationships: [
          {
            foreignKeyName: "pesanan_item_katalog_id_fkey"
            columns: ["katalog_id"]
            isOneToOne: false
            referencedRelation: "katalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pesanan_item_pesanan_id_fkey"
            columns: ["pesanan_id"]
            isOneToOne: false
            referencedRelation: "pesanan"
            referencedColumns: ["id"]
          },
        ]
      }
      procurement_requests: {
        Row: {
          category: string
          created_at: string
          id: number
          institution: string
          notes: string | null
          quantity: number
          reference_code: string
          specification: string
          status: string
          unit: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id?: never
          institution: string
          notes?: string | null
          quantity: number
          reference_code: string
          specification: string
          status?: string
          unit?: string
          user_id?: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: never
          institution?: string
          notes?: string | null
          quantity?: number
          reference_code?: string
          specification?: string
          status?: string
          unit?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          role: string
          user_id: string
        }
        Update: {
          role?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      custom_access_token_hook: { Args: { event: Json }; Returns: Json }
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
    Enums: {},
  },
} as const
