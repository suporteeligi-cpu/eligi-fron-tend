// src/features/reports/summary/types.ts
// @eligi:rptf-types - resposta do GET /reports/summary (back: reports.summary.service.ts).
// Mudou o back, muda aqui.

export interface Metric {
  value: number
  compare: number[]
  pct: (number | null)[]
}

export interface RangeOut {
  key: string
  from: string
  to: string
  /** instante (ISO) em que o intervalo foi cortado; null = dia inteiro */
  until: string | null
}

export interface Part { label: string; valor: number; pct: number; cor: string }

export interface EquipeRow {
  id: string
  nome: string
  avatarUrl: string | null
  ativo: boolean
  receita: Metric
  comissao: number
  atendimentos: Metric
  /** ate agora (falta conta como ocupado) */
  ocupacao: number | null
  /** periodo em andamento: ja marcado do que falta, %. Ausente no back antigo. */
  marcadoAFrente?: number | null
}

export interface VendeRow { nome: string; tipo: 'SERVICE' | 'PRODUCT'; quantidade: Metric; valor: Metric }

export interface SummaryData {
  period: RangeOut
  comparisons: RangeOut[]
  grain: 'day' | 'week' | 'month'
  samePoint: boolean
  entrou: {
    receita: Metric
    vendas: Metric
    ticket: Metric
    descontos: Metric
    projecao: number | null
    serie: { labels: string[]; current: number[]; compare: number[][] }
    porTipo: Part[]
    porPagamento: Part[]
  }
  agenda: {
    atendimentos: Metric
    faltas: Metric
    cancelados: Metric
    taxaFalta: Metric
    valorFaltas: number
    marcados: number
  }
  online: { link: Metric; total: Metric; novos: Metric; escolheuPct: number }
  sobrou: { entrou: Metric; comissoes: Metric; despesas: Metric; sobrou: Metric; margem: Metric }
  equipe: EquipeRow[]
  vende: VendeRow[]
  clube: { entradas: Metric; pagamentos: Metric; ativos: number; novos: number; cancelados: number } | null
  estoque: {
    controlados: number
    acabando: number
    zerados: number
    valorParado: number
    semCusto: number
    vendidos: Metric
    lista: { nome: string; estoque: number; alerta: number | null }[]
  } | null
  sumidos: {
    total: number
    riscoMensal: number
    grupos: { professionalId: string | null; nome: string | null; ativo: boolean; quantidade: number; riscoMensal: number }[]
  }
}
