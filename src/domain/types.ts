export type Transaction = 'buy' | 'rent'
export type Furnishing = 'furnished' | 'semi' | 'unfurnished'
export type Strictness = 'mandatory' | 'flexible'
export type Stage = 'new' | 'contacted' | 'interested' | 'visit' | 'negotiation' | 'closed' | 'lost'
export type PropertyStatus = 'available' | 'on_hold' | 'sold' | 'rented' | 'inactive'

export interface Requirement {
  transaction: Transaction
  propertyType: 'apartment'
  localities: string[]
  bhks: number[]
  /** Whole rupees. Monthly rent when transaction is 'rent'. */
  maxBudget: number
  strictBudget?: boolean
  minBudget?: number
  minCarpet?: number
  carpetRule?: Strictness
  furnishing?: Furnishing
  furnishingRule?: Strictness
  parking?: boolean
  parkingRule?: Strictness
  readyToMove?: boolean
  possessionRule?: Strictness
}

export interface Lead {
  id: string
  brokerId: string
  name: string
  phone: string
  stage: Stage
  paused: boolean
  archived: boolean
  requirement: Requirement
  source?: string
  notes?: string
  lastContactAt?: string
  matchesSeenAt?: string
  /** What the customer said about a flat, by property id. */
  reactions?: Record<string, Reaction>
  createdAt: string
  updatedAt: string
}

export interface Reaction {
  verdict: 'liked' | 'rejected'
  reason?: string
  /** What the flat cost when they said it. */
  price: number
  at: string
}

export interface Property {
  id: string
  brokerId: string
  name: string
  transaction: Transaction
  propertyType: 'apartment'
  city: string
  locality: string
  bhk: number
  price: number
  status: PropertyStatus
  carpet?: number
  furnishing?: Furnishing
  parking?: boolean
  readyToMove?: boolean
  possessionDate?: string
  landmark?: string
  mapLink?: string
  floor?: number
  totalFloors?: number
  negotiable?: boolean
  deposit?: number
  maintenance?: number
  amenities?: string[]
  verifiedAt?: string
  photoIds?: string[]
  /** Set when the price is lowered. done: the broker has dealt with it. */
  priceDrop?: { from: number; at: string; done?: boolean }
  // Private: never copied into customer-facing text.
  ownerName?: string
  ownerPhone?: string
  brokerage?: string
  internalNotes?: string
  createdAt: string
  updatedAt: string
}

export interface FollowUp {
  id: string
  leadId: string
  type: 'call' | 'visit'
  /** The listing being visited. */
  propertyId?: string
  due: string
  note?: string
  done: boolean
}

export interface CommunicationLog {
  id: string
  leadId: string
  propertyIds: string[]
  at: string
  outcome: 'opened' | 'sent' | 'not_sent'
}

export interface Settings {
  brokerName: string
  businessName: string
  brokerPhone: string
  localities: string[]
  toleranceEnabled: boolean
  tolerancePercent: number
}
