// getProcessedDocIds: pagina em ordem fixa e para a rodada no erro. Supabase falso, sem rede.
import test from 'node:test'
import assert from 'node:assert/strict'
process.env.SUPABASE_URL ||= 'http://127.0.0.1:9'
process.env.SUPABASE_SERVICE_KEY = 'sb_secret_teste'
const { supabase } = require('../src/tools/supabase')
const { getProcessedDocIds } = require('../src/memory/supabase-store')

function falso(total: number, erroNaPagina = -1) {
  const ordens: string[] = []
  ;(supabase as any).from = () => {
    const q: any = { select: () => q, in: () => q, order: (c: string) => { ordens.push(c); return q },
      range: async (de: number, ate: number) => de / 1000 === erroNaPagina ? { data: null, error: { message: 'timeout' } }
        : { data: Array.from({ length: Math.max(0, Math.min(ate + 1, total) - de) }, (_, i) => ({ doc_id: 'd' + (de + i) })), error: null } }
    return q
  }
  return ordens
}
test('lê todas as páginas, em ordem fixa', async () => {
  const ordens = falso(2345)
  assert.equal((await getProcessedDocIds()).size, 2345)
  assert.deepEqual(ordens.slice(0, 2), ['created_at', 'id'])
})
test('erro em qualquer página para a rodada, sem devolver lista pela metade', async () => {
  for (const pagina of [0, 2]) { falso(2345, pagina); await assert.rejects(getProcessedDocIds(), /rodada parada/) }
})
