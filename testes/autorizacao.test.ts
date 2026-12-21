import test from 'node:test'
import assert from 'node:assert/strict'
import { autorizado } from '../src/tools/autorizacao'

test('sem token no servidor, nada passa', () => {
  delete process.env.CLEANUP_TOKEN
  for (const t of [undefined, '', 'undefined', 'qualquer', ['a']]) assert.equal(autorizado(t), false, String(t))
  for (const t of [undefined, '', 'x']) assert.equal(autorizado(t, ''), false, String(t))
})
test('com token no servidor, só o igual passa', () => {
  assert.equal(autorizado('certo-exemplo', 'certo-exemplo'), true)
  for (const t of [undefined, '', 'certo', 'certo-exempla', ['certo-exemplo'], { a: 1 }]) assert.equal(autorizado(t, 'certo-exemplo'), false, String(t))
})
