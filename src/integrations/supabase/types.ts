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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      autorizacoes: {
        Row: {
          agricultor_email: string | null
          agricultor_id: string
          created_at: string
          id: string
          status: string
          tecnico_id: string
          tecnico_nome: string | null
          updated_at: string
        }
        Insert: {
          agricultor_email?: string | null
          agricultor_id: string
          created_at?: string
          id?: string
          status?: string
          tecnico_id: string
          tecnico_nome?: string | null
          updated_at?: string
        }
        Update: {
          agricultor_email?: string | null
          agricultor_id?: string
          created_at?: string
          id?: string
          status?: string
          tecnico_id?: string
          tecnico_nome?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      financeiro: {
        Row: {
          categoria: string
          created_at: string
          data: string
          id: string
          origem: string
          tipo: string
          user_id: string
          valor: number
        }
        Insert: {
          categoria: string
          created_at?: string
          data: string
          id: string
          origem?: string
          tipo: string
          user_id: string
          valor: number
        }
        Update: {
          categoria?: string
          created_at?: string
          data?: string
          id?: string
          origem?: string
          tipo?: string
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      perfis: {
        Row: {
          atualizado_em: number
          avisos_resolvidos: Json
          cadastro_etapa: number
          compartilhar: boolean
          created_at: string
          inicio: string
          modo_facil: boolean
          modulos: string[]
          nome: string | null
          parametros: Json
          pilha: Json | null
          propriedade: Json
          som_desligado: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          atualizado_em?: number
          avisos_resolvidos?: Json
          cadastro_etapa?: number
          compartilhar?: boolean
          created_at?: string
          inicio?: string
          modo_facil?: boolean
          modulos?: string[]
          nome?: string | null
          parametros?: Json
          pilha?: Json | null
          propriedade?: Json
          som_desligado?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          atualizado_em?: number
          avisos_resolvidos?: Json
          cadastro_etapa?: number
          compartilhar?: boolean
          created_at?: string
          inicio?: string
          modo_facil?: boolean
          modulos?: string[]
          nome?: string | null
          parametros?: Json
          pilha?: Json | null
          propriedade?: Json
          som_desligado?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      plantios: {
        Row: {
          created_at: string
          cultura: string
          data: string
          fase: number
          id: string
          modulo: string
          user_id: string
        }
        Insert: {
          created_at?: string
          cultura: string
          data: string
          fase?: number
          id: string
          modulo: string
          user_id: string
        }
        Update: {
          created_at?: string
          cultura?: string
          data?: string
          fase?: number
          id?: string
          modulo?: string
          user_id?: string
        }
        Relationships: []
      }
      recomendacoes: {
        Row: {
          agricultor_id: string
          autor_id: string
          created_at: string
          data: string
          entendido: boolean
          id: string
          modulo: string
          texto: string
        }
        Insert: {
          agricultor_id: string
          autor_id: string
          created_at?: string
          data: string
          entendido?: boolean
          id: string
          modulo: string
          texto: string
        }
        Update: {
          agricultor_id?: string
          autor_id?: string
          created_at?: string
          data?: string
          entendido?: boolean
          id?: string
          modulo?: string
          texto?: string
        }
        Relationships: []
      }
      registros: {
        Row: {
          acao: string
          created_at: string
          cultura: string | null
          data: string
          id: string
          modulo: string
          nota: string | null
          opcao: string | null
          origem: string
          quantidade: number | null
          user_id: string
        }
        Insert: {
          acao: string
          created_at?: string
          cultura?: string | null
          data: string
          id: string
          modulo: string
          nota?: string | null
          opcao?: string | null
          origem?: string
          quantidade?: number | null
          user_id: string
        }
        Update: {
          acao?: string
          created_at?: string
          cultura?: string | null
          data?: string
          id?: string
          modulo?: string
          nota?: string | null
          opcao?: string | null
          origem?: string
          quantidade?: number | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      visitas: {
        Row: {
          agricultor_id: string
          autor_id: string
          created_at: string
          data: string
          id: string
          texto: string
        }
        Insert: {
          agricultor_id: string
          autor_id: string
          created_at?: string
          data: string
          id: string
          texto: string
        }
        Update: {
          agricultor_id?: string
          autor_id?: string
          created_at?: string
          data?: string
          id?: string
          texto?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      definir_parametros: {
        Args: { _agricultor: string; _parametros: Json }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      pode_ver: { Args: { _agricultor: string }; Returns: boolean }
      solicitar_acesso: { Args: { _email: string }; Returns: undefined }
    }
    Enums: {
      app_role: "tecnico"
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
  public: {
    Enums: {
      app_role: ["tecnico"],
    },
  },
} as const
