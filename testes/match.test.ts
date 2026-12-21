// Nomes inventados. Cada caso repete a forma de um erro real de 2026 (resumo gravado no cliente errado).
import test from 'node:test'
import assert from 'node:assert/strict'
import { notaEmpresa, escolherEmpresa, notaTitulo, escolherEvento, palavraDeBusca, empresaNaoInformada, normalizar } from '../src/tools/match'

const ev = (titulo: string, inicio: string) => ({ titulo, inicio })
const DOC = '2026-12-10T15:00:00Z'

const errados: [string, string, string][] = [
  ['Orvalho Sistemas', 'KRONTIS TECNOLOGIA E SISTEMAS DE INFORMACAO', 'só o ramo em comum'],
  ['Pinhal Consultoria', 'LUME CONSULTORIA E GESTAO DE PESSOAS', 'só o ramo em comum'],
  ['Zim Soluções Empresariais', 'TAU SOLUCOES EMPRESARIAIS LTDA', 'só o ramo em comum'],
  ['Top Tecnologia', 'VILA ROOF TOP E RESTAURANTE', 'palavra curta solta dentro de outro nome'],
  ['Vero RH', 'Verônica Maranhas', 'começo de outra palavra'],
  ['P&K Contabilidade', 'Contabilidade', 'cliente com nome só de ramo'],
  ['Pedido Exemplo', 'rh', 'cliente chamado rh'],
  ['Aurora', ' ', 'cliente sem nome'],
  ['Recrutei', 'People Exemplo', 'a própria Recrutei'],
  ['[DEMO] Altivo & Recrutei', 'Recrutei', 'a própria Recrutei como cliente'],
  ['HC Pneumaticos', 'Titã Pneumaticos do Brasil Ltda.', 'mesma palavra comum, nome diferente'],
  ['Danilo Exemplo', 'Danilo', 'só o primeiro nome'],
  ['Prisma Engenharia', 'Prisma Contabilidade', 'mesmo nome, ramo diferente'],
  ['Folha RH', 'Folha bar e música', 'uma palavra só, e o outro nome tem mais'],
  ['Consultoria Camila', 'CAMILA', 'prenome sozinho'],
  ['Portal Novo Exemplo', 'Portal.', 'só a palavra comum'],
  ['Daniela Exemplo', 'Camila Daniela Exemplo Nunes', 'pessoa com o nome no meio'],
  ['Empresa não identificada', 'Empresa Exemplo', 'empresa não informada'],
  ['Prime Restaurante', 'Prime Lavanderia', 'negócios diferentes do mesmo grupo'],
  ['Prisma Consultoria', 'Prisma Engenharia', 'palavra genérica x ramo'],
  ['Rede Sul', 'Rede Norte', 'lugares diferentes'],
  ['Senac São Paulo', 'Senac Norte', 'lugares diferentes'],
  ['Vida Psicologia', 'Vida Farmacia', 'negócios diferentes do mesmo grupo'],
  ['Horizonte Comércio', 'Horizonte Transportes', 'palavra genérica x ramo'],
  ['Grupo Vértice', 'Vértice Contabilidade', 'palavra genérica x ramo'],
  ['Cia do Livro', 'Livro S.A.', 'Cia no começo faz parte do nome'],
  ['Prime Contabilidade', 'Prime Corretora de Seguros', 'negócios diferentes do mesmo grupo'],
  ['Consultoria de RH', 'Consultoria de RH', 'descrição, não é nome'],
  ['Talentos RH', 'Novos Talentos Moda', 'nome só de palavras comuns pede cadastro idêntico'],
  ['Boa Vista Engenharia', 'Boa Vista Calçados Ltda', 'negócio fora da lista'], ['São José Supermercados', 'São José Autopeças', 'negócio fora da lista'],
  ['Santa Casa São Paulo', 'Santa Casa Santos', 'lugar fora da lista'], ['Novo Horizonte', 'Horizonte Ltda', 'Novo faz parte do nome'], ['Senac Pará', 'Senac Norte', 'Pará é lugar'],
  ['Cruzeiro do Sul', 'Cruzeiro Ltda', 'o lugar faz parte do nome'], ['Casa da Moda', 'Casa Ltda', 'o ramo faz parte do nome'], ['BATE PAPO MURILO Recrutei', 'Murilo RH', 'closer'],
  ['João Paulo Mendes', 'João Mendes', 'Paulo faz parte do nome'], ['Paulo Ferraz', 'Ferraz Ltda', 'Paulo faz parte do nome'],
  ['Colégio São Bento', 'Bento Ltda', 'São faz parte do nome'], ['Agenda Fácil', 'Fácil Ltda', 'palavra de reunião no nome'], ['Agenda Fácil', 'Site Fácil', 'palavra de reunião no nome'],
  ['Papo Reto', 'Reto Ltda', 'palavra de reunião no nome'], ['A Cia do Livro', 'Livro S.A.', 'Cia no meio'], ['Nova Cia Têxtil', 'Nova Têxtil', 'Cia no meio'],
  ['Vertz Assessoria Contábil', 'Vertz RH', 'dois ramos'], ['Vertz Consultoria em Engenharia', 'Vertz RH', 'dois ramos'], ['Modelo Escritório Contábil', 'Modelo Advogados', 'ramo diferente'],
  ['Vertz Telecom', 'Vertz Software', 'ramo diferente'], ['Vertz Transportes e Alimentos', 'Vertz Turismo', 'ramo diferente'], ['Brasil Pneus', 'Pneus Ltda', 'só palavras comuns'],
  ['Digital Segurança', 'Segurança Ltda', 'só palavras comuns'], ['Canal 5', 'Canal 9', 'número diferente'], ['Vertz C', 'Vertz B', 'letra diferente'], ['Casa Bela', 'Casa Muito Bela', 'palavra a mais no meio'],
]
for (const [procurada, achada, porque] of errados)
  test(`não casa: ${procurada} x ${achada} (${porque})`, () => assert.equal(notaEmpresa(achada, procurada), 0))

