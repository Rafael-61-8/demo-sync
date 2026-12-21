import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

const DURACAO_MS = 12 * 60 * 60 * 1000
export const SENHA_MINIMA = 16

const resumo = (s: string) => createHash('sha256').update(s).digest()

export function senhaConfere(dada: unknown, certa = process.env.PAINEL_SENHA): boolean {
  if (!certa || certa.length < SENHA_MINIMA || typeof dada !== 'string') return false
  return timingSafeEqual(resumo(dada), resumo(certa))
}

// Ficam só na memória: reiniciar o serviço (ou trocar a senha no Coolify) derruba todas.
export class Sessoes {
  private ativas = new Map<string, number>()
  constructor(private agora = () => Date.now()) {}

  abrir(): string {
    const t = this.agora()
    for (const [k, ate] of this.ativas) if (ate <= t) this.ativas.delete(k)
    const token = randomBytes(32).toString('base64url')
    this.ativas.set(resumo(token).toString('hex'), t + DURACAO_MS)
    return token
  }

  vale(token: string | undefined): boolean {
    if (!token) return false
    const ate = this.ativas.get(resumo(token).toString('hex'))
    return ate !== undefined && ate > this.agora()
  }

  fechar(token: string | undefined): void {
    if (token) this.ativas.delete(resumo(token).toString('hex'))
  }
}
