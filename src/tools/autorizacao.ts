import { timingSafeEqual } from 'node:crypto'

// Sem CLEANUP_TOKEN no servidor, as rotas de manutenção recusam todo pedido, inclusive o que vem sem token.
export function autorizado(token: unknown, esperado = process.env.CLEANUP_TOKEN): boolean {
  if (!esperado || typeof token !== 'string') return false
  const a = Buffer.from(token), b = Buffer.from(esperado)
  return a.length === b.length && timingSafeEqual(a, b)
}
