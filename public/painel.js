const $ = id => document.getElementById(id)
const SITUACAO = {
  success: ['Enviado', 'ok'], not_found: ['Não encontrado', 'atencao'], error: ['Erro', 'falha'],
  running: ['Rodando', 'andando'], done: ['Concluída', 'ok'], interrupted: ['Interrompida', 'atencao']
}
const FILTROS = [['all', 'Todos'], ['success', 'Enviados'], ['not_found', 'Não encontrados'], ['error', 'Com erro']]

let rodadas = []
let atual = null
let docs = []
let filtro = 'all'
let relogio = null

// Tudo que vem do banco entra como texto, nunca como HTML.
function el(tag, props = {}, ...filhos) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
    else if (k === 'class') e.className = v
    else e.setAttribute(k, v)
  }
  e.append(...filhos.filter(f => f != null))
  return e
}
const selo = s => el('span', { class: 'selo ' + (SITUACAO[s]?.[1] || '') }, SITUACAO[s]?.[0] || s || '—')
const vazio = texto => el('p', { class: 'vazio' }, texto)
const numero = n => Number(n || 0).toLocaleString('pt-BR')
const dia = d => d ? new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '—'
const quando = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

async function api(caminho, corpo) {
  let r
  try {
    r = await fetch('/api/painel/' + caminho, corpo === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Painel': '1' }, body: JSON.stringify(corpo)
    })
  } catch {
    throw new Error('Sem conexão com o servidor. Tente de novo.')
  }
  const dados = await r.json().catch(() => ({}))
  if (r.status === 401 && caminho !== 'entrar') mostrarLogin(dados.erro)
  if (!r.ok) throw new Error(dados.erro || 'O servidor não respondeu. Tente de novo.')
  return dados
}

function avisar(texto, falha) {
  const a = $('aviso')
  a.textContent = texto
  a.className = 'aviso' + (falha ? ' falha' : '')
  a.hidden = false
  const alvo = document.querySelector('dialog[open]') || document.body // janela aberta cobre o resto da página
  alvo.append(a)
  clearTimeout(avisar.t)
  avisar.t = setTimeout(() => { a.hidden = true }, 4500)
}
const tentar = p => p.catch(e => { if (!$('tela-painel').hidden) avisar(e.message, true) })

// ── Entrar e sair ──
function mostrarLogin(motivo = '') {
  clearTimeout(relogio)
  document.querySelectorAll('dialog[open]').forEach(d => d.close())
  rodadas = []; docs = []; atual = null
  desenharRodadas.visto = desenharDocs.visto = null
  for (const id of ['rodadas', 'docs', 'painel-logs', 'cabecalho', 'lista-nf']) $(id).replaceChildren()
  $('tela-painel').hidden = true
  $('tela-login').hidden = false
  $('login-erro').textContent = motivo
  $('senha').value = ''
  $('senha').focus()
}

async function mostrarPainel() {
  $('tela-login').hidden = true
  $('tela-painel').hidden = false
  escolherAba('docs')
  await Promise.all([tentar(carregarNumeros()), tentar(carregarRodadas())])
}

$('form-login').addEventListener('submit', async e => {
  e.preventDefault()
  $('botao-entrar').disabled = true
  $('login-erro').textContent = ''
  try {
    await api('entrar', { senha: $('senha').value })
    $('senha').value = ''
    mostrarPainel()
  } catch (erro) {
    $('login-erro').textContent = erro.message
    $('senha').select()
  } finally {
    $('botao-entrar').disabled = false
  }
})
$('sair').addEventListener('click', () => tentar(api('sair', {}).then(() => mostrarLogin())))
$('trocar-tema').addEventListener('click', () => {
  const escuro = document.documentElement.classList.toggle('dark')
  try { localStorage.setItem('tema', escuro ? 'escuro' : 'claro') } catch {}
})

// ── Números e execuções ──
async function carregarNumeros() {
  const n = await api('resumo')
  $('n-rodadas').textContent = numero(n.rodadas)
  $('n-docs').textContent = numero(n.docs)
  $('n-taxa').textContent = n.docs ? Math.round(n.sucesso / n.docs * 100) + '%' : '—'
  $('n-nf').textContent = numero(n.naoEncontrados)
}

async function carregarRodadas() {
  rodadas = await api('rodadas')
  if (!rodadas.length) return $('rodadas').replaceChildren(vazio('Nenhuma execução ainda'))
  await abrirRodada(rodadas[0].id)
}

