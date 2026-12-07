// src/features/reports/summary/questions.ts
// @eligi:rptf-questions - as perguntas da tela de Relatorios (regras puras de texto).
// Cada pergunta: numero grande, uma linha, variacao, resumo, comparacao e detalhe.
import type { Metric, SummaryData } from './types'

export type QuestionId =
  | 'entrou' | 'sobrou' | 'equipe' | 'vende' | 'faltas' | 'sumidos' | 'online' | 'clube' | 'estoque'

export type Tone = 'ok' | 'bad' | 'neutral'

export interface Delta { text: string; tone: Tone }
export interface Row { label: string; value: string; note?: string }
export interface CmpRow { label: string; values: string[]; delta: (Delta | null)[] }
export interface Question {
  id: QuestionId
  q: string
  big: string
  /** centavos em corpo menor (so dinheiro) */
  cents?: string
  sub: string
  /** numero grande em vermelho (ex.: sobrou negativo) */
  bad?: boolean
  delta: Delta | null
  /** uma frase do que aconteceu, para o Resumo */
  say: string
  rows: Row[]
  cmp: CmpRow[]
  empty: boolean
}

// ─── Formatos ────────────────────────────────────────────────────────────────

const nf0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
const nf2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const brl0 = (n: number) => `R$ ${nf0.format(Math.round(n))}`
export const brl2 = (n: number) => `R$ ${nf2.format(n)}`
export const int = (n: number) => nf0.format(n)

/** "R$ 18.420" + ",50" separados (centavos menores na tela). */
export function brlSplit(n: number): { main: string; cents: string } {
  const s = nf2.format(n)
  const i = s.lastIndexOf(',')
  return { main: `R$ ${s.slice(0, i)}`, cents: s.slice(i) }
}

/** Variacao em %: ↑ verde quando subir e bom; null quando nao ha base. */
export function pctDelta(pct: number | null | undefined, upIsGood = true): Delta | null {
  if (pct == null) return null
  if (pct === 0) return { text: '= 0%', tone: 'neutral' }
  const up = pct > 0
  return { text: `${up ? '↑' : '↓'} ${Math.abs(pct)}%`, tone: up === upIsGood ? 'ok' : 'bad' }
}

/** Variacao em pontos (taxas e margens). */
export function ptsDelta(cur: number, prev: number | undefined, upIsGood = true): Delta | null {
  if (prev == null) return null
  const diff = Math.round((cur - prev) * 10) / 10
  if (diff === 0) return { text: '= 0 pts', tone: 'neutral' }
  const up = diff > 0
  return { text: `${up ? '↑' : '↓'} ${String(Math.abs(diff)).replace('.', ',')} pts`, tone: up === upIsGood ? 'ok' : 'bad' }
}

/** Diferenca absoluta: "↑ 5". */
function countDelta(cur: number, prev: number | undefined, upIsGood: boolean): Delta | null {
  if (prev == null) return null
  const diff = cur - prev
  if (diff === 0) return { text: '= igual', tone: 'neutral' }
  const up = diff > 0
  return { text: `${up ? '↑' : '↓'} ${int(Math.abs(diff))}`, tone: up === upIsGood ? 'ok' : 'bad' }
}

function cmpRow(label: string, m: Metric, fmt: (n: number) => string, upIsGood = true, pts = false): CmpRow {
  return {
    label,
    values: [fmt(m.value), ...m.compare.map(fmt)],
    delta: m.compare.map((c, i) => (pts ? ptsDelta(m.value, c, upIsGood) : pctDelta(m.pct[i], upIsGood))),
  }
}

const pctFmt = (n: number) => `${String(n).replace('.', ',')}%`

// ─── Perguntas ───────────────────────────────────────────────────────────────

