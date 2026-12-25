import {useEffect,useState,type ReactNode} from 'react';
import {db,type Method} from '../db/db';
import {dz} from './util';
import type {Done} from './Checkout';
const label:Record<Method,string>={cash:'نقدي',card_tpe:'بطاقة TPE',mobile_transfer:'بريدي موب',credit:'دين'};
const Row=({a,b}:{a:ReactNode;b:ReactNode})=><div className="flex justify-between gap-2"><span>{a}</span><b>{b}</b></div>;
async function load(id:string){
  const sale=(await db.sales.get(id))!;
  const items=await db.sale_items.where('sale_id').equals(id).toArray();
  const pays=await db.sale_payments.where('sale_id').equals(id).toArray();
  const customer=sale.customer_id?await db.contacts.get(sale.customer_id):undefined;
  const lines=new Map<string,{name:string;q:number;sum:number}>();
  for(const i of items){const l=lines.get(i.product_id)??{name:(await db.products.get(i.product_id))?.name??'',q:0,sum:0};l.q=+(l.q+i.quantity).toFixed(3);l.sum+=i.quantity*i.unit_price;lines.set(i.product_id,l)}
  return {sale,pays,customer,lines:[...lines.values()]};
}
export default function Receipt({done,onClose}:{done:Done;onClose:()=>void}){
  const [d,setD]=useState<Awaited<ReturnType<typeof load>>>();
  useEffect(()=>{load(done.saleId).then(setD)},[done]);
  if(!d) return null;
  return <div className="sheet"><div id="receipt" className="mx-auto max-w-[80mm] bg-white p-3 text-xs text-black">
    <div className="text-center"><img src="/logo.svg" alt="" className="mx-auto h-10"/><b>Shelfify</b><br/>{d.sale.invoice_number}<br/>{new Date(d.sale.created_at).toLocaleString('ar-DZ')}</div><hr/>
    {d.lines.map((l,i)=><Row key={i} a={`${l.name} × ${l.q}`} b={dz(l.sum)}/>)}<hr/>
    <Row a="الإجمالي" b={dz(d.sale.total_amount)}/>
    {d.pays.map(p=><Row key={p.id} a={label[p.method]+(p.reference_note?` (${p.reference_note})`:'')} b={dz(p.amount)}/>)}
    {done.change>0&&<><Row a="المستلم نقداً" b={dz(done.tendered)}/><Row a="الباقي" b={dz(done.change)}/></>}
    {d.customer&&<><Row a="الزبون" b={d.customer.name}/><Row a="الرصيد الإجمالي" b={dz(d.customer.current_balance)}/></>}
  </div><div className="mx-auto mt-3 flex max-w-[80mm] gap-2"><button className="btn flex-1" onClick={()=>window.print()}>طباعة / PDF</button><button className="btn-go flex-1" onClick={onClose}>بيع جديد</button></div></div>;
}
