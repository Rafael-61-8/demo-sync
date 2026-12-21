// Comparação de nomes de empresa e de títulos de reunião, sem rede.
// Regra: na dúvida, nota 0. Melhor "não encontrado" do que o cliente errado.
// Nenhuma palavra do nome é ignorada, fora a forma jurídica, as de ligação e as de reunião: toda diferença entre
// os dois nomes tem de ser um ramo ou um lugar que só um deles informa.

const JURIDICO = ['ltda', 'inc', 'sa', 'me', 'epp', 'eireli', 'ss', 'sas', 'mei']
const LIGACAO = ['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'com', 'a', 'o', 'as', 'os', 'no', 'na', 'the', 'and']
const LUGAR = new Set(['para', 'brasil', 'brazil', 'america', 'latina', 'sul', 'norte', 'saopaulo', 'sp', 'rj', 'mg', 'pr', 'rs', 'sc'])
const REUNIAO = new Set(['demo', 'recrutei', 'reuniao', 'batepapo', 'repescagem', 'continuacao', 'apresentacao', 'leadster', 'whatsapp', 'followup', 'reagendada', 'remarcada'])
// Aparecem em título de reunião, mas também em nome de empresa ("Agenda Fácil"): contam na comparação e não identificam ninguém sozinhas.
const AMBIGUAS = new Set(['time', 'agenda', 'call', 'chat', 'site', 'whats', 'pedido', 'online', 'atracao', 'follow', 'up', 'google', 'meet', 'sao', 'santo', 'santa', 'novo', 'nova',
  'alinhamento', 'proposta', 'parte', 'segunda', 'retorno', 'plataforma'])
const CLOSERS = new Set(['murilo', 'amanda', 'daniel', 'ana', 'marcos', 'mary', 'paulo', 'matheus'])

const PRENOMES = new Set(('murilo mary igor cesar bianca adriana aline alessandra alexandre amanda ana anderson andre andrea andreia antonio beatriz brenda bruna bruno caio camila carla carlos '
  + 'carolina caroline claudia claudio cristiane cristina daniel daniela daniele danielle danilo debora diego edson eduardo elaine eliane elizabete emerson fabiana '
  + 'fabio felipe fernanda fernando flavia flavio francisca francisco gabriel gabriela giovana guilherme gustavo helena heloisa henrique isabela isabella jaqueline '
  + 'jessica joao jorge jose joyce juliana julio junior karina larissa leandro leonardo leticia lilian lucas luciana luis luiz marcela marcelo marcia marcio marco '
  + 'marcos maria mariana marina mateus matheus michele michelle milena monica natalia nathalia nayara patricia paula paulo pedro priscila rafael rafaela raquel '
  + 'regina renata renato ricardo roberta roberto rodrigo rosana sabrina samuel sandra sergio silvia simone suzana tatiana tatiane thais thiago tiago valeria '
  + 'vanessa vera vinicius vitor viviane wagner wilson').split(' '))

// Palavras de ramo que dizem a mesma coisa.
const SINONIMOS: Record<string, string[]> = {
  rh: ['rh', 'recursos', 'humanos', 'humano', 'recrutamento', 'selecao', 'pessoas', 'people', 'gente', 'talentos', 'talento', 'carreira', 'carreiras', 'vagas',
    'empregos', 'emprego', 'estagios', 'estagio', 'curriculos', 'dho', 'dp', 'treinamento', 'treinamentos'],
  consultoria: ['consultoria', 'consultora', 'assessoria', 'gestao'],
  tecnologia: ['tecnologia', 'tecnologias', 'technology', 'tech', 'ti', 'sistemas', 'sistema', 'informatica', 'software', 'informacao'],
  juridico: ['advocacia', 'advogados'],
  transporte: ['transportes', 'transporte', 'logistica']
}
// As outras: cada uma é um negócio diferente.
const RAMOS = ('servicos servico solucoes solucao grupo group empresa empresas empresarial empresariais nome negocios resultados comercial comercio industria industrias '
  + 'estrategico estrategica inteligencia desenvolvimento organizacional organizacoes internacional marketing estudio portal materiais produtos equipamentos digital telecom '
  + 'engenharia construtora construcao construcoes incorporadora obras reformas imoveis imobiliaria imobiliario arquitetura contabilidade contabil contabeis controladoria '
  + 'financeira financeiro investimentos seguros seguro corretora escritorio turismo viacao rodoviario saude hospital clinica psicologia medicina odontologia laboratorio '
  + 'fisioterapia farmacia escola colegio faculdade universidade educacao instituto fundacao associacao loja lojas franquia franquias restaurante lavanderia alimentos '
  + 'supermercado supermercados fabrica agencia papelaria moda pneus energia seguranca beleza moveis hotel academia eventos metalurgica textil padaria veiculos rede').split(' ')

const RAMO_DE = new Map<string, string>([
  ...RAMOS.map(p => [p, p.replace(/s$/, '')] as [string, string]),
  ...Object.entries(SINONIMOS).flatMap(([ramo, ps]) => ps.map(p => [p, ramo] as [string, string]))
])
const NAO_INFORMADA = /\bnao (foi )?(identificad|informad|especificad|mencionad|citad|desej|sei\b)|\bdesconhecid|\bsem (nome|empresa)\b|^empresa de ciberseguranca$/

export function normalizar(s: string): string {
  return (s || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/https?:\/\/|www\./g, '')
    .replace(/([a-z0-9-]{2,})\.(com|net|org|ind|adv|eng|tech|io|app)(\.br)?\b/g, '$1')
    .replace(/\b([a-z0-9])(?:\s?&\s?|\.)(?=[a-z0-9]\b)/g, '$1')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const palavras = (s: string): string[] => normalizar(s)
  .replace(/\bs a\b/g, 'sa').replace(/\bsao paulo\b/g, 'saopaulo').replace(/\bbate papo\b/g, 'batepapo').replace(/\bfollow up\b/g, 'followup')
  .replace(/(?<=\S) cia(?=( (ltda|sa|me|epp|eireli))*$)/, '') // "Ágata & Cia" é a forma jurídica; "Cia do Livro" é o nome
  .replace(/\b(do|da|dos|das) ([a-z]+)/g, (tudo, lig, p) => ehComplemento(p) && !/^bra[sz]il$/.test(p) ? `${lig}~${p}` : tudo) // "Cruzeiro do Sul" não é "Cruzeiro"
  .split(' ').filter(Boolean)

const semMarcador = (s: string): string => (s || '').replace(/^\s*(\[[^\]]*\]|\([^)]*\))/, ' ')

