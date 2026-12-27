export type Div = 'trading' | 'construction' | 'fitness'
export type RoleId =
  | 'ceo' | 'cfo' | 'coo' | 'finance' | 'hr'
  | 'md_trading' | 'importer' | 'store' | 'seller'
  | 'md_construction' | 'pm' | 'engineer' | 'agent'
  | 'md_fitness' | 'reception'
  | 'fin_trading' | 'fin_construction' | 'fin_fitness' | 'book_trading' | 'book_construction' | 'book_fitness' | 'cashier_construction' | 'cashier_fitness'
  | 'stock' | 'dispatch' | 'showroom' | 'collector' | 'qs' | 'purchaser' | 'foreman' | 'sales_head' | 'sup_fitness' | 'attendant' | 'bath'
  | 'seller2' | 'seller3' | 'seller4' | 'seller5' | 'showroom2' | 'showroom3' | 'showroom4' | 'showroom5'
  | 'acct_trading' | 'acct_construction' | 'acct_fitness' | 'cashier' | 'site_store' | 'timekeeper' | 'trainer' | 'therapist'

export interface Role { id: RoleId; title: string; person: string; div: Div | 'central'; job: string; home: string; pages: string[] }

export type StepKind = 'check' | 'approve' | 'sign'
export interface Step { role: RoleId; kind: StepKind; status: 'waiting' | 'done' | 'rejected' | 'returned'; by?: RoleId; at?: number; note?: string; print?: string; sig?: string; cert?: { serial: string; value: string } }
export type ReqType = 'site_material' | 'purchase_order' | 'payment_cert' | 'variation' | 'sale_discount' | 'stock_adjust' | 'unit_price' | 'unit_contract' | 'unit_refund' | 'gym_refund' | 'payroll' | 'journal' | 'asset_out'
export interface Req {
  id: string; type: ReqType; div: Div; title: string; why: string; amount: number
  by: RoleId; at: number; steps: Step[]; status: 'waiting' | 'approved' | 'rejected' | 'returned'
  version: number; gone?: boolean; data: any; lines: [string, string][]
}

export interface Sku { id: string; name: string; cat: string; unit: string; price: number; cost: number; usd: number; vol: number; duty: number; min: number; stock: Record<string, number>; bin?: string; box?: number; kg?: number; ean?: string }
export interface MoveLine { sku: string; qty: number; got?: number; broken?: number }
export interface Move { id: string; to: string; lines: MoveLine[]; status: 'approved' | 'dispatched' | 'received'; at: number; sentAt?: number; gotAt?: number; reqId?: string; boq?: string; place?: string }
export interface Interco { id: string; move: string; at: number; sold: number; bought: number; credit: number; paid: number; cost: number }
export interface ShipLine { sku: string; qty: number; good?: number; broken?: number }
export interface Shipment { id: string; supplier: string; from: string; stage: number; eta: number; rate: number; orderRate: number; freight: number; insurance: number; local: [string, number][]; lines: ShipLine[]; docs: [string, boolean][]; estimate: number; booked: number; ask?: number }
export interface Sale { id: string; loc: string; at: number; customer: string; sku: string; qty: number; lines?: QLine[]; disc: number; net: number; total: number; method: string; status: 'done' | 'waiting' | 'cancelled' | 'returned' }
export interface Customer { id: string; name: string; limit: number; balance: number; late: number; phone?: string; tin?: string; group?: string }
export interface Cheque { id: string; customer: string; bank: string; amount: number; due: number; status: 'held' | 'deposited' | 'cleared' | 'bounced' }
export interface Close { loc: string; day: string; expected: number; counted: number; reason: string; by: RoleId; seen?: string }

export interface Boq { code: string; name: string; unit: string; qty: number; rate: number; done: number; actual: number; committed: number; variation: number; onsite: number }
export interface Report { id: string; at: number; boq: string; add: number; workers: number; text: string; status: 'submitted' | 'verified'; }
export interface Cert { id: string; contractor: string; boq: string; gross: number; status: 'waiting' | 'approved' | 'paid'; reqId?: string; at: number }
export interface Pay { at: number; amount: number; method: string; ref: string }
export interface Unit { id: string; floor: number; pos: number; beds: number; area: number; price: number; status: 'available' | 'held' | 'reserved' | 'contracted'; buyer?: string; source?: string; until?: number; disc: number; pays: Pay[] }

/* A payment an agent wrote down. The home counts it only after the finance head has seen the money. */
export interface Receipt { id: string; unit: string; at: number; amount: number; method: string; ref: string; by: RoleId; status: 'sent' | 'seen' | 'no'; why?: string }

