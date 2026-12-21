// Uma conexão IPv6 comum recebe um bloco /64 inteiro: contar endereço por endereço não limitaria nada.
export function origem(ip: string): string {
  if (!ip.includes(':') || ip.includes('.')) return ip.slice(0, 64)
  const [ini, fim] = ip.split('::')
  const a = ini ? ini.split(':') : []
  const b = fim ? fim.split(':') : []
  const grupos = fim === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b]
  return grupos.slice(0, 4).map(g => (parseInt(g, 16) || 0).toString(16)).join(':')
}

export class Limite {
  private usos = new Map<string, { n: number; ate: number }>()
  constructor(private max: number, private janelaMs: number, private agora = () => Date.now()) {}

  cheio(chave: string): boolean {
    const u = this.usos.get(chave)
    return !!u && u.ate > this.agora() && u.n >= this.max
  }

  contar(chave: string): void {
    const t = this.agora()
    const u = this.usos.get(chave)
    if (u && u.ate > t) { u.n++; return }
    if (this.usos.size >= 5000) {
      for (const [k, v] of this.usos) if (v.ate <= t) this.usos.delete(k)
      if (this.usos.size >= 5000) this.usos.clear() // endereços inventados não podem encher a memória
    }
    this.usos.set(chave, { n: 1, ate: t + this.janelaMs })
  }
}
