import { empresaNaoInformada, escolherEmpresa, palavraDeBusca } from './match'

const BASE_URL = 'https://api2.ploomes.com'

function headers() {
  return {
    'User-Key': process.env.PLOOMES_USER_KEY!,
    'Content-Type': 'application/json'
  }
}

const MAX_BUSCA = 100

export interface PloomesContact {
  Id: number
  Name: string
  Email?: string
  LastDealId?: number
  score?: number
}

export interface PloomesDeal {
  Id: number
  Title: string
  ContactId: number
  ContactName: string
  PersonId?: number
  PersonName?: string
  PipelineId?: number
  PipelineName?: string
}

export async function searchCompany(empresa: string): Promise<PloomesContact | null> {
  const palavra = empresaNaoInformada(empresa) ? null : palavraDeBusca(empresa)
  if (!palavra) {
    console.warn(`[Ploomes] Nome genérico ignorado: "${empresa}"`)
    return null
  }

  const chave = palavra.length > 10 ? palavra.substring(0, 8) : palavra
  const url = `${BASE_URL}/Contacts?$filter=contains(Name,'${encodeURIComponent(chave.replace(/'/g, "''"))}')&$select=Id,Name,Email,LastDealId&$top=${MAX_BUSCA}`

  const res = await fetch(url, { headers: headers() })
  if (!res.ok) {
    console.error(`[Ploomes] searchCompany error ${res.status} for "${empresa}"`)
    return null
  }

  const data = await res.json() as { value: PloomesContact[] }
  const results = data.value || []

  if (results.length === 0) return null

  const best = escolherEmpresa(results, empresa, results.length >= MAX_BUSCA)
  if (!best) {
    console.warn(`[Ploomes] Nenhum cliente certo para "${empresa}" entre ${results.length} achado(s) por "${chave}"`)
    return null
  }

  console.log(`[Ploomes] Match: "${empresa}" → "${best.Name}" (score: ${best.score})`)
  return best
}

export async function searchByEmail(email: string): Promise<PloomesContact | null> {
  if (!email || !email.includes('@')) return null

  const url = `${BASE_URL}/Contacts?$filter=Email eq '${encodeURIComponent(email.replace(/'/g, "''"))}'&$select=Id,Name,Email,LastDealId&$top=5`

  const res = await fetch(url, { headers: headers() })
  if (!res.ok) {
    console.error(`[Ploomes] searchByEmail error ${res.status} for "${email}"`)
    return null
  }

  const data = await res.json() as { value: PloomesContact[] }
  const contact = data.value?.[0] || null

  if (contact) {
    console.log(`[Ploomes] Match por email: "${email}" → "${contact.Name}"`)
    return { ...contact, score: 100 }
  }
  return null
}

export async function getDeal(contactId: number): Promise<PloomesDeal | null> {
  const targetPipeline = (process.env.PLOOMES_PIPELINE_NAME || 'COMERCIAL - VENDAS').toLowerCase()

  const url = `${BASE_URL}/Deals?$filter=ContactId eq ${contactId}&$select=Id,Title,ContactId,ContactName,PersonId,PersonName,PipelineId,PipelineName&$top=50&$orderby=CreateDate desc`

  const res = await fetch(url, { headers: headers() })
  if (!res.ok) return null

  const data = await res.json() as { value: PloomesDeal[] }
  const deals = data.value || []

  if (deals.length === 0) return null

  // Prefere o deal mais recente no funil correto
  const inPipeline = deals.find(d =>
    d.PipelineName && d.PipelineName.toLowerCase().includes(targetPipeline)
  )

  if (inPipeline) {
    console.log(`[Ploomes] Deal no funil "${inPipeline.PipelineName}": "${inPipeline.Title}"`)
    return inPipeline
  }

  // Fallback: deal mais recente (qualquer funil) — avisa
  console.warn(`[Ploomes] ⚠️  Nenhum deal no funil "${targetPipeline}" para contact ${contactId} — usando mais recente (funil: "${deals[0].PipelineName}")`)
  return deals[0]
}

export async function createInteraction(
  contactId: number,
  dealId: number | null,
  resumo: string,
  empresa: string,
  pessoa: string,
  nomeReuniao: string,
  dataReuniao?: string
): Promise<number | null> {
  const content = `🤖 RESUMO DE DEMO\n\n${resumo}\n\n---\nReunião: ${nomeReuniao}\nEmpresa: ${empresa}\nPessoa: ${pessoa}`

  const body = {
    ContactId: contactId,
    DealId: dealId || null,
    Date: dataReuniao || new Date().toISOString(),
    TypeId: 5,
    Content: content
  }

  const res = await fetch(`${BASE_URL}/InteractionRecords`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(body)
  })

  if (!res.ok) {
    const err = await res.text()
    console.error(`[Ploomes] createInteraction error ${res.status}:`, err)
    return null
  }

  const data = await res.json() as { value: { Id: number }[] }
  return data.value?.[0]?.Id || null
}

export async function createFollowUpInteraction(
  contactId: number,
  dealId: number | null,
  content: string,
  nomeReuniao: string,
  dataReuniao?: string
): Promise<number | null> {
  const body = {
    ContactId: contactId,
    DealId: dealId || null,
    Date: dataReuniao || new Date().toISOString(),
    TypeId: 5,
    Content: content
  }

  const res = await fetch(`${BASE_URL}/InteractionRecords`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(body)
  })

  if (!res.ok) {
    const err = await res.text()
    console.error(`[Ploomes] createFollowUpInteraction error ${res.status}:`, err)
    return null
  }

  const data = await res.json() as { value: { Id: number }[] }
  return data.value?.[0]?.Id || null
}