export interface Member { id: string; name: string; phone: string; plan: string; start: number; end: number; prevEnd?: number; frozen?: number; paid: number; span?: number; visits: number; last?: number }
export interface Booking { id: string; service: string; therapist: string; room: string; start: number; client: string; status: 'booked' | 'arrived' | 'done' | 'noshow'; ready?: number; note?: string }
export interface GymClass { id: string; name: string; start: number; mins: number; trainer: string; cap: number; booked: number; names: string[]; came?: number }

export interface Task { id: string; from: RoleId; to: RoleId; title: string; text: string; due: number; at: number; status: 'sent' | 'accepted' | 'done' | 'closed'; proof?: string }
export interface Money { at: number; div: Div; dir: 'in' | 'out'; amount: number; text: string; ref: string; cash?: boolean; own?: boolean }
export interface Log { at: number; role: RoleId; text: string; ref: string }

/* Books. A line above zero is a debit, below zero a credit. */
export interface Entry { id: string; at: number; div: Div; ref: string; text: string; lines: [string, number][] }
/* Equipment that stays for years. life is in months, worn is what the books already took off. */
export interface Asset { id: string; div: Div; name: string; kind: string; place: string; keeper: string; bought: number; cost: number; life: number; worn: number; status: 'use' | 'repair' | 'asked' | 'out'; seen?: number; seenBy?: RoleId; bill?: string; note?: string; out?: { at: number; price: number; to: string } }
export interface Dep { div: Div; month: string; amount: number; at: number; by: RoleId }
/* Everybody who can take days off. used is what was taken before this program. */
export interface Person { id: string; role?: RoleId; name: string; job: string; div: Div | 'central'; from: number; used: number }
export interface Leave { id: string; who: string; kind: string; from: string; to: string; days: number; note: string; at: number; by: RoleId; status: 'waiting' | 'yes' | 'no' | 'gone'; done?: number; doneBy?: RoleId; answer?: string }
/* A monthly tax report: prepared, agreed by a second person, then sent with the number the tax office gave. */
export type TaxKind = 'vat' | 'held' | 'wages' | 'pension'
export interface Filing { id: string; kind: TaxKind; div: Div; month: string; due: number; mark: string; by: RoleId; at: number; ok?: { by: RoleId; at: number }; back?: string; sent?: { by: RoleId; at: number; ref: string; tx?: string } }
export interface FileNote { id: string; key: string; ref: string; name: string; type: string; size: number; at: number; by: RoleId }
export interface Staff { id: string; name: string; job: string; div: Div; basic: number; transport: number; account: string; tin?: string; absent: number; overtime: number }
export interface PayRow { id: string; name: string; job: string; div: Div; basic: number; transport: number; overtime: number; absent: number; taxable: number; tax: number; pension: number; employer: number; net: number; off?: number }
export interface PayRun { id: string; month: string; status: 'waiting' | 'approved' | 'paid' | 'stopped' | 'returned'; rows: PayRow[]; reqId?: string; at: number }
export interface Invoice { id: string; div: Div; at: number; kind: 'invoice' | 'receipt' | 'credit'; to: string; what: string; net: number; vat: number; total: number; ref: string; status: 'waiting' | 'registered'; reg?: string; against?: string }
export interface BankLine { id: string; div: Div; at: number; text: string; ref: string; amount: number; status: 'matched' | 'open' | 'posted'; note?: string }
export interface Key { serial: string; role: RoleId; jwk: { kty: string; crv: string; x: string; y: string }; from: number; to: number; status: 'valid' | 'replaced' }

/* The daily work of the staff: papers typed in, petty cash, day workers, the site store, check ups and spa products. */
export type PaperKind = 'goods' | 'service' | 'wages'
export interface Paper { id: string; batch: string; div: Div; kind: PaperKind; doc: string; party: string; what: string; tin: boolean; tno?: string; acc: string; net: number; vat: number; wht: number; at: number; due: number; by: RoleId; status: 'entered' | 'returned' | 'posted' | 'paid'; note?: string; ok?: RoleId[] }
export interface Slip { id: string; at: number; loc: string; to: string; what: string; acc: string; amount: number; filed?: boolean }
/* Cash taken to the bank by a cashier. It counts only after the finance head has seen the bank slip. */
export interface Drop { id: string; at: number; loc: string; amount: number; ref: string; by: RoleId; status: 'sent' | 'seen' }
/* A call to somebody who owes money, with the day that was promised. */
export interface Call { id: string; at: number; div: Div; key: string; name: string; text: string; promise?: number; by: RoleId }
export interface Buy { id: string; div: Div; supply?: string; at: number; what: string; qty: number; unit: string; place: string; by: RoleId; quotes: { party: string; price: number }[]; pick?: number; why?: string; status: 'asked' | 'quoted' | 'boss' | 'agreed' | 'bought'; paper?: string }
export interface Plan { team: string; work: string; place: string; result?: 'done' | 'part' | 'no'; note?: string }
export interface Fault { id: string; at: number; what: string; place: string; by: RoleId; fixed?: number; how?: string }
export interface Round { id: string; at: number; sauna: number; steam: number; ok: string[] }
export interface Worker { id: string; name: string; trade: string; team: string; rate: number }
export interface Mark { d: 0 | 0.5 | 1; ot: number }
export interface Issue { id: string; at: number; sku: string; qty: number; kind: 'out' | 'count'; to: string; place: string }
export interface Checkup { id: string; member: string; at: number; weight: number; waist: number; push: number }
export interface Supply { id: string; name: string; unit: string; left: number; min: number }

