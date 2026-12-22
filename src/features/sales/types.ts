// src/features/sales/types.ts

export type SaleStatus    = 'OPEN' | 'CONFIRMED' | 'CANCELED'
export type SaleItemType  = 'SERVICE' | 'PRODUCT' | 'PACKAGE' | 'MEMBERSHIP'
export type PaymentMethod = 'CASH' | 'PIX' | 'CREDIT' | 'DEBIT' | 'TRANSFER' | 'OTHER'
export type CommissionType = 'PERCENT' | 'FIXED'

// ─── PACOTES ──────────────────────────────────────────────────────────────
export type ValidityType      = 'NEVER' | 'DAYS' | 'MONTHS' | 'END_OF_MONTH' | 'END_OF_YEAR'
export type PackageCardStatus = 'ACTIVE' | 'DEPLETED' | 'EXPIRED' | 'CANCELED'
export type MembershipCardStatus = 'ACTIVE' | 'EXPIRED' | 'CANCELED'

export interface SaleItem {
  id:                string
  type:              SaleItemType
  serviceId?:        string | null
  productId?:        string | null
  packageId?:        string | null

  name:              string
  unitPrice:         number
  quantity:          number
  total:             number

  // @eligi:pricemode-sale-item-type
  // priceOverridden = alguem DIGITOU este valor (nao "difere da tabela").
  // catalogUnitPrice = valor de tabela vigente no momento em que digitou.
  priceOverridden?:  boolean
  catalogUnitPrice?: number | null

  professionalId?:   string | null
  commissionType?:   CommissionType | null
  commissionValue?:  number | null
  commissionAmount?: number | null
  commissionDiscount?: number | null // @eligi:dcm-type-item - parte do desconto tirada da base

  // ⭐ Item está sendo pago via cartão de pacote
  appliedPackageCardId?: string | null
  appliedPackageUseId?:  string | null
  appliedPackageCard?: {
    id:          string
    cardNumber:  string
    packageName: string
    status:      PackageCardStatus
  } | null

  appliedClubSubscriptionId?: string | null
  // @eligi:pkgnow-type-flag - so na tela: pago pelo pacote vendido nesta mesma venda
  coveredBySalePackage?: boolean

  // ⭐ Item de assinatura / coberto por assinatura
  membershipId?:            string | null
  appliedMembershipCardId?: string | null
  appliedMembershipUseId?:  string | null
  appliedMembershipCard?: {
    id:         string
    cardNumber: string
    planName:   string
    status:     MembershipCardStatus
  } | null

  createdAt:         string

  product?: {
    id:         string
    name:       string
    trackStock: boolean
    stock:      number
    imageUrl?:  string | null
    color?:     string | null
    sku?:       string | null
  } | null
  service?: {
    id:       string
    name:     string
    duration: number
    color?:   string | null
    // @eligi:pricemode-sale-item-service
    priceMode?: 'FIXED' | 'FROM'
  } | null
  package?: {
    id:    string
    name:  string
    color: string | null
    validityType?:  ValidityType
    validityValue?: number | null
    items?: Array<{ serviceId: string; quantity: number }> // @eligi:pkgnow-type-items
  } | null
  membership?: {
    id:    string
    name:  string
    color: string | null
    validityType?:  ValidityType
    validityValue?: number | null
  } | null
  professional?: {
    id:        string
    name:      string
    avatarUrl?: string | null
  } | null
}

export interface SalePayment {
  id:        string
  method:    PaymentMethod
  amount:    number
  reference?: string | null
  createdAt: string
}

export interface CreditNote {
  id:          string
  reason:      string
  amount:      number
  refundStock: boolean
  createdAt:   string
}

