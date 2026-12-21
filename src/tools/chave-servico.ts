function papel(chave: string): string | undefined {
  try {
    return JSON.parse(Buffer.from(chave.split('.')[1], 'base64url').toString()).role
  } catch {
    return undefined
  }
}

// Com a chave pública o servidor subiria e só falharia na hora de gravar; por isso ele nem sobe.
export function chaveDeServico(chave: string | undefined): string {
  if (!chave) throw new Error('Falta SUPABASE_SERVICE_KEY (chave de serviço do Supabase)')
  if (!chave.startsWith('sb_secret_') && papel(chave) !== 'service_role') {
    throw new Error('SUPABASE_SERVICE_KEY não é a chave de serviço')
  }
  return chave
}
