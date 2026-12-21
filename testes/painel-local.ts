// Painel com dados inventados, sem banco, Drive ou Ploomes: npm run painel:teste (senha abaixo).
process.env.SUPABASE_URL = 'http://127.0.0.1:9'
process.env.SUPABASE_SERVICE_KEY = 'sb_secret_teste'
process.env.PAINEL_SENHA = 'senha-so-de-teste'
const { criarApp } = require('../src/server')

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const ha = (min: number) => new Date(Date.now() - min * 60000).toISOString()
const doc = (n: number, status: string, extra = {}) => ({
  doc_id: 'documento_inventado_numero_' + n, doc_title: `Empresa Exemplo ${n} + Recrutei - 2026/12/18 - Resumo`, empresa: `Empresa Exemplo ${n}`,
  pessoa: 'Pessoa Teste', status, created_at: ha(n * 60), doc_date: ha(n * 60), search_strategy: 'title', match_score: 100,
  interaction_id: status === 'success' ? 9000 + n : null, contact_id: status === 'success' ? 700 + n : null, ...extra
})
const rodadas: any[] = Array.from({ length: 30 }, (_, n) => ({
  id: id(n), started_at: ha(n * 5 + 5), finished_at: ha(n * 5 + 4.8), status: n === 4 ? 'interrupted' : n === 9 ? 'error' : 'done',
  total: n % 3 ? 0 : 4, success_count: n % 3 ? 0 : 2, not_found_count: n % 3 ? 0 : 1, error_count: n % 3 ? 0 : 1
}))
const docs = [
  doc(1, 'success'), doc(2, 'success', { search_strategy: 'calendar-company:<img src=x onerror=window.__xss=1>', match_score: 80 }),
  doc(3, 'not_found', { doc_title: '"><script>window.__xss=1</script> Título malicioso', match_score: null, search_strategy: null }),
  doc(4, 'error', { empresa: '', pessoa: null, search_strategy: 'email:pessoa@exemplo.com', match_score: null })
]
let nova = 100
const store = {
  resumo: async () => ({ rodadas: 104850, docs: 1127, sucesso: 850, naoEncontrados: 238 }),
  rodadas: async () => rodadas.slice(0, 50),
  rodada: async (i: string) => {
    const r = rodadas.find(x => x.id === i)
    return r && {
      rodada: r, docs: r.total ? docs : [],
      logs: ['info', 'info', 'warn', 'success', 'error'].map((level, k) => ({ level, message: `  linha ${k} <b>texto</b>`, created_at: r.started_at }))
    }
  },
  naoEncontrados: async () => [docs[2], ...Array.from({ length: 12 }, (_, n) => doc(n + 5, 'not_found'))],
  registrarPedido: async () => 'pedido'
}
const processar = async () => {
  const r: any = { id: id(nova++), started_at: ha(0), finished_at: null, status: 'running', total: 0 }
  rodadas.unshift(r)
  await new Promise(ok => setTimeout(ok, 6000))
  Object.assign(r, { finished_at: ha(0), status: 'done', total: 4, success_count: 2, not_found_count: 1, error_count: 1 })
}
criarApp({ store, processar }).listen(3012, '127.0.0.1', () => console.log('http://localhost:3012'))
