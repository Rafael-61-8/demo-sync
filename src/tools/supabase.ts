import { createClient } from '@supabase/supabase-js'
import { chaveDeServico } from './chave-servico'

export const supabase = createClient(process.env.SUPABASE_URL!, chaveDeServico(process.env.SUPABASE_SERVICE_KEY), {
  auth: { persistSession: false, autoRefreshToken: false }
})
