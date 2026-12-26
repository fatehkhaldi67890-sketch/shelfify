import Dexie, {type EntityTable} from 'dexie';

export type Sync = {updated_at:number; sync_status:'synced'|'pending'};
export type Method = 'cash'|'card_tpe'|'mobile_transfer'|'credit';
export type Contact = Sync & {id:string;name:string;phone:string;type:'customer'|'supplier';current_balance:number;created_at:number};
export type Product = Sync & {id:string;barcode:string;name:string;category:string;sell_price:number;unit_type:'piece'|'weight'|'box';min_stock_alert:number;created_at:number;old_price?:number};
export type Batch = Sync & {id:string;product_id:string;supplier_id:string|null;buy_price:number;quantity_remaining:number;expiry_date:string;received_at:number};
export type Sale = Sync & {id:string;invoice_number:string;customer_id:string|null;total_amount:number;paid_amount:number;remaining_debt:number;created_at:number};
export type SaleItem = Sync & {id:string;sale_id:string;product_id:string;batch_id:string;quantity:number;unit_price:number;buy_price_at_sale:number};
export type SalePayment = Sync & {id:string;sale_id:string;method:Method;amount:number;reference_note:string;created_at:number};
export type DebtTx = Sync & {id:string;contact_id:string;reference_id:string|null;transaction_type:'debt_add'|'payment';amount:number;payment_method:Method|null;note:string;created_at:number};
export type StockCount = Sync & {id:string;product_id:string;difference:number;loss:number;reason:'count'|'expired'|'waste';created_at:number};
export type CashClosure = Sync & {
  id:string;opened_at:number;created_at:number;invoices:number;total_sales:number;
  cash_sales:number;card_total:number;mobile_total:number;credit_total:number;debt_collected_cash:number;
  opening_float:number;expected_cash:number;counted_cash:number;difference:number;net_profit:number;
};

export const db = new Dexie('shelfify_pos') as Dexie & {
  contacts:EntityTable<Contact,'id'>; products:EntityTable<Product,'id'>; product_batches:EntityTable<Batch,'id'>;
  sales:EntityTable<Sale,'id'>; sale_items:EntityTable<SaleItem,'id'>; sale_payments:EntityTable<SalePayment,'id'>;
  debt_transactions:EntityTable<DebtTx,'id'>; stock_counts:EntityTable<StockCount,'id'>; cash_closures:EntityTable<CashClosure,'id'>;
};
db.version(1).stores({
  contacts:'id,type,name,sync_status',
  products:'id,&barcode,name,category,sync_status',
  product_batches:'id,product_id,supplier_id,expiry_date,[product_id+expiry_date],sync_status',
  sales:'id,&invoice_number,customer_id,created_at,sync_status',
  sale_items:'id,sale_id,product_id,sync_status',
  sale_payments:'id,sale_id,method,created_at,sync_status',
  debt_transactions:'id,contact_id,created_at,sync_status',
  stock_counts:'id,product_id,created_at,sync_status',
  cash_closures:'id,created_at,sync_status',
});

export const uid = () => Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
export const row = () => ({id:uid(), updated_at:Date.now(), sync_status:'pending' as const});
export const touch = () => ({updated_at:Date.now(), sync_status:'pending' as const});
export const money = (n:number) => Math.round(n*100)/100;
export const qty = (n:number) => Math.round(n*1000)/1000;
export const dateKey = (t:number|Date) => new Date(t).toLocaleDateString('en-CA');
export const today = () => dateKey(Date.now());
export const startOfDay = (t=Date.now()) => {const d=new Date(t);d.setHours(0,0,0,0);return d.getTime()};
export const daysUntil = (iso:string) => Math.round((Date.parse(iso)-Date.parse(today()))/864e5);
