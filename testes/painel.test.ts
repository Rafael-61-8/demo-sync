import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import type { Server } from 'node:http'

process.env.SUPABASE_URL ||= 'http://127.0.0.1:9'
process.env.SUPABASE_SERVICE_KEY = 'sb_secret_teste'
process.env.PAINEL_SENHA = 'senha-so-de-teste'
const { criarApp } = require('../src/server')
const { chaveDeServico } = require('../src/tools/chave-servico')
const { senhaConfere, Sessoes } = require('../src/tools/sessao')
const { Limite, origem } = require('../src/tools/limite')

const UUID = '11111111-1111-4111-8111-111111111111'
const DOC = 'doc_de_teste_com_mais_de_20'
let base = '', servidor: Server, pedidos: string[] = [], soltar = () => {}, quebrar = false
const store = {
  resumo: async () => { if (quebrar) throw new Error('segredo interno'); return { docs: 1 } },
  rodadas: async () => [{ id: UUID }],
  rodada: async (id: string) => id === UUID ? { rodada: { id }, logs: [], docs: [] } : null,
  naoEncontrados: async () => [],
  registrarPedido: async (d: string) => { pedidos.push(d); return 'p1' }
}
const subir = async () => {
  servidor?.close()
  const app = criarApp({ store, processar: () => new Promise<void>(r => { soltar = r }) })
  servidor = await new Promise<Server>(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)) })
  base = `http://127.0.0.1:${(servidor.address() as any).port}`
}
before(subir)
after(() => servidor.close())

const get = (p: string, h = {}) => fetch(base + p, { headers: h })
const post = (p: string, corpo: any, h = {}) =>
  fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Painel': '1', ...h }, body: JSON.stringify(corpo) })
const entrar = async (h = {}) => {
  const r = await post('/api/painel/entrar', { senha: 'senha-so-de-teste' }, h)
  return { r, Cookie: (r.headers.get('set-cookie') || '').split(';')[0] }
}

test('sem sessão nenhuma rota de dados responde, e nada é processado', async () => {
  for (const p of ['resumo', 'rodadas', 'rodadas/' + UUID, 'nao-encontrados', 'qualquer', 'RESUMO', 'resumo/'])
    for (const h of [{}, { Cookie: 'painel=' }, { Cookie: 'painel=undefined' }, { Cookie: 'painel=inventado' }])
      assert.equal((await get('/api/painel/' + p, h)).status, 401, p)
  assert.equal((await post('/api/painel/reprocessar', { docId: DOC })).status, 401)
  assert.deepEqual(pedidos, [])
})

test('a página e o endereço antigo não entregam chave nem dado', async () => {
  assert.equal((await get('/api/config')).status, 404)
  for (const p of ['/', '/painel.js', '/tema.js']) {
    const r = await get(p), t = await r.text()
    assert.equal(r.status, 200, p)
    assert.doesNotMatch(t, /supabase|sb_publishable|eyJ/i, p)
    assert.match(r.headers.get('content-security-policy') || '', /script-src 'self';/)
  }
  for (const p of ['/.env', '/../.env', '/%2e%2e/.env', '/src/server.ts', '/token.json']) assert.equal((await get(p)).status, 404, p)
})

test('senha certa abre sessão protegida; sair encerra', async () => {
  const { r, Cookie } = await entrar()
  assert.equal(r.status, 200)
  assert.match(r.headers.get('set-cookie')!, /HttpOnly/); assert.match(r.headers.get('set-cookie')!, /SameSite=Strict/)
  assert.equal((await get('/api/painel/rodadas', { Cookie })).status, 200)
  assert.equal((await get('/api/painel/rodadas/nao-e-uuid', { Cookie })).status, 404)
  assert.equal((await post('/api/painel/sair', {}, { Cookie })).status, 200)
  assert.equal((await get('/api/painel/rodadas', { Cookie })).status, 401)
})

test('em produção o cookie só anda por conexão segura', async () => {
  process.env.NODE_ENV = 'production'
  try { await subir(); assert.match((await entrar()).r.headers.get('set-cookie')!, /^__Host-painel=.*Path=\/.*HttpOnly; Secure/) }
  finally { delete process.env.NODE_ENV; await subir() }
})

test('outro site não consegue agir com a sessão de quem está logado', async () => {
  const { Cookie } = await entrar()
  const r = await fetch(base + '/api/painel/reprocessar', { method: 'POST', headers: { Cookie, 'Content-Type': 'text/plain' }, body: JSON.stringify({ docId: DOC }) })
  assert.equal(r.status, 403)
  assert.deepEqual(pedidos, [])
})

test('reprocessa uma vez por documento e recusa documento inválido', async () => {
  const { Cookie } = await entrar()
  for (const docId of [undefined, 1, '', 'curto', '__cleanup_dupes__', '../../etc/passwd/aaaaaaaaaaaa', ['a'], { a: 1 }])
    assert.equal((await post('/api/painel/reprocessar', { docId }, { Cookie })).status, 400, String(docId))
  assert.equal((await post('/api/painel/reprocessar', { docId: DOC }, { Cookie })).status, 202)
  assert.equal((await post('/api/painel/reprocessar', { docId: DOC }, { Cookie })).status, 409)
  soltar(); await new Promise(r => setTimeout(r, 10))
  assert.equal((await post('/api/painel/reprocessar', { docId: DOC }, { Cookie })).status, 202)
  assert.deepEqual(pedidos, [DOC, DOC])
})

