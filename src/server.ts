import express from 'express'
import path from 'path'
import { supabase } from './tools/supabase'
import { autorizado } from './tools/autorizacao'
import { syncFollowUps } from './workflows/sync-followups'
import { syncSingleDoc } from './workflows/sync-demos'
import { painelStore } from './memory/painel-store'
import { rotasPainel, Dependencias } from './api/painel'
import { SENHA_MINIMA } from './tools/sessao'

const PORT = parseInt(process.env.DASHBOARD_PORT || '3000')

const CSP = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com', "img-src 'self'", "connect-src 'self'",
  "form-action 'self'", "base-uri 'none'", "frame-ancestors 'none'"
].join('; ')

export function criarApp(deps: Dependencias) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1) // o proxy do Coolify informa o endereço de quem chama

  app.use((_req, res, next) => {
    res.set({
      'Content-Security-Policy': CSP,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Strict-Transport-Security': 'max-age=31536000'
    })
    next()
  })
  app.use('/api/painel', rotasPainel(deps))
  app.use(express.static(path.join(__dirname, '../public')))

  // Endpoint temporário — apaga interações duplicadas no Ploomes
  app.get('/api/cleanup-dupes', async (req, res) => {
    if (!autorizado(req.query.token)) {
      return res.status(401).json({ error: 'Unauthorized' })
    }

    try {
      const BASE_URL = 'https://api2.ploomes.com'
      const ploomesHeaders = {
        'User-Key': process.env.PLOOMES_USER_KEY!,
        'Content-Type': 'application/json'
      }

      // Pagina todos os logs de success
      const allRows: { doc_id: string; interaction_id: number }[] = []
      let from = 0
      const PAGE = 1000
      while (true) {
        const { data, error } = await supabase
          .from('sync_logs')
          .select('doc_id, interaction_id, created_at')
          .eq('status', 'success')
          .not('interaction_id', 'is', null)
          .order('created_at', { ascending: true })
          .range(from, from + PAGE - 1)
        if (error || !data || data.length === 0) break
        allRows.push(...data)
        if (data.length < PAGE) break
        from += PAGE
      }

      // Identifica duplicatas (mantém o mais antigo por doc_id)
      const byDoc: Record<string, number[]> = {}
      for (const row of allRows) {
        if (!byDoc[row.doc_id]) byDoc[row.doc_id] = []
        byDoc[row.doc_id].push(row.interaction_id)
      }
      const toDelete: number[] = []
      for (const ids of Object.values(byDoc)) {
        if (ids.length > 1) toDelete.push(...ids.slice(1))
      }

      res.json({ toDelete: toDelete.length, starting: true })

      // Deleta em background
      let deleted = 0, failed = 0
      for (const id of toDelete) {
        const r = await fetch(`${BASE_URL}/Interactions(${id})`, {
          method: 'DELETE', headers: ploomesHeaders
        })
        if (r.ok || r.status === 404) deleted++
        else failed++
        await new Promise(x => setTimeout(x, 150))
      }
      console.log(`[cleanup-dupes] Concluido: ${deleted} deletadas, ${failed} falhas`)
    } catch (err: any) {
      console.error('[cleanup-dupes] Erro:', err.message)
    }
  })

  // Deleta uma interação específica do Ploomes pelo ID
  app.get('/api/delete-interaction', async (req, res) => {
    if (!autorizado(req.query.token)) return res.status(401).json({ error: 'Unauthorized' })
    const id = req.query.id
    if (typeof id !== 'string' || !/^\d+$/.test(id)) return res.status(400).json({ error: 'id deve ser um numero' })
    const r = await fetch(`https://api2.ploomes.com/InteractionRecords(${id})`, {
      method: 'DELETE',
      headers: { 'User-Key': process.env.PLOOMES_USER_KEY! }
    })
    res.json({ id, status: r.status, ok: r.ok || r.status === 404 })
  })

  // Roda o sync de follow-ups manualmente
  app.get('/api/run-followups', async (req, res) => {
    if (!autorizado(req.query.token)) return res.status(401).json({ error: 'Unauthorized' })
    res.json({ started: true })
    syncFollowUps({ hoursBack: 48 }).catch(console.error)
  })

  return app
}

export function startServer() {
  if ((process.env.PAINEL_SENHA || '').length < SENHA_MINIMA) {
    console.warn(`⚠️  PAINEL_SENHA ausente ou com menos de ${SENHA_MINIMA} caracteres: ninguém entra no painel`)
  }
  criarApp({ store: painelStore, processar: syncSingleDoc }).listen(PORT, () => {
    console.log(`🌐 Dashboard: http://localhost:${PORT}`)
  })
}