const certos: [string, string][] = [
  ['Orvalho Sistemas', 'ORVALHO SISTEMAS LTDA'], ['3e', '3E'], ['3e Engenharia', '3e'], ['Caixa Bossa', 'CaixaBossa'], ['A.B.C. Certificações', 'ABC Certificacoes'],
  ['T&K Engenharia', 'TK ENGENHARIA LTDA'], ['Pró-Exemplo MT', 'Pro Exemplo - MT'], ['ruaexemplo.com', 'RUAEXEMPLO S.A.'], ['Grupo Scandia', 'Scandia'], ['Enadex', 'Enadex Brasil'],
  ['[DEMO MURILO] FLORIO ESAG', 'FLORIO ESAG'], ['Sinergo RH', 'Sinergo Consultoria'], ['Leila Exemplo Souza', 'Leila Exemplo de Souza Lima'],
  ['Vero RH', 'Vero Recursos Humanos'], ['Orvalho Tech', 'Orvalho Tecnologia Ltda'], ['Ágata', 'Ágata & Cia. S/A'], ['Prisma Engenharia', 'Prisma Engenharia Brasil'],
  ['Sul América Seguros', 'SUL AMERICA SEGUROS S.A.'], ['Talentos RH', 'Talentos RH'], ['Gente e Gestão', 'Gente e Gestão Ltda'], ['T & K Engenharia', 'TK Engenharia'],
  ['Colégio São José', 'COLEGIO SAO JOSE LTDA'], ['São José Supermercados', 'São José Supermercados'], ['Clínica São Rafael', 'São Rafael'], ['Vertz & Cia', 'Vertz Ltda'], ['Cia Vertz', 'Cia. Vertz S/A'],
  ['Agenda Fácil', 'AGENDA FACIL LTDA'], ['Cruzeiro do Sul', 'CRUZEIRO DO SUL S.A.'], ['Titã Pneumaticos', 'Titã Pneumaticos do Brasil Ltda.'], ['Santa Casa', 'Santa Casa Santos'],
]
for (const [procurada, achada] of certos)
  test(`casa: ${procurada} x ${achada}`, () => assert.ok(notaEmpresa(achada, procurada) >= 80, String(notaEmpresa(achada, procurada))))

