import {useEffect,useState} from 'react';
import {db,money,type Contact} from '../db/db';
import {createSale,type CartLine,type Payment} from '../db/sales';
import {dz} from './util';
export type Done={saleId:string;tendered:number;change:number};
export default function Checkout({cart,total,onDone,onBack}:{cart:CartLine[];total:number;onDone:(d:Done)=>void;onBack:()=>void}){
  const [cash,setCash]=useState(String(total)),[card,setCard]=useState(''),[mob,setMob]=useState(''),[refCard,setRefCard]=useState(''),[refMob,setRefMob]=useState('');
  const [customers,setCustomers]=useState<Contact[]>([]),[cid,setCid]=useState(''),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{db.contacts.where('type').equals('customer').toArray().then(setCustomers)},[]);
  const n=(s:string)=>money(Math.max(0,Number(s)||0));
  const c=n(card),m=n(mob),net=Math.max(0,Math.min(n(cash),money(total-c-m))),change=money(n(cash)-net),debt=money(total-c-m-net);
  const problem=money(c+m)>total?'البطاقة والتحويل أكبر من الفاتورة':debt>0&&!cid?'اختر زبوناً للمتبقي':'';
  async function pay(){setBusy(true);
    const payments:Payment[]=[{method:'cash',amount:net},{method:'card_tpe',amount:c,reference_note:refCard},{method:'mobile_transfer',amount:m,reference_note:refMob}];
    try{const s=await createSale(cart,payments,cid||null);onDone({saleId:s.id,tendered:n(cash),change})}
    catch(e){setErr((e as Error).message);setBusy(false)}}
  const field=(label:string,v:string,set:(s:string)=>void,num=true)=><label className="mb-2 block">{label}<input className="field" inputMode={num?'decimal':'text'} type={num?'number':'text'} min="0" value={v} onChange={e=>set(e.target.value)}/></label>;
  return <div className="sheet"><div className="mx-auto max-w-md">
    <h2 className="mb-3 text-2xl font-bold">المطلوب {dz(total)}</h2>
    {field('نقدي مستلم',cash,setCash)}{field('بطاقة TPE',card,setCard)}{c>0&&field('مرجع البطاقة (اختياري)',refCard,setRefCard,false)}
    {field('بريدي موب',mob,setMob)}{m>0&&field('مرجع التحويل (اختياري)',refMob,setRefMob,false)}
    <label className="mb-2 block">الزبون<select className="field" value={cid} onChange={e=>setCid(e.target.value)}><option value="">بدون</option>{customers.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
    <p>الباقي للزبون: <b>{dz(change)}</b></p><p>المتبقي كدين: <b>{dz(Math.max(0,debt))}</b></p>
    <p className="text-danger">{problem||err}</p>
    <div className="mt-3 flex gap-2"><button className="btn" onClick={onBack}>رجوع</button><button className="btn-go flex-1" disabled={busy||!!problem} onClick={pay}>تأكيد الدفع</button></div>
  </div></div>;
}
