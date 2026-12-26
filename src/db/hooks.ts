import {useLiveQuery} from 'dexie-react-hooks';
import {db,daysUntil,qty,type Batch,type Product,type Contact} from './db';

export type StockStatus = 'ok'|'low'|'expiring'|'expired'|'out';
export type ProductView = Product & {stock:number;nearestExpiry?:string;nearestDays?:number;status:StockStatus};
export type ExpiringBatch = {batch:Batch;product:Product;days:number};

const EXPIRY_WINDOW = 30;

export async function inventorySnapshot() {
  const [products,batches] = await Promise.all([db.products.toArray(),db.product_batches.toArray()]);
  const live = batches.filter(b=>b.quantity_remaining>0);
  const byId = new Map(products.map(p=>[p.id,p]));
  const views:ProductView[] = products.map(p=>{
    const bs = live.filter(b=>b.product_id===p.id).sort((a,b)=>a.expiry_date.localeCompare(b.expiry_date));
    const sellable = bs.filter(b=>daysUntil(b.expiry_date)>=0);
    const stock = qty(sellable.reduce((s,b)=>s+b.quantity_remaining,0));
    const nearestExpiry = bs[0]?.expiry_date, nearestDays = nearestExpiry?daysUntil(nearestExpiry):undefined;
    const status:StockStatus = stock<=0?'out':nearestDays!==undefined&&nearestDays<0?'expired':nearestDays!==undefined&&nearestDays<=7?'expiring':stock<=p.min_stock_alert?'low':'ok';
    return {...p,stock,nearestExpiry,nearestDays,status};
  });
  const expiring:ExpiringBatch[] = live.map(b=>({batch:b,product:byId.get(b.product_id)!,days:daysUntil(b.expiry_date)}))
    .filter(x=>x.product&&x.days<=EXPIRY_WINDOW).sort((a,b)=>a.days-b.days);
  const low = views.filter(v=>v.stock<=v.min_stock_alert);
  return {views,expiring,low};
}

export function useInventory() {
  return useLiveQuery(inventorySnapshot,[]);
}

export function useContacts(type:Contact['type']) {
  return useLiveQuery(()=>db.contacts.where('type').equals(type).toArray(),[type]);
}

export function useBadges() {
  return useLiveQuery(async()=>{
    const {expiring,low} = await inventorySnapshot();
    const debtors = await db.contacts.where('type').equals('customer').filter(c=>c.current_balance>0).count();
    return {inventory:expiring.filter(e=>e.days<=7).length+low.length,ledger:debtors};
  },[],{inventory:0,ledger:0});
}
