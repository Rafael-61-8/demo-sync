import { supabase } from '../tools/supabase'

const PAGINA = 1000
const CACHE_MS = 5 * 60 * 1000

interface UltimoDoc { doc_id: string; status: string; doc_title: string; empresa: string; created_at: string }

let cache: { ate: number; docs: Promise<UltimoDoc[]> } | null = null

async function lerUltimos(): Promise<UltimoDoc[]> {
  const porDoc = new Map<string, UltimoDoc>()
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await supabase
      .from('sync_logs')
      .select('doc_id, status, doc_title, empresa, created_at')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(de, de + PAGINA - 1)
    if (error) throw new Error(error.message)
    for (const l of data) if (!porDoc.has(l.doc_id)) porDoc.set(l.doc_id, l)
    if (data.length < PAGINA) return [...porDoc.values()]
  }
}

export function esquecerUltimos(): void { cache = null }

function ultimoPorDoc(): Promise<UltimoDoc[]> {
  if (cache && cache.ate > Date.now()) return cache.docs
  const docs = lerUltimos()
  const este = { ate: Date.now() + CACHE_MS, docs }
  cache = este
  docs.catch(() => { if (cache === este) cache = null })
  return docs
}

export const painelStore = {
  async resumo() {
    const [docs, rodadas] = await Promise.all([
      ultimoPorDoc(),
      supabase.from('sync_runs').select('id', { count: 'exact', head: true }).neq('status', 'running')
    ])
    if (rodadas.error) throw new Error(rodadas.error.message)
    const conta = (s: string) => docs.filter(d => d.status === s).length
    return { rodadas: rodadas.count ?? 0, docs: docs.length, sucesso: conta('success'), naoEncontrados: conta('not_found') }
  },

  async rodadas() {
    const { data, error } = await supabase.from('sync_runs').select('*').order('started_at', { ascending: false }).limit(50)
    if (error) throw new Error(error.message)
    return data
  },

  async rodada(id: string) {
    const [rodada, logs, docs] = await Promise.all([
      supabase.from('sync_runs').select('*').eq('id', id).maybeSingle(),
      supabase.from('sync_output').select('created_at, level, message').eq('run_id', id).order('created_at', { ascending: true }),
      supabase.from('sync_logs')
        .select('doc_id, doc_title, empresa, pessoa, status, interaction_id, match_score, contact_id, search_strategy, doc_date, created_at')
        .eq('run_id', id).order('created_at', { ascending: true })
    ])
    const erro = rodada.error || logs.error || docs.error
    if (erro) throw new Error(erro.message)
    return rodada.data && { rodada: rodada.data, logs: logs.data, docs: docs.data }
  },

  async naoEncontrados() {
    return (await ultimoPorDoc()).filter(d => d.status === 'not_found')
  },

  async registrarPedido(docId: string): Promise<string> {
    const { data, error } = await supabase.from('manual_triggers').insert({ doc_id: docId }).select('id').single()
    if (error) throw new Error(error.message)
    return data.id
  }
}

export type PainelStore = typeof painelStore