export function empresaNaoInformada(nome: string): boolean {
  const n = normalizar(nome)
  return !n || NAO_INFORMADA.test(n)
}

// O nome inteiro, só sem forma jurídica, palavra de ligação e termo de reunião.
const uteis = (s: string): string[] => [...new Set(palavras(s))].filter(p => !JURIDICO.includes(p) && !LIGACAO.includes(p) && !REUNIAO.has(p))
const essencia = (nome: string): string[] => uteis(semMarcador(nome))

const ehComplemento = (p: string): boolean => RAMO_DE.has(p) || LUGAR.has(p)
const nomeProprio = (ps: string[]): string[] => ps.filter(p => !ehComplemento(p))
const complemento = (ps: string[]): Set<string> => new Set(ps.filter(ehComplemento).map(p => RAMO_DE.get(p) || p))

// Um prenome, uma letra ou uma palavra comum não identificam a empresa.
function identifica(proprio: string[]): boolean {
  const fortes = proprio.filter(p => !AMBIGUAS.has(p) && !p.includes('~') && p.length > 1 && !/^\d+$/.test(p))
  return fortes.length > 0 && !(proprio.length === 1 && PRENOMES.has(proprio[0]))
}

// Um dos lados diz tudo o que o outro diz. "X RH" e "X Consultoria" são o mesmo negócio entre os clientes da Recrutei, se não há mais nada no nome.
function complementosCombinam(a: Set<string>, b: Set<string>): boolean {
  const cabe = (x: Set<string>, y: Set<string>) => [...x].every(p => y.has(p))
  if (cabe(a, b) || cabe(b, a)) return true
  return a.size === 1 && b.size === 1 && [...a, ...b].sort().join(' ') === 'consultoria rh'
}

// "Sul América Seguros" e "Talentos RH" são nomes; "Consultoria de RH" e "Empresa de Tecnologia" só descrevem.
function nomeSoComum(nome: string): boolean {
  return essencia(nome).length > 1 && !/^empresa\b|\b(de|da|do|em|para|com)\b/.test(normalizar(semMarcador(nome)))
}

function comparar(procurada: string[], achada: string[]): number {
  const p = nomeProprio(procurada), a = nomeProprio(achada)
  if (!identifica(p) || !identifica(a)) return 0
  if (procurada.join('') === achada.join('')) return 100
  if (!complementosCombinam(complemento(procurada), complemento(achada))) return 0
  if (p.join('') === a.join('')) return 95
  if (p.length === a.length && p.every(w => a.includes(w))) return 95
  return p.length > 1 && p.every((w, i) => a[i] === w) && [...complemento(procurada)].every(c => complemento(achada).has(c)) ? 80 : 0
}

// 100: mesmo nome. 95: mesmo nome próprio, e só um lado informa ramo ou lugar. 80: a achada tem tudo do nome procurado e mais alguma palavra. 0: não dá para afirmar.
export function notaEmpresa(achada: string, procurada: string): number {
  if (empresaNaoInformada(procurada)) return 0
  const p = essencia(procurada), a = essencia(achada)
  const temNome = nomeProprio(p).some(w => !AMBIGUAS.has(w)) ? p.length > 1 : nomeSoComum(procurada)
  if (temNome && p.join('') === a.join('')) return 100
  return comparar(p, a)
}

// Os que têm o nome próprio procurado, casando ou não: "Aurora Moda" e "Aurora Festas" disputam "Aurora".
const disputam = (procurada: string[], nomes: string[][]): number =>
  new Set(nomes.filter(a => nomeProprio(procurada).every(p => a.includes(p))).map(a => [...a].sort().join(' '))).size