export interface Sale {
  id:           string
  businessId:   string
  clientId?:    string | null
  clientName?:  string | null
  clientPhone?: string | null
  clientPhoneMasked?: boolean // @eligi:caixa-phone-masked - back cortou o telefone (STAFF/BASIC_STAFF)
  status:       SaleStatus
  subtotal:     number
  discount:     number
  discountCommissionMode?: 'ESTABLISHMENT' | 'SPLIT' | null // @eligi:dcm-type-sale
  total:        number
  notes?:       string | null
  bookingId?:   string | null
  createdById?: string | null
  createdAt:    string
  updatedAt:    string
  confirmedAt?: string | null
  canceledAt?:  string | null
  items:       SaleItem[]
  payments:    SalePayment[]
  creditNotes: CreditNote[]
  client?: {
    id:    string
    name:  string
    phone: string
  } | null
  // ⭐ Cartões gerados por essa venda (snapshot)
  packageCards?: Array<{
    id:          string
    cardNumber:  string
    packageName: string
    status:      PackageCardStatus
    totalPrice:  number
  }>
  membershipCards?: Array<{
    id:         string
    cardNumber: string
    planName:   string
    status:     MembershipCardStatus
    totalPrice: number
  }>
  // ⭐ Sugestões de pacote por item (badge "pacote disponível" no POS)
  packageSuggestions?: Array<{
    saleItemId:  string
    cardId:      string
    cardNumber:  string
    packageName: string
    serviceId:   string
    remaining:   number
  }>
}

export interface SalesSummary {
  salesCount:      number
  grossTotal:      number
  creditTotal:     number
  netTotal:        number
  commissionTotal: number
  serviceTotal:    number
  productTotal:    number
  packageTotal?:   number
  membershipTotal?: number
  byMethod:        Partial<Record<PaymentMethod, number>>
  byProfessional?: Array<{
    professionalId: string
    name:           string
    total:          number
    commission:     number
  }>
}

export interface CatalogService {
  id:       string
  name:     string
  duration: number
  price:    number | null
  // @eligi:pricemode-catalog-service — em FROM, `price` e o PISO.
  priceMode?: 'FIXED' | 'FROM'
  color?:   string | null
  category?: string | null
  active?:  boolean
}

export interface CatalogProduct {
  id:         string
  name:       string
  category?:  string | null
  color?:     string | null
  imageUrl?:  string | null
  price:      number
  sku?:       string | null
  active?:    boolean
  trackStock?: boolean
  stock?:     number
}

// ⭐ NOVO: pacote no catálogo do caixa
export interface CatalogPackage {
  id:                 string
  name:               string
  description:        string | null
  price:              number
  color:              string | null
  imageUrl:           string | null
  active:             boolean
  validityType:       ValidityType
  validityValue:      number | null
  earnsCommission:    boolean
  lockProfessionalId: string | null
  items: Array<{
    serviceId: string
    quantity:  number
    unitPrice: number
    service?:  {
      id:       string
      name:     string
      duration: number
      price:    number | null
      color:    string | null
    }
  }>
}

// ⭐ NOVO: assinatura no catálogo do caixa
export interface CatalogMembership {
  id:                 string
  name:               string
  description:        string | null
  price:              number
  color:              string | null
  imageUrl:           string | null
  active:             boolean
  recurring:          boolean
  allServices:        boolean
  validityType:       ValidityType
  validityValue:      number | null
  earnsCommission:    boolean
  lockProfessionalId: string | null
  services: Array<{
    serviceId: string
    service?: {
      id:    string
      name:  string
      color: string | null
    }
  }>
}

// ⭐ NOVO: cartão (instância) leve pra modal "Usar pacote"
export interface PackageCardLite {
  id:          string
  cardNumber:  string
  packageName: string
  validUntil:  string | null
  status:      PackageCardStatus
  package?: {
    id:    string
    name:  string
    color: string | null
    lockProfessionalId?: string | null
  }
  balances: Array<{
    id:          string
    serviceId:   string
    serviceName: string
    initialQty:  number
    usedQty:     number
    unitPrice:   number
    service?: {
      id:    string
      name:  string
      color: string | null
    }
  }>
}

export interface ProfLite {
  id:        string
  name:      string
  avatarUrl?: string | null
}

export interface ClientLite {
  id:    string
  name:  string
  phone: string
}

export interface PaymentLineInput {
  method:    PaymentMethod
  amount:    number
  reference?: string
}