test('falha do banco não vaza detalhe; corpo inválido é 400', async () => {
  const { Cookie } = await entrar()
  quebrar = true
  const r = await get('/api/painel/resumo', { Cookie }); quebrar = false
  assert.equal(r.status, 500); assert.doesNotMatch(await r.text(), /segredo/)
  const ruim = await fetch(base + '/api/painel/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Painel': '1' }, body: '{' })
  assert.equal(ruim.status, 400)
})

test('cinco senhas erradas travam o endereço, mesmo com a certa; os outros entram', async () => {
  const de = { 'CF-Connecting-IP': '203.0.113.9' }
  for (let i = 0; i < 5; i++) assert.equal((await post('/api/painel/entrar', { senha: 'errada' + i }, de)).status, 401)
  assert.equal((await entrar(de)).r.status, 429)
  assert.equal((await entrar({ 'CF-Connecting-IP': '203.0.113.10' })).r.status, 200)
})

test('trocar de endereço a cada tentativa bate no teto geral', async () => {
  await subir()
  let ultimo = 0
  for (let i = 0; i < 1001; i++) ultimo = (await post('/api/painel/entrar', { senha: 'x' }, { 'CF-Connecting-IP': `198.51.${i >> 8}.${i & 255}` })).status
  assert.equal(ultimo, 429)
})

test('sem senha cadastrada, ou com senha curta, ninguém entra', () => {
  for (const certa of [undefined, '', 'curta', '123456789012345']) for (const dada of [undefined, '', certa, 'x']) assert.equal(senhaConfere(dada, certa ?? ''), false)
  for (const dada of [['senha-so-de-teste'], { a: 1 }, 'senha-so-de-test', 'Senha-so-de-teste']) assert.equal(senhaConfere(dada, 'senha-so-de-teste'), false)
  assert.equal(senhaConfere('senha-so-de-teste', 'senha-so-de-teste'), true)
})

test('sessão vence em 12 horas e o limite zera na janela seguinte', () => {
  let t = 0
  const s = new Sessoes(() => t), k = s.abrir()
  assert.equal(s.vale(k), true); t = 12 * 3600e3; assert.equal(s.vale(k), false)
  t = 0
  const l = new Limite(1, 1000, () => t); l.contar('a')
  assert.equal(l.cheio('a'), true); t = 1000; assert.equal(l.cheio('a'), false)
})

test('o servidor só sobe com a chave de serviço', () => {
  const jwt = (role: string) => 'x.' + Buffer.from(JSON.stringify({ role })).toString('base64url') + '.y'
  for (const k of [undefined, '', 'sb_publishable_x', 'qualquer', jwt('anon')]) assert.throws(() => chaveDeServico(k), undefined, String(k))
  for (const k of ['sb_secret_x', jwt('service_role')]) assert.equal(chaveDeServico(k), k)
})

test('endereços do mesmo bloco IPv6 contam juntos; blocos vizinhos não', async () => {
  assert.equal(origem('2001:db8:1:2:aaaa::1'), origem('2001:0db8:1:2::99'))
  assert.notEqual(origem('2001:db8:1:2::1'), origem('2001:db8:1:3::1'))
  assert.equal(origem('::1'), '0:0:0:0')
  for (const ip of ['203.0.113.9', '::ffff:203.0.113.9']) assert.equal(origem(ip), ip)
  await subir()
  for (let i = 1; i <= 5; i++) await post('/api/painel/entrar', { senha: 'x' }, { 'CF-Connecting-IP': '2001:db8:1:2::' + i })
  assert.equal((await entrar({ 'CF-Connecting-IP': '2001:db8:1:2::77' })).r.status, 429)
  assert.equal((await entrar({ 'CF-Connecting-IP': '2001:db8:1:3::1' })).r.status, 200)
})

test('apagar interação aceita só número', async () => {
  process.env.CLEANUP_TOKEN = 'token-de-teste'
  try {
    for (const id of ['1)%2F..%2FContacts(5', 'abc', '', '1&id=2'])
      assert.equal((await get('/api/delete-interaction?token=token-de-teste&id=' + id)).status, 400, id)
  } finally { delete process.env.CLEANUP_TOKEN }
})

test('documento gravado por uma rodada aparece nos números na hora', async () => {
  const { supabase } = require('../src/tools/supabase')
  const { painelStore } = require('../src/memory/painel-store')
  const { logDoc } = require('../src/memory/supabase-store')
  const linhas: any[] = [{ doc_id: 'a', status: 'success' }]
  const original = supabase.from
  supabase.from = () => {
    const q: any = {
      insert: async (l: any) => { linhas.unshift(l); return { error: null } },
      range: async () => ({ data: linhas, error: null }),
      neq: async () => ({ count: 1, error: null })
    }
    for (const m of ['select', 'order']) q[m] = () => q
    return q
  }
  try {
    assert.equal((await painelStore.resumo()).naoEncontrados, 0)
    await logDoc('r', { doc_id: 'b', doc_title: 'b', empresa: 'b', status: 'not_found' })
    assert.equal((await painelStore.resumo()).naoEncontrados, 1)
  } finally { supabase.from = original }
})
