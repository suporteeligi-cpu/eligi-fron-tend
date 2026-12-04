// src/features/reports/types.ts
// Tipos dos paineis mensais dos Relatorios (GET /reports/<painel>?period=YYYY-MM),
// usados no Detalhe de cada pergunta. A tela principal usa summary/types.ts.

import type { LucideIcon } from 'lucide-react'

export type ReportTab =
  | 'painel'
  | 'agendamentos'
  | 'clientes'
  | 'receita'
  | 'fluxo-de-caixa'
  | 'estoque'
  | 'equipe'
  | 'marketing'
  | 'club'

export interface TabDef {
  id: ReportTab
  label: string
  /** rótulo curto pro seletor mobile (cabe em ~90px) [rpt-mobile-leva1] */
  shortLabel: string
  /** subtítulo de 2–3 palavras: o que a aba mostra */
  hint: string
  icon: LucideIcon
}


export interface MarketingData {
  periodo: string
  kpis: {
    agendamentosOnline: number
    agendamentosOnlineDelta: { pct: number }
    receitaOnline: number
    receitaOnlinePct: number
    novosClientesLink: number
    escolheuProfissionalPct: number
  }
  serieOnline: { mes: string; total: number | null }[]
  origem: { online: number; manual: number }
  topClientes: { nome: string; reservas: number; receita: number }[]
  vitrine: {
    escolhidos: number
    convertidos: number
    taxaConversao: number
    receita: number
    topProdutos: { nome: string; escolhidos: number; convertidos: number; receita: number }[]
  }
}


export interface AgendamentosData {
  periodo: string
  kpis: { total: number; totalDelta: { pct: number }; finalizados: number; naoCompareceram: number; cancelados: number }
  status: { label: string; status: string; quantidade: number; pct: number; valor: number; cor: string }[]
  topServicos: { nome: string; reservas: number; valor: number }[]
}

export interface ClientesData {
  periodo: string
  kpis: { ativos: number; novos: number; recorrentes: number; ticketMedio: number }
  serie: { mes: string; novos: number | null; recorrentes: number | null }[]
  receitaPorTipo: { novos: number; recorrentes: number }
  /** receita de vendas sem cliente vinculado (balcao) — fora dos KPIs de cliente */
  receitaAvulsa: number
  topClientes: { nome: string; reservas: number; receita: number; avulso?: boolean }[]
}


// @eligi:fluxo-raias-tipos
export interface FluxoFatia { label: string; valor: number; pct: number; cor: string }

/** Uma raia do fluxo de caixa. entradasDelta.pct = null quando o mes anterior nao tem base. */
export interface FluxoCaixaRaia {
  entradas: number
  entradasDelta: { pct: number | null }
  saidas: number
  saldo: number
  margem: number
}

export interface FluxoCaixaRaiaClube extends FluxoCaixaRaia {
  pagamentos: number
  origem: { automatico: number; automaticoQtd: number; balcao: number; balcaoQtd: number }
  saidasDetalhe: { taxas: number; taxasPendentes: number; rateio: number; estornos: number }
  /** Liquido pago pelos membros no mes e ainda nao disponivel no Asaas. */
  aLiberar: number
  /** Pote do mes anterior ainda nao fechado: vira rateio quando fechar. */
  poteAberto: { periodo: string; valor: number } | null
}

export interface FluxoCaixaData {
  periodo: string
  kpis: { entradas: number; entradasDelta: { pct: number }; saidas: number; saldo: number; margem: number }
  serie: { mes: string; entradas: number | null; saidas: number | null }[]
  porPagamento: { label: string; valor: number; pct: number; cor: string }[]
  porCategoria: { label: string; valor: number; pct: number; cor: string }[]
  // @eligi:fluxo-raias-campos
  // kpis/serie/porCategoria acima sao legado do back; o painel le raias e serieRaias.
  raias: {
    /** Mes selecionado ainda em andamento. */
    parcial: boolean
    operacional: FluxoCaixaRaia & { porCategoria: FluxoFatia[] }
    /** null quando o negocio nunca teve assinatura do clube. */
    clube: FluxoCaixaRaiaClube | null
    consolidado: { entradas: number; saidas: number; saldo: number; margem: number }
  }
  serieRaias: {
    mes: string
    operacionalEntradas: number | null
    operacionalSaidas: number | null
    clubeEntradas: number | null
    clubeSaidas: number | null
  }[]
}


export interface EquipeData {
  periodo: string
  kpis: { profissionais: number; receita: number; comissoes: number; ocupacaoMedia: number | null }
  profissionais: {
    nome: string; avatarUrl: string | null; reservas: number; receita: number;
    servicos: number; produtos: number; pacotes: number; comissao: number;
    horas: number; ocupacao: number | null
  }[]
}

export interface EstoqueData {
  periodo: string
  kpis: { unidades: number; valor: number; vendidosMes: number; baixoEstoque: number }
  movimentacao: { mes: string; entradas: number | null; saidas: number | null }[]
  baixoEstoque: { nome: string; estoque: number; alerta: number | null; valor: number }[]
  topValor: { nome: string; estoque: number; alerta: number | null; valor: number }[]
}


export interface ReceitaData {
  periodo: string
  kpis: { receita: number; receitaDelta: { pct: number }; vendas: number; ticketMedio: number; descontos: number }
  serie: { mes: string; real: number | null; projecao: number | null }[]
  porTipo: { label: string; valor: number; pct: number; cor: string }[]
  porPagamento: { label: string; valor: number; pct: number; cor: string }[]
  topServicos: { nome: string; valor: number }[]
  topProdutos: { nome: string; valor: number }[]
}

export interface ClubReportData {
  periodo: string
  kpis: { membrosAtivos: number; mrr: number; novos: number; cancelados: number }
  evolucaoPote: { mes: string; valor: number }[]
  receitaPorPlano: { label: string; valor: number; pct: number; cor: string }[]
  membros: { id: string; nome: string; plano: string; planoCor: string | null; desde: string; fichas: number }[]
  resumo: { ticketMedio: number; poteMesAtual: number; rateadoHistorico: number }
  // @eligi:club-uso-planos-ftipo — uso dos planos (back club-uso-planos)
  usoPlanos: Array<{
    planId: string; nome: string; cor: string | null; preco: number
    membros: number; usos: number; usosPorMembro: number; usosPorMembroAnterior: number | null
    custoPorAtendimento: number | null; sinal: 'ALTO' | 'BAIXO' | null
    servicos: Array<{ serviceId: string; nome: string; limite: number | null; usosPorMembro: number; noLimite: number; precoAvulso: number | null }>
  }>
}