export function buildQuestions(s: SummaryData): Question[] {
  const has = s.comparisons.length > 0
  const out: Question[] = []

  // Quanto entrou?
  {
    const r = s.entrou.receita
    const { main, cents } = brlSplit(r.value)
    const diff = has ? r.value - r.compare[0] : 0
    const parts: string[] = []
    if (has && r.compare[0] > 0) parts.push(`${brl0(Math.abs(diff))} ${diff >= 0 ? 'a mais' : 'a menos'} que na comparação`)
    if (s.entrou.projecao != null) parts.push(`no ritmo atual, fecha perto de ${brl0(s.entrou.projecao)} (estimativa)`)
    out.push({
      id: 'entrou',
      q: 'Quanto entrou?',
      big: main,
      cents,
      sub: `${int(s.entrou.vendas.value)} vendas · ticket ${brl2(s.entrou.ticket.value)}`,
      delta: has ? pctDelta(r.pct[0]) : null,
      say: parts.length ? parts.map(cap).join('. ') + '.' : `${int(s.entrou.vendas.value)} vendas confirmadas no período.`,
      rows: [
        ...s.entrou.porTipo.map((p) => ({ label: p.label, value: brl0(p.valor), note: `${p.pct}%` })),
        { label: 'Descontos dados', value: brl0(s.entrou.descontos.value) },
      ],
      cmp: [
        cmpRow('Receita', r, brl0),
        cmpRow('Vendas', s.entrou.vendas, int),
        cmpRow('Ticket médio', s.entrou.ticket, brl2),
        cmpRow('Descontos', s.entrou.descontos, brl0, false),
      ],
      empty: r.value === 0 && s.entrou.vendas.value === 0,
    })
  }

  // Sobrou dinheiro?
  {
    const so = s.sobrou
    out.push({
      id: 'sobrou',
      q: 'Sobrou dinheiro?',
      big: brl0(so.sobrou.value),
      bad: so.sobrou.value < 0,
      sub: so.sobrou.value < 0 ? `saiu mais do que entrou · margem ${so.margem.value}%` : `margem de ${so.margem.value}%`,
      delta: has ? pctDelta(so.sobrou.pct[0]) : null,
      say: `Entraram ${brl0(so.entrou.value)} no caixa e saíram ${brl0(so.comissoes.value + so.despesas.value)} entre comissões e despesas.`,
      rows: [
        { label: 'Entrou no caixa', value: brl0(so.entrou.value) },
        { label: 'Comissões pagas', value: brl0(so.comissoes.value) },
        { label: 'Despesas', value: brl0(so.despesas.value), note: 'sem o rateio do clube' },
        { label: 'Margem', value: `${so.margem.value}%` },
      ],
      cmp: [
        cmpRow('Entrou', so.entrou, brl0),
        cmpRow('Comissões', so.comissoes, brl0, false),
        cmpRow('Despesas', so.despesas, brl0, false),
        cmpRow('Sobrou', so.sobrou, brl0),
        cmpRow('Margem', so.margem, pctFmt, true, true),
      ],
      empty: so.entrou.value === 0 && so.despesas.value === 0,
    })
  }

  // Quem atendeu mais?
  {
    const top = s.equipe[0]
    const ok = top && (top.receita.value > 0 || top.atendimentos.value > 0)
    out.push({
      id: 'equipe',
      q: 'Quem atendeu mais?',
      big: ok ? top.nome.split(' ')[0] : 'Ninguém ainda',
      sub: ok
        ? `${brl0(top.receita.value)} · ${int(top.atendimentos.value)} atendimentos${top.ocupacao != null ? ` · agenda ${top.ocupacao}% ocupada` : ''}`
        : 'sem atendimentos no período',
      delta: ok && has ? pctDelta(top.receita.pct[0]) : null,
      say: ok
        ? `${top.nome} trouxe ${brl0(top.receita.value)} no período. Ocupado = horas com cliente marcado (falta conta) dividido pelas horas de trabalho, até agora.`
        : 'Nenhum atendimento no período.',
      rows: s.equipe.map((e) => ({
        label: e.nome + (e.ativo ? '' : ' (saiu)'),
        value: brl0(e.receita.value),
        note: equipeNote(e), // @eligi:rptf-ocupacao-agora
      })),
      cmp: s.equipe.slice(0, 8).map((e) => cmpRow(e.nome.split(' ')[0], e.receita, brl0)),
      empty: !ok,
    })
  }

  // O que mais vende?
  {
    const top = s.vende[0]
    out.push({
      id: 'vende',
      q: 'O que mais vende?',
      big: top ? top.nome : 'Nada vendido',
      sub: top ? `${int(top.quantidade.value)} vendidos · ${brl0(top.valor.value)}` : 'sem vendas no período',
      delta: top && has ? pctDelta(top.valor.pct[0]) : null,
      say: top ? `${top.nome} é o que mais rendeu: ${brl0(top.valor.value)}.` : 'Nenhuma venda no período.',
      rows: s.vende.map((v) => ({
        label: v.nome,
        value: brl0(v.valor.value),
        note: `${int(v.quantidade.value)} ${v.tipo === 'SERVICE' ? 'serviço' : 'produto'}${v.quantidade.value === 1 ? '' : 's'}`,
      })),
      cmp: s.vende.map((v) => cmpRow(v.nome, v.valor, brl0)),
      empty: !top,
    })
  }

  // Faltou gente?
  {
    const a = s.agenda
    out.push({
      id: 'faltas',
      q: 'Faltou gente?',
      big: a.faltas.value === 0 ? 'Ninguém' : `${int(a.faltas.value)} falta${a.faltas.value === 1 ? '' : 's'}`,
      sub: `${pctFmt(a.taxaFalta.value)} dos horários${a.valorFaltas > 0 ? ` · ${brl0(a.valorFaltas)} perdidos` : ''}`,
      delta: has ? countDelta(a.faltas.value, a.faltas.compare[0], false) : null,
      say: a.faltas.value === 0
        ? `Ninguém faltou. ${int(a.atendimentos.value)} atendimentos no período.`
        : `${int(a.faltas.value)} clientes não vieram, ${pctFmt(a.taxaFalta.value)} dos horários. Pelo preço dos serviços, isso é ${brl0(a.valorFaltas)}.`,
      rows: [
        { label: 'Atendimentos', value: int(a.atendimentos.value) },
        { label: 'Faltas', value: int(a.faltas.value) },
        { label: 'Cancelados', value: int(a.cancelados.value) },
        { label: 'Taxa de falta', value: pctFmt(a.taxaFalta.value) },
        ...(a.marcados > 0 ? [{ label: 'Já marcados até o fim do período', value: int(a.marcados) }] : []),
      ],
      cmp: [
        cmpRow('Atendimentos', a.atendimentos, int),
        cmpRow('Faltas', a.faltas, int, false),
        cmpRow('Cancelados', a.cancelados, int, false),
        cmpRow('Taxa de falta', a.taxaFalta, pctFmt, false, true),
      ],
      empty: a.atendimentos.value === 0 && a.faltas.value === 0,
    })
  }

  // Quem sumiu? (retrato de hoje)
  {
    const su = s.sumidos
    out.push({
      id: 'sumidos',
      q: 'Quem sumiu?',
      big: su.total === 0 ? 'Ninguém' : `${int(su.total)} cliente${su.total === 1 ? '' : 's'}`,
      sub: su.total > 0 ? `~${brl0(su.riscoMensal)} por mês` : 'todo mundo voltando no ritmo',
      delta: null,
      say: su.total > 0
        ? `${int(su.total)} clientes passaram do ritmo de sempre. Juntos, deixam de trazer cerca de ${brl0(su.riscoMensal)} por mês. É o retrato de hoje, não muda com o período.`
        : 'Nenhum cliente passou do ritmo de sempre. É o retrato de hoje, não muda com o período.',
      rows: su.grupos.map((g) => ({
        label: g.nome ? g.nome + (g.ativo ? '' : ' (saiu)') : 'Sem preferência',
        value: `${int(g.quantidade)}`,
        note: `~${brl0(g.riscoMensal)}/mês`,
      })),
      cmp: [],
      empty: su.total === 0,
    })
  }

  // Quantos vieram pelo link?
  {
    const o = s.online
    const share = o.total.value > 0 ? Math.round((o.link.value / o.total.value) * 100) : 0
    out.push({
      id: 'online',
      q: 'Quantos vieram pelo link?',
      big: `${share}%`,
      sub: `${int(o.link.value)} de ${int(o.total.value)} atendimentos`,
      delta: has ? pctDelta(o.link.pct[0]) : null,
      say: o.link.value > 0
        ? `${int(o.link.value)} atendimentos foram marcados pelo link. ${int(o.novos.value)} eram clientes novos e ${o.escolheuPct}% escolheram o profissional.`
        : 'Nenhum atendimento marcado pelo link no período.',
      rows: [
        { label: 'Pelo link', value: int(o.link.value) },
        { label: 'Total de atendimentos', value: int(o.total.value) },
        { label: 'Clientes novos pelo link', value: int(o.novos.value) },
        { label: 'Escolheram o profissional', value: `${o.escolheuPct}%` },
      ],
      cmp: [
        cmpRow('Pelo link', o.link, int),
        cmpRow('Total', o.total, int),
        cmpRow('Novos', o.novos, int),
      ],
      empty: o.total.value === 0,
    })
  }

  // E o clube?
  if (s.clube) {
    const c = s.clube
    out.push({
      id: 'clube',
      q: 'E o clube?',
      big: brl0(c.entradas.value),
      sub: `${int(c.ativos)} membros ativos`,
      delta: has ? pctDelta(c.entradas.pct[0]) : null,
      say: `O clube recebeu ${brl0(c.entradas.value)} em ${int(c.pagamentos.value)} pagamentos. ${int(c.novos)} entraram e ${int(c.cancelados)} cancelaram no período.`,
      rows: [
        { label: 'Entradas', value: brl0(c.entradas.value) },
        { label: 'Pagamentos', value: int(c.pagamentos.value) },
        { label: 'Membros ativos hoje', value: int(c.ativos) },
        { label: 'Novos no período', value: int(c.novos) },
        { label: 'Cancelaram no período', value: int(c.cancelados) },
      ],
      cmp: [cmpRow('Entradas', c.entradas, brl0), cmpRow('Pagamentos', c.pagamentos, int)],
      empty: false,
    })
  }

  // E o estoque?
  if (s.estoque) {
    const e = s.estoque
    out.push({
      id: 'estoque',
      q: 'E o estoque?',
      big: e.acabando === 0 ? 'Tudo em dia' : `${int(e.acabando)} acabando`,
      sub: `${brl0(e.valorParado)} parado na prateleira`,
      delta: null, // a variacao das vendas fica no Comparar: ao lado de "acabando" confundiria
      say: e.acabando > 0
        ? `${int(e.acabando)} produtos estão no limite ou zerados (${int(e.zerados)} zerados). ${int(e.vendidos.value)} unidades vendidas no período.`
        : `Nenhum produto no limite. ${int(e.vendidos.value)} unidades vendidas no período.`,
      rows: [
        ...e.lista.map((p) => ({ label: p.nome, value: `${int(p.estoque)} un.`, note: p.alerta != null ? `mínimo ${int(p.alerta)}` : undefined })),
        { label: 'Produtos controlados', value: int(e.controlados) },
        ...(e.semCusto > 0 ? [{ label: 'Sem custo informado', value: int(e.semCusto), note: 'fora do valor parado' }] : []),
      ],
      cmp: [cmpRow('Unidades vendidas', e.vendidos, int)],
      empty: false,
    })
  }

  return out
}

/** "12 atend. · 40% ocupado até agora · 35% já marcado do que falta". */
function equipeNote(e: SummaryData['equipe'][number]): string {
  const parts = [`${int(e.atendimentos.value)} atend.`]
  if (e.ocupacao != null) parts.push(`${e.ocupacao}% ocupado até agora`)
  if (e.marcadoAFrente != null) parts.push(`${e.marcadoAFrente}% já marcado do que falta`)
  return parts.join(' · ')
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
