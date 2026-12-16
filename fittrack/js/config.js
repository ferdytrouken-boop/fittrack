// ─────────────────────────────────────────────────────────────
//  CONFIGURACIÓN DE SUPABASE
//  1. Crea un proyecto gratis en https://supabase.com
//  2. Ve a Project Settings → API Keys y copia:
//       - Project URL                    → SUPABASE_URL
//       - Publishable key (sb_publishable_...) → SUPABASE_ANON_KEY
//  Esta clave es pública por diseño: la seguridad la dan las
//  políticas RLS del fichero supabase/schema.sql.
//
//  Si dejas estos valores vacíos, la app funciona en "modo local"
//  (los datos se guardan sólo en el móvil).
// ─────────────────────────────────────────────────────────────
export const SUPABASE_URL = 'https://ooqyvhpoawprbjgvnrnd.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_xx5_qFRSJeBK5s_EfhILiQ_CVUUA6rA';
