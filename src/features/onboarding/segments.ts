// src/features/onboarding/segments.ts
// @eligi:onb-segments — os 21 segmentos do Eligi, agrupados para a tela de
// escolha (dez/2026). Os codigos espelham SEGMENTS do back-end
// (onboarding.schemas.ts); rotulo, grupo e palavras de busca vivem aqui.

export type Segment =
  | 'BARBEARIA'
  | 'SALAO_BELEZA'
  | 'CLINICA_ESTETICA'
  | 'SOBRANCELHAS_CILIOS'
  | 'ESMALTERIA'
  | 'CLINICA_DEPILACAO'
  | 'SPA_CAPILAR'
  | 'STUDIO'
  | 'TRANCAS'
  | 'PODOLOGIA'
  | 'MAQUIAGEM'
  | 'MICROPIGMENTACAO'
  | 'HARMONIZACAO'
  | 'BRONZEAMENTO'
  | 'FISIOTERAPIA'
  | 'MASSOTERAPIA'
  | 'SPA'
  | 'PILATES'
  | 'ACUPUNTURA'
  | 'TATUAGEM'
  | 'PIERCING'

export interface SegmentOption {
  value: Segment
  label: string
  /** Outras palavras que a pessoa pode digitar na busca. */
  keywords: string[]
}

export interface SegmentGroup {
  title: string
  items: SegmentOption[]
}

export const SEGMENT_GROUPS: SegmentGroup[] = [
  {
    title: 'Cabelo e barba',
    items: [
      { value: 'BARBEARIA', label: 'Barbearia', keywords: ['barbeiro', 'barba', 'corte masculino'] },
      { value: 'SALAO_BELEZA', label: 'Salão de beleza', keywords: ['cabeleireiro', 'cabeleireira', 'cabelo', 'escova'] },
      { value: 'TRANCAS', label: 'Tranças e penteados', keywords: ['trancista', 'box braids', 'nago', 'penteado'] },
      { value: 'SPA_CAPILAR', label: 'Terapia capilar', keywords: ['spa capilar', 'tricologia', 'hidratacao'] },
    ],
  },
  {
    title: 'Unhas e pés',
    items: [
      { value: 'ESMALTERIA', label: 'Manicure e pedicure', keywords: ['unha', 'esmalteria', 'nail', 'gel', 'alongamento'] },
      { value: 'PODOLOGIA', label: 'Podologia', keywords: ['podologo', 'podologa', 'pes', 'unha encravada'] },
    ],
  },
  {
    title: 'Rosto e olhar',
    items: [
      { value: 'SOBRANCELHAS_CILIOS', label: 'Cílios e sobrancelhas', keywords: ['lash', 'designer', 'sobrancelha', 'extensao de cilios'] },
      { value: 'MAQUIAGEM', label: 'Maquiagem', keywords: ['maquiadora', 'maquiador', 'make', 'noiva'] },
      { value: 'MICROPIGMENTACAO', label: 'Micropigmentação', keywords: ['micro', 'dermopigmentacao', 'labial'] },
    ],
  },
  {
    title: 'Estética e corpo',
    items: [
      { value: 'CLINICA_ESTETICA', label: 'Clínica de estética', keywords: ['esteticista', 'limpeza de pele', 'facial'] },
      { value: 'CLINICA_DEPILACAO', label: 'Depilação', keywords: ['cera', 'laser', 'depiladora'] },
      { value: 'HARMONIZACAO', label: 'Harmonização facial', keywords: ['botox', 'toxina', 'preenchimento', 'biomedica'] },
      { value: 'BRONZEAMENTO', label: 'Bronzeamento', keywords: ['bronze', 'marquinha', 'jato'] },
    ],
  },
  {
    title: 'Saúde e bem-estar',
    items: [
      { value: 'FISIOTERAPIA', label: 'Fisioterapia', keywords: ['fisio', 'rpg', 'reabilitacao'] },
      { value: 'MASSOTERAPIA', label: 'Massoterapia', keywords: ['massagem', 'massagista', 'drenagem'] },
      { value: 'SPA', label: 'Spa', keywords: ['day spa', 'relaxamento'] },
      { value: 'PILATES', label: 'Pilates', keywords: ['studio de pilates', 'aula'] },
      { value: 'ACUPUNTURA', label: 'Acupuntura', keywords: ['auriculoterapia', 'medicina chinesa'] },
    ],
  },
  {
    title: 'Arte na pele',
    items: [
      { value: 'TATUAGEM', label: 'Tatuagem', keywords: ['tattoo', 'tatuador', 'tatuadora'] },
      { value: 'PIERCING', label: 'Piercing', keywords: ['body piercing', 'joia'] },
    ],
  },
  {
    title: 'Outro',
    items: [{ value: 'STUDIO', label: 'Outro tipo', keywords: ['studio', 'outro', 'espaco'] }],
  },
]

const ALL: SegmentOption[] = SEGMENT_GROUPS.flatMap((g) => g.items)

/** Rotulo na tela de escolha (o que a pessoa le ao escolher). */
export const SEGMENT_CHOICE_LABEL: Record<Segment, string> = ALL.reduce(
  (acc, s) => ({ ...acc, [s.value]: s.label }),
  {} as Record<Segment, string>,
)

/**
 * Rotulo de exibicao (painel, previa da descoberta). Os 8 segmentos antigos
 * mantem o nome que ja aparecia antes de dez/2026, para nao mudar o que o
 * lojista e o cliente ja viam; os novos usam o rotulo da escolha.
 */
export const SEGMENT_LABEL: Record<Segment, string> = {
  ...SEGMENT_CHOICE_LABEL,
  BARBEARIA: 'Barbearia',
  SALAO_BELEZA: 'Salão de beleza',
  CLINICA_ESTETICA: 'Clínica de estética',
  SOBRANCELHAS_CILIOS: 'Sobrancelhas e cílios',
  ESMALTERIA: 'Esmalteria',
  CLINICA_DEPILACAO: 'Clínica de depilação',
  SPA_CAPILAR: 'Spa capilar',
  STUDIO: 'Studio',
}

export function isSegment(value: unknown): value is Segment {
  return typeof value === 'string' && ALL.some((s) => s.value === value)
}

function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()
}

/** Busca sem acento por rotulo e palavras-chave. Vazio devolve null (mostra os grupos). */
export function searchSegments(query: string): SegmentOption[] | null {
  const q = normalize(query)
  if (!q) return null
  return ALL.filter((s) => [s.label, ...s.keywords].some((t) => normalize(t).includes(q)))
}