test('dois clientes diferentes empatados: nenhum', () => {
  const lista = [{ Name: 'Aurora Boreal Moda' }, { Name: 'Aurora Boreal Festas' }]
  assert.equal(escolherEmpresa(lista, 'Aurora Boreal'), null)
  assert.equal(escolherEmpresa([...lista, { Name: 'AURORA BOREAL LTDA' }], 'Aurora Boreal')?.score, 100)
})
test('mesmo cliente cadastrado duas vezes: fica o que tem negócio', () =>
  assert.equal(escolherEmpresa([{ Name: 'Aurora', LastDealId: undefined, Id: 1 }, { Name: 'AURORA', LastDealId: 9, Id: 2 }] as any, 'Aurora')?.LastDealId, 9))
test('lista cortada no limite: só o nome idêntico serve', () => {
  assert.equal(escolherEmpresa([{ Name: 'Aurora Boreal Moda' }], 'Aurora Boreal', true), null)
  assert.ok(escolherEmpresa([{ Name: 'Aurora Boreal' }], 'Aurora Boreal', true))
})
test('palavra de busca é o nome próprio, como está escrito', () => {
  assert.equal(palavraDeBusca('Orvalho Sistemas'), 'Orvalho')
  assert.equal(palavraDeBusca('3e'), '3e')
  assert.equal(palavraDeBusca('Fundição Ágata Ltda'), 'Fundição')
  assert.equal(palavraDeBusca('Consultoria de RH'), null)
  assert.equal(palavraDeBusca('Recrutei'), null)
})
test('palavra de busca: hífen, iniciais e nome só de palavras comuns', () => {
  assert.equal(palavraDeBusca('Pró-Saúde'), 'Pró-Saúde')
  assert.equal(palavraDeBusca('Pró-Exemplo MT'), 'Exemplo')
  assert.equal(palavraDeBusca('T & K Engenharia'), 'T & K')
  assert.equal(palavraDeBusca('T&K Engenharia'), 'T&K')
  assert.equal(palavraDeBusca('Talentos RH'), 'Talentos')
  assert.equal(palavraDeBusca('Contabilidade'), null)
})
test('mesmo nome em dois lugares e nenhum idêntico: nenhum', () =>
  assert.equal(escolherEmpresa([{ Name: 'Unimed Norte' }, { Name: 'Unimed Sul' }], 'Unimed'), null))