// O melhor da lista, ou null se nenhum serve ou se mais de um cliente pode ser o procurado.
export function escolherEmpresa<T extends { Name: string; LastDealId?: number }>(
  lista: T[], procurada: string, listaCheia = false
): (T & { score: number }) | null {
  const notas = lista.map(c => ({ ...c, score: notaEmpresa(c.Name, procurada) })).filter(c => c.score > 0)
    .sort((x, y) => y.score - x.score || Number(!!y.LastDealId) - Number(!!x.LastDealId))
  const melhor = notas[0]
  if (!melhor) return null
  if (melhor.score === 100) return melhor
  if (listaCheia) return null
  return disputam(essencia(procurada), lista.map(c => essencia(c.Name))) > 1 ? null : melhor
}

const semBorda = (w: string) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
const maisLonga = (ps: string[]) => [...ps].sort((a, b) => b.length - a.length)[0]

// A palavra que vai na busca do Ploomes, como está escrita no nome: a mais longa do nome próprio.
export function palavraDeBusca(nome: string): string | null {
  const ps = essencia(nome)
  const alvo = maisLonga(nomeProprio(ps).filter(p => !AMBIGUAS.has(p) && !p.includes('~'))) || (nomeSoComum(nome) ? maisLonga(ps) : null)
  if (!alvo) return null
  const pedacos = nome.split(/[\s/|,;()[\]]+/)
  const inteiro = pedacos.find(w => normalizar(w) === alvo)
  if (inteiro) return semBorda(inteiro)
  const iniciais = nome.match(/(?<![\p{L}\p{N}])[\p{L}\p{N}](\s*&\s*[\p{L}\p{N}](?![\p{L}\p{N}]))+/u)
  if (iniciais && normalizar(iniciais[0]) === alvo) return iniciais[0]
  const composto = pedacos.find(w => palavras(w).includes(alvo))
  if (!composto) return alvo
  if (alvo.length <= 3) return semBorda(composto)
  return composto.split(/[^\p{L}\p{N}]+/u).find(w => normalizar(w) === alvo) || alvo
}

const QUANDO = /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b|\b\d{1,2}(h(\d{2})?|:\d{2})\b/gi

const semCliente = (ps: string[]): boolean => ps.every(p => CLOSERS.has(p) || AMBIGUAS.has(p) || /^\d$/.test(p))

// As palavras do cliente no título. O marcador ("[DEMO MURILO]") e o que vem antes do "+" só saem se não disserem nada além do closer.
function clienteDoTitulo(titulo: string): string[] {
  const t = titulo.replace(QUANDO, ' ')
  const marcador = t.match(/^\s*(\[[^\]]*\]|\([^)]*\))/)?.[0] || ''
  const mais = Math.max(t.indexOf('+'), marcador.length)
  const partes = [marcador, t.slice(marcador.length, mais)].map(uteis).filter(ps => !semCliente(ps))
  return [...new Set([...partes.flat(), ...uteis(t.slice(mais))])]
}

// Título do documento x título do evento. Sem o nome do cliente nos dois, só vale o título idêntico (ver escolherEvento).
export function notaTitulo(doc: string, evento: string): number {
  const nd = normalizar(doc), ne = normalizar(evento)
  if (!nd || !ne) return 0
  if (nd === ne) return 100
  const d = clienteDoTitulo(doc), e = clienteDoTitulo(evento)
  if (semCliente(d) || semCliente(e)) return 0
  if (d.length > 1 && d.join('') === e.join('')) return 95
  const nota = Math.max(comparar(d, e), comparar(e, d))
  return nota === 100 ? 95 : nota ? 85 : 0
}

const HORA = 60 * 60 * 1000

// O evento da reunião do documento, ou null. Título sem o nome do cliente ("BATE PAPO MURILO Recrutei") se repete:
// só vale se houver um único evento igual a menos de 24 h do documento.
export function escolherEvento<T extends { titulo: string; inicio: string }>(eventos: T[], docTitulo: string, docData: string): T | null {
  const quando = new Date(docData).getTime()
  const distancia = (e: T) => Math.abs(new Date(e.inicio).getTime() - quando)
  const notas = eventos.map(e => ({ e, nota: notaTitulo(docTitulo, e.titulo) })).filter(x => x.nota > 0)
  if (!notas.length) return null

  const melhorNota = Math.max(...notas.map(x => x.nota))
  const melhores = notas.filter(x => x.nota === melhorNota).map(x => x.e).sort((a, b) => distancia(a) - distancia(b))
  if (semCliente(clienteDoTitulo(docTitulo))) {
    const perto = melhores.filter(e => distancia(e) < 24 * HORA)
    return perto.length === 1 ? perto[0] : null
  }
  if (melhorNota >= 95) return melhores[0]
  return disputam(clienteDoTitulo(docTitulo), eventos.map(e => clienteDoTitulo(e.titulo))) > 1 ? null : melhores[0]
}