function desenharRodadas() {
  const agora = JSON.stringify(rodadas)
  if (agora === desenharRodadas.visto) {
    for (const b of $('rodadas').children) b.setAttribute('aria-current', String(b.dataset.id === atual))
    return
  }
  desenharRodadas.visto = agora
  $('rodadas').replaceChildren(...rodadas.map(r => el('button', {
    class: 'rodada', 'data-id': r.id, 'aria-current': String(r.id === atual), onclick: () => tentar(abrirRodada(r.id))
  },
    el('span', {}, quando(r.started_at), r.status === 'done' ? null : selo(r.status)),
    el('small', {}, r.total ? `${r.total} doc(s), ${r.success_count || 0} enviado(s)` : r.status === 'running' ? 'em andamento' : 'nenhum documento novo')
  )))
}

async function abrirRodada(id) {
  clearTimeout(relogio)
  const trocou = id !== atual
  atual = id
  desenharRodadas()
  if (trocou) {
    filtro = 'all'
    desenharDocs.visto = null
    $('cabecalho').replaceChildren()
    $('docs').replaceChildren(vazio('Carregando…'))
    $('painel-logs').replaceChildren(vazio('Carregando…'))
  }
  let d
  try {
    d = await api('rodadas/' + id)
  } catch (e) {
    if (id === atual && trocou) {
      $('docs').replaceChildren(vazio(e.message))
      $('painel-logs').replaceChildren(vazio(e.message))
    }
    if (id === atual && !$('tela-painel').hidden && rodadas.find(r => r.id === id)?.status === 'running') {
      relogio = setTimeout(() => tentar(abrirRodada(id)), 5000)
    }
    throw e
  }
  if (id !== atual) return

  const i = rodadas.findIndex(r => r.id === id)
  const terminou = rodadas[i]?.status === 'running' && d.rodada.status !== 'running'
  if (i >= 0) rodadas[i] = d.rodada
  desenharRodadas()
  desenharCabecalho(d.rodada)
  docs = d.docs
  desenharDocs()
  desenharLogs(d.logs)
  if (d.rodada.status === 'running') relogio = setTimeout(() => tentar(abrirRodada(id)), 3000)
  if (terminou) tentar(carregarNumeros())
}

function desenharCabecalho(r) {
  const seg = r.finished_at ? Math.round((new Date(r.finished_at) - new Date(r.started_at)) / 1000) : null
  $('cabecalho').replaceChildren(
    el('strong', {}, new Date(r.started_at).toLocaleString('pt-BR')), selo(r.status),
    el('span', {}, `${r.success_count || 0} enviado(s)`),
    el('span', {}, `${r.not_found_count || 0} não encontrado(s)`),
    el('span', {}, `${r.error_count || 0} com erro`),
    ...(seg === null ? [] : [el('span', {}, `durou ${seg} s`)]))
}

function desenharLogs(logs) {
  const p = $('painel-logs')
  const noFim = p.scrollHeight - p.scrollTop - p.clientHeight < 40
  $('aba-logs').textContent = logs.length ? `Registro (${logs.length})` : 'Registro'
  p.replaceChildren(...(logs.length ? logs.map(l => el('div', { class: l.level || 'info' },
    el('time', {}, new Date(l.created_at).toLocaleTimeString('pt-BR')), l.message || '')) : [vazio('Sem registro. O texto das execuções fica guardado por 48 horas.')]))
  if (noFim) p.scrollTop = p.scrollHeight
}

// ── Documentos ──
function comoAchou(s) {
  if (!s) return '—'
  if (s === 'json') return 'Nome no documento'
  if (s === 'title') return 'Nome no título'
  if (s.startsWith('email:')) return 'E-mail: ' + s.slice(6)
  if (s.startsWith('calendar-company:')) return 'Agenda: ' + s.slice(17)
  return s
}