test('título: prenome, sobrenome ou palavra solta em comum não é o mesmo cliente', () => {
  assert.equal(notaTitulo('[DEMO] Recrutei + Marcos Silva', '[DEMO] Recrutei + Ana Silva'), 0)
  assert.equal(notaTitulo('[DEMO AMANDA] Recrutei + Juliana Souza', '[DEMO MURILO] Recrutei + Juliana'), 0)
  assert.equal(notaTitulo('[DEMO AMANDA] Recrutei + Casa Verde', '[DEMO MURILO] Recrutei + Casa'), 0)
  assert.equal(notaTitulo('[DEMO AMANDA] Recrutei + Casa Verde', '[DEMO MURILO] Recrutei + Casa Verde'), 95)
  assert.equal(notaTitulo('[DEMO MURILO] FLORIO ESAG', 'BATE PAPO MURILO Recrutei + Florio Esag'), 95)
  for (const [a, b] of [['[DEMO] Recrutei + Unimed Norte', '[DEMO] Recrutei + Unimed Sul'], ['DEMO - Marcos Silva', 'DEMO - Daniel Silva'], ['[DEMO] Marcos Silva + Recrutei', '[DEMO] Daniel Silva + Recrutei'],
    ['BATE PAPO MURILO Recrutei (Marcos Silva)', 'BATE PAPO MURILO Recrutei (Daniel Silva)'], ['[DEMO] Recrutei + Maria Souza', '[DEMO] Recrutei + Ana Maria Souza'],
    ['BATE PAPO MURILO Recrutei 14h', 'BATE PAPO AMANDA Recrutei 14h'],
    ['[DEMO] Orvalho Azul + Recrutei - Proposta', '[DEMO] Aurora Boreal + Recrutei - Proposta'], ['[DEMO] Igor + (Orvalho Azul)', '[DEMO] Igor + (Aurora Boreal)'],
    ['[Orvalho] Apresentação da plataforma', '[Aurora] Apresentação da plataforma'], ['[DEMO] Recrutei + Igor', '[DEMO MURILO] Recrutei + Igor'],
    ['[DEMO] Recrutei + Turma 2020', '[DEMO] Recrutei + Turma 2021'], ['Reunião de Alinhamento', 'Alinhamento Recrutei']]) assert.equal(notaTitulo(a, b), 0, a + ' x ' + b)
  assert.equal(notaTitulo('[DEMO] Orvalho Azul + Recrutei', '[DEMO MURILO] Recrutei + Orvalho Azul'), 95)
  assert.ok(notaTitulo('[DEMO] Recrutei + Orvalho 2026-12-10', '[DEMO] Recrutei + Orvalho') >= 85)
})
test('evento: mesma rede em outro lugar não toma a vez do certo', () =>
  assert.equal(escolherEvento([ev('[DEMO MURILO] Recrutei + Unimed Sul', DOC), ev('[DEMO MURILO] Recrutei + Unimed Norte', '2026-12-09T15:00:00Z')], '[DEMO] Recrutei + Unimed Norte', DOC)?.titulo,
    '[DEMO MURILO] Recrutei + Unimed Norte'))
test('empresa não informada', () => {
  for (const n of ['', 'Desconhecida', 'Não informado', 'Cliente não identificado', '[não identificado]', 'não desejo identificar']) assert.ok(empresaNaoInformada(n), n)
  assert.ok(!empresaNaoInformada('Aurora'))
})

test('título: bate papo com clientes diferentes não casa', () => {
  assert.equal(notaTitulo('BATE PAPO MURILO Recrutei + Orvalho', 'BATE PAPO MURILO Recrutei + 3e'), 0)
  assert.equal(notaTitulo('BATE PAPO MURILO Recrutei + 3e', 'BATE PAPO MURILO Recrutei + 3e'), 100)
  assert.equal(notaTitulo('BATE PAPO MURILO Recrutei', 'BATE PAPO MURILO Recrutei + 3e'), 0)
  assert.equal(notaTitulo('[DEMO] Recrutei + Orvalho', ''), 0)
  assert.equal(notaTitulo('DEMO RECRUTEI + 3e', '[DEMO] Recrutei + 3e Engenharia'), 85)
})
test('evento: o mais perto entre os do mesmo cliente', () =>
  assert.equal(escolherEvento([ev('[DEMO] Recrutei + 3e', '2026-12-04T14:00:00Z'), ev('[DEMO] Recrutei + 3e', '2026-12-10T14:00:00Z')], '[DEMO] Recrutei + 3e', DOC)?.inicio, '2026-12-10T14:00:00Z'))
test('evento: sem o nome do cliente, só um igual e no mesmo dia', () => {
  const t = 'BATE PAPO MURILO Recrutei'
  assert.ok(escolherEvento([ev(t, '2026-12-10T14:00:00Z')], t, DOC))
  assert.equal(escolherEvento([ev(t, '2026-12-10T14:00:00Z'), ev(t, '2026-12-10T12:00:00Z')], t, DOC), null)
  assert.equal(escolherEvento([ev(t, '2026-12-07T14:00:00Z')], t, DOC), null)
})
test('evento: dois clientes diferentes empatados, nenhum', () =>
  assert.equal(escolherEvento([ev('Demo Aurora Moda', DOC), ev('Demo Aurora Festas', DOC)], 'Demo Aurora', DOC), null))
test('normalizar', () => assert.equal(normalizar('  Ágata & Cia. S/A '), 'agata cia s a'))