/* Trading: from the proforma to the signed slip, and the cards of the warehouse. */
export interface QLine { sku: string; qty: number; price: number }
export interface Quote { id: string; at: number; by: RoleId; customer: string; phone: string; tin?: string; doc?: string; lines: QLine[]; disc: number; net: number; total: number; until: number; status: 'boss' | 'sent' | 'won' | 'lost'; ask?: RoleId; why?: string }
export interface Order { id: string; at: number; by: RoleId; quote: string; customer: string; phone: string; place: string; want: number; pay: 'Bank transfer' | 'Credit'; ref?: string; ok?: number; lines: (QLine & { got: number })[]; disc: number; total: number; billed: number; status: 'open' | 'done' | 'stopped'; why?: string; back?: { amount: number; paid?: number; ref?: string } }
export interface TripLine { sku: string; qty: number; lot?: string; got?: number; broken?: number; back?: number }
export interface Trip { id: string; order: string; at: number; lines: TripLine[]; status: 'picked' | 'road' | 'done'; truck?: string; driver?: string; sentAt?: number; gotAt?: number; receiver?: string; slip?: string; mix?: boolean }
/* Goods a customer brought back after the delivery: the keeper accepts them, the finance head makes the credit note. */
export interface Back { id: string; at: number; trip: string; order: string; customer: string; lines: { sku: string; qty: number }[]; total: number; why: string; status: 'in' | 'credited' }
export interface Lot { sku: string; lot: string; shade: string; cal: string; bin: string; qty: number }
export interface StockLine { at: number; sku: string; doc: string; text: string; qty: number; left: number; by: RoleId }
export interface Count { id: string; at: number; rows: { sku: string; sys?: number; got?: number }[]; status: 'asked' | 'counted' | 'closed'; done?: number; note?: string }

/* Set by the managers in the app, not in the code. */
export interface Control { disc: Partial<Record<RoleId, number>>; goals: Record<string, number>; add: Partial<Record<RoleId, string[]>>; cut: Partial<Record<RoleId, string[]>>; over: Record<string, number>; price: Record<string, number> }

/* What a visitor asked on the public website. */
export interface Lead { id: string; at: number; kind: 'quote' | 'home' | 'gym'; name: string; phone: string; note?: string; lines?: { sku: string; qty: number }[]; beds?: number; floor?: string; visit?: boolean; plan?: string; status: 'new' | 'done'; by?: RoleId; done?: number; answer?: string }

export interface State {
  v: number; day: string; now: number; seq: number
  reqs: Req[]; skus: Sku[]; moves: Move[]; interco: Interco[]; ships: Shipment[]
  sales: Sale[]; customers: Customer[]; cheques: Cheque[]; closes: Close[]
  boq: Boq[]; reports: Report[]; certs: Cert[]; units: Unit[]; structureFloor: number
  members: Member[]; bookings: Booking[]; classes: GymClass[]; checkins: { at: number; id: string; ok: boolean; why: string }[]
  tasks: Task[]; money: Money[]; log: Log[]
  history: Record<Div, number[]>; cash: Record<Div, number>
  standin: Partial<Record<RoleId, RoleId>>
  journal: Entry[]; staff: Staff[]; payruns: PayRun[]; invoices: Invoice[]; invoiceLine: boolean; feed: BankLine[]; keys: Key[]
  papers: Paper[]; slips: Slip[]; crew: Worker[]; marks: Record<string, Mark>; sheet: { at: number; days: number; amount: number } | null
  site: Record<string, number>; issues: Issue[]; coached: string[]; checkups: Checkup[]; supplies: Supply[]
  float: number; drops: Drop[]; calls: Call[]; buys: Buy[]; plan: Plan[]; safety: string[]; faults: Fault[]; rounds: Round[]
  quotes: Quote[]; orders: Order[]; trips: Trip[]; lots: Lot[]; card: StockLine[]; counts: Count[]; counted: Record<string, number>; leads: Lead[]; control: Control; receipts: Receipt[]; backs: Back[]
  assets: Asset[]; deps: Dep[]; people: Person[]; leaves: Leave[]; files: FileNote[]
  /* Tax numbers of our companies and of contractors, by name. */
  firms: Record<string, string>; filings: Filing[]
}