function desenharDocs() {
  $('aba-docs').textContent = docs.length ? `Documentos (${docs.length})` : 'Documentos'
  $('filtros').hidden = !docs.length
  for (const b of $('filtros').children) b.setAttribute('aria-pressed', String(b.dataset.v === filtro))
  const lista = filtro === 'all' ? docs : docs.filter(d => d.status === filtro)
  const agora = filtro + JSON.stringify(docs)
  if (agora === desenharDocs.visto) return
  desenharDocs.visto = agora
  const rolagem = $('docs').querySelector('.moldura')?.scrollLeft || 0
  if (!lista.length) return $('docs').replaceChildren(vazio(docs.length ? 'Nenhum documento com este filtro' : 'Nenhum documento nesta execução'))

  const linhas = lista.map(d => el('tr', {},
    el('td', { class: 'fixo' }, dia(d.doc_date || d.created_at)),
    el('td', { class: 'titulo' }, d.doc_title || '—'),
    el('td', {}, d.empresa || '—'),
    el('td', {}, d.pessoa || '—'),
    el('td', {}, selo(d.status)),
    el('td', {}, comoAchou(d.search_strategy)),
    el('td', { class: 'fixo' }, d.match_score ?? '—'),
    el('td', { class: 'fixo' }, d.interaction_id && d.contact_id
      ? el('a', { href: 'https://app.ploomes.com/negocios?id=' + encodeURIComponent(d.contact_id), target: '_blank', rel: 'noopener noreferrer' }, String(d.interaction_id))
      : String(d.interaction_id ?? '—')),
    el('td', {}, botaoReprocessar(d.doc_id))))
  $('docs').replaceChildren(el('div', { class: 'moldura' }, el('table', {},
    el('thead', {}, el('tr', {}, ...['Data', 'Documento', 'Empresa', 'Pessoa', 'Situação', 'Como achou', 'Nota', 'Interação', ''].map(t => el('th', {}, t)))),
    el('tbody', {}, ...linhas))))
  $('docs').firstChild.scrollLeft = rolagem
}

function icone(nome) {
  const NS = 'http://www.w3.org/2000/svg'
  const s = document.createElementNS(NS, 'svg')
  const u = document.createElementNS(NS, 'use')
  u.setAttribute('href', '#' + nome)
  s.append(u)
  return s
}

function botaoReprocessar(docId, texto) {
  const b = el('button', { class: texto ? 'botao' : 'botao icone', title: 'Reprocessar', 'aria-label': 'Reprocessar' }, icone('i-repetir'), texto || null)
  b.addEventListener('click', async () => {
    b.disabled = true
    try {
      await enviar(docId)
      if (texto) b.replaceChildren('Enviado')
    } catch (e) {
      b.disabled = false
      avisar(e.message, true)
    }
  })
  return b
}

async function enviar(docId) {
  await api('reprocessar', { docId })
  avisar('Documento enviado. A execução aparece na lista em instantes.')
  setTimeout(() => { if (!$('tela-painel').hidden) tentar(carregarRodadas()) }, 1500)
}

// ── Janelas ──
$('abrir-nf').addEventListener('click', async () => {
  $('lista-nf').replaceChildren(vazio('Carregando…'))
  $('modal-nf').showModal()
  try {
    const lista = await api('nao-encontrados')
    $('lista-nf').replaceChildren(...(lista.length ? lista.map(d => el('div', { class: 'item' },
      el('div', {}, d.doc_title || '—', el('small', {}, [dia(d.created_at), d.empresa].filter(Boolean).join(' · '))),
      botaoReprocessar(d.doc_id, 'Reprocessar'))) : [vazio('Nenhum documento pendente')]))
  } catch (e) {
    $('lista-nf').replaceChildren(vazio(e.message))
  }
})

$('abrir-envio').addEventListener('click', () => {
  $('doc').value = ''
  $('envio-erro').textContent = ''
  $('modal-envio').showModal()
})
$('form-envio').addEventListener('submit', async e => {
  e.preventDefault()
  const texto = $('doc').value.trim()
  const id = texto.match(/\/document\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]+)/)?.[1] || (/^[A-Za-z0-9_-]{20,}$/.test(texto) ? texto : null)
  if (!id) { $('envio-erro').textContent = 'Cole o link completo do documento do Google.'; return }
  $('botao-enviar').disabled = true
  try {
    await enviar(id)
    $('modal-envio').close()
  } catch (erro) {
    $('envio-erro').textContent = erro.message
  } finally {
    $('botao-enviar').disabled = false
  }
})
document.querySelectorAll('[data-fechar]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()))
document.querySelectorAll('dialog').forEach(d => {
  const fora = e => {
    const r = d.getBoundingClientRect()
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
  }
  let comecouFora = false
  d.addEventListener('pointerdown', e => { comecouFora = fora(e) })
  d.addEventListener('click', e => { if (comecouFora && e.target === d && fora(e)) d.close() })
  d.addEventListener('close', () => document.body.append($('aviso')))
})

$('filtros').replaceChildren(...FILTROS.map(([v, nome]) =>
  el('button', { 'data-v': v, onclick: () => { filtro = v; desenharDocs() } }, nome)))

// ── Abas ──
function escolherAba(aba) {
  for (const a of ['docs', 'logs']) {
    $('aba-' + a).setAttribute('aria-selected', String(a === aba))
    $('painel-' + a).hidden = a !== aba
  }
}
for (const a of ['docs', 'logs']) $('aba-' + a).addEventListener('click', () => escolherAba(a))

api('sessao').then(s => s.logado ? mostrarPainel() : mostrarLogin(), e => mostrarLogin(e.message))
