import express, { NextFunction, Request, Response, Router } from 'express'
import type { PainelStore } from '../memory/painel-store'
import { Limite, origem } from '../tools/limite'
import { senhaConfere, Sessoes } from '../tools/sessao'

const MIN = 60 * 1000
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const DOC_ID = /^[A-Za-z0-9_-]{20,100}$/

export interface Dependencias {
  store: PainelStore
  processar: (docId: string, pedidoId: string) => Promise<void>
}

// O site passa pela Cloudflare. Quem fura a Cloudflare consegue inventar este endereço, e aí vale o teto geral.
const enderecoDe = (req: Request) => origem(req.get('CF-Connecting-IP') || req.ip || '')

export function rotasPainel({ store, processar }: Dependencias): Router {
  const producao = process.env.NODE_ENV === 'production'
  const cookie = producao ? '__Host-painel' : 'painel'
  const opcoes = { httpOnly: true, secure: producao, sameSite: 'strict' as const, path: '/' }

  const sessoes = new Sessoes()
  const errosPorEndereco = new Limite(5, 15 * MIN)
  const errosGerais = new Limite(1000, 15 * MIN)
  const pedidosPorEndereco = new Limite(300, MIN)
  const reprocessos = new Limite(30, 10 * MIN)
  const emAndamento = new Set<string>()

  const tokenDe = (req: Request) =>
    req.headers.cookie?.split(';').map(c => c.trim()).find(c => c.startsWith(cookie + '='))?.slice(cookie.length + 1)

  const r = Router()

  r.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    const de = enderecoDe(req)
    if (pedidosPorEndereco.cheio(de)) return res.status(429).json({ erro: 'Muitos pedidos. Espere um minuto.' })
    pedidosPorEndereco.contar(de)
    // Página de outro endereço não consegue mandar este cabeçalho, então não age usando a sessão de quem está logado.
    if (req.method !== 'GET' && req.get('X-Painel') !== '1') return res.status(403).json({ erro: 'Pedido recusado.' })
    next()
  })
  r.use(express.json({ limit: '4kb' }))

  r.get('/sessao', (req, res) => { res.json({ logado: sessoes.vale(tokenDe(req)) }) })

  r.post('/entrar', (req, res) => {
    const de = enderecoDe(req)
    if (errosPorEndereco.cheio(de) || errosGerais.cheio('todos')) {
      console.warn('[painel] entrada recusada por excesso de senhas erradas')
      return res.status(429).json({ erro: 'Muitas tentativas. Tente de novo em 15 minutos.' })
    }
    if (!senhaConfere(req.body?.senha)) {
      errosPorEndereco.contar(de)
      errosGerais.contar('todos')
      return res.status(401).json({ erro: 'Senha incorreta.' })
    }
    res.cookie(cookie, sessoes.abrir(), opcoes)
    res.json({ logado: true })
  })

  r.post('/sair', (req, res) => {
    sessoes.fechar(tokenDe(req))
    res.clearCookie(cookie, opcoes)
    res.json({ logado: false })
  })

  // Daqui para baixo, só com sessão.
  r.use((req, res, next) => {
    if (!sessoes.vale(tokenDe(req))) return res.status(401).json({ erro: 'Entre de novo para continuar.' })
    next()
  })

  r.get('/resumo', async (_req, res) => { res.json(await store.resumo()) })
  r.get('/rodadas', async (_req, res) => { res.json(await store.rodadas()) })
  r.get('/nao-encontrados', async (_req, res) => { res.json(await store.naoEncontrados()) })

  r.get('/rodadas/:id', async (req, res) => {
    const rodada = UUID.test(req.params.id) ? await store.rodada(req.params.id) : null
    if (!rodada) return res.status(404).json({ erro: 'Execução não encontrada.' })
    res.json(rodada)
  })

  r.post('/reprocessar', async (req, res) => {
    const docId = req.body?.docId
    if (typeof docId !== 'string' || !DOC_ID.test(docId)) return res.status(400).json({ erro: 'Documento inválido.' })
    if (emAndamento.has(docId)) return res.status(409).json({ erro: 'Este documento já está sendo processado.' })
    if (reprocessos.cheio('todos')) return res.status(429).json({ erro: 'Muitos documentos de uma vez. Espere 10 minutos.' })
    reprocessos.contar('todos')
    emAndamento.add(docId)
    try {
      const pedidoId = await store.registrarPedido(docId)
      processar(docId, pedidoId)
        .catch(e => console.error('[painel] reprocessar:', e?.message))
        .finally(() => emAndamento.delete(docId))
      res.status(202).json({ recebido: true })
    } catch (e) {
      emAndamento.delete(docId)
      throw e
    }
  })

  r.use((_req, res) => { res.status(404).json({ erro: 'Não existe.' }) })

  r.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if (err?.status >= 400 && err.status < 500) return res.status(err.status).json({ erro: 'Pedido inválido.' })
    console.error('[painel] erro:', err?.message)
    res.status(500).json({ erro: 'Não consegui falar com o banco agora. Tente de novo.' })
  })

  return r
}
