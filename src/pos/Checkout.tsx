import {useState} from 'react';
import {Banknote,CreditCard,Smartphone,NotebookPen,UserRound} from 'lucide-react';
import Modal from '../components/Modal';
import {money} from '../db/db';
import {useContacts} from '../db/hooks';
import type {Payment} from '../db/sales';
import {dz} from '../utils/format';

type Amounts = {cash:string;card_tpe:string;mobile_transfer:string};
const n = (s:string) => { const v = Number(s.replace(',','.')); return v>0?money(v):0 };

export default function Checkout({total,busy,onConfirm,onClose}:{total:number;busy:boolean;onConfirm:(p:Payment[],customerId:string|null)=>void;onClose:()=>void}) {
  const customers = useContacts('customer');
  const [a,setA] = useState<Amounts>({cash:String(total),card_tpe:'',mobile_transfer:''});
  const [refs,setRefs] = useState({card_tpe:'',mobile_transfer:''});
  const [customerId,setCustomerId] = useState('');
  const card = n(a.card_tpe), mobile = n(a.mobile_transfer), cashGiven = n(a.cash);
  const nonCash = money(card+mobile), overNonCash = nonCash>total;
  const cashApplied = Math.max(0,Math.min(cashGiven,money(total-nonCash)));
  const change = money(cashGiven-cashApplied), debt = Math.max(0,money(total-nonCash-cashApplied));
  const customer = customers?.find(c=>c.id===customerId);
  const ok = !overNonCash && (debt===0 || !!customer) && !busy;

  const preset = (k:keyof Amounts|'credit') => setA({cash:'',card_tpe:'',mobile_transfer:'',...(k==='credit'?{}:{[k]:String(total)})});
  const rows:{k:keyof Amounts;label:string;icon:typeof Banknote;hint?:string}[] = [
    {k:'cash',label:'نقدي',icon:Banknote},
    {k:'card_tpe',label:'بطاقة بنكية TPE (CIB / الذهبية)',icon:CreditCard},
    {k:'mobile_transfer',label:'تحويل بريدي موب (QR)',icon:Smartphone},
  ];
  const confirm = () => {
    const pays:Payment[] = [];
    if (cashApplied>0) pays.push({method:'cash',amount:cashApplied});
    if (card>0) pays.push({method:'card_tpe',amount:card,reference_note:refs.card_tpe});
    if (mobile>0) pays.push({method:'mobile_transfer',amount:mobile,reference_note:refs.mobile_transfer});
    onConfirm(pays,customer?.id??null);
  };

  return <Modal title="الدفع" subtitle="يمكن تقسيم الفاتورة على عدة طرق دفع" onClose={onClose}
    footer={<button className="btn-go min-h-12 flex-1 text-base" disabled={!ok} onClick={confirm}>{busy?'جارٍ الحفظ…':<>تأكيد البيع <span className="tnum">{dz(total)}</span></>}</button>}>
    <div className="rounded-card bg-canvas p-4 text-center">
      <p className="text-xs font-semibold text-muted">المبلغ المستحق</p>
      <p className="tnum text-3xl font-bold text-ink">{dz(total)}</p>
    </div>
    <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
      {([['cash','نقداً بالكامل'],['card_tpe','بطاقة بالكامل'],['mobile_transfer','بريدي موب بالكامل'],['credit','آجل بالكامل']] as const).map(([k,l])=>
        <button key={k} className="btn shrink-0 !min-h-9 text-xs" onClick={()=>preset(k)}>{l}</button>)}
    </div>
    <div className="mt-3 flex flex-col gap-3">
      {rows.map(r=><div key={r.k} className="rounded-card border border-line p-3">
        <label htmlFor={'pay-'+r.k} className="mb-2 flex items-center gap-2 text-sm font-semibold"><r.icon size={18} className="text-brand" aria-hidden/>{r.label}</label>
        <div className="flex gap-2">
          <input id={'pay-'+r.k} className="field tnum" inputMode="decimal" placeholder="0" value={a[r.k]} onChange={e=>setA({...a,[r.k]:e.target.value})}/>
          {r.k!=='cash'&&n(a[r.k])>0&&<input aria-label={`مرجع العملية — ${r.label}`} className="field" placeholder="رقم العملية (اختياري)" value={refs[r.k]} onChange={e=>setRefs({...refs,[r.k]:e.target.value})}/>}
        </div>
      </div>)}
    </div>

    <dl className="tnum mt-4 flex flex-col gap-1 text-sm">
      {change>0&&<div className="flex justify-between font-bold text-action"><dt>الباقي للزبون</dt><dd>{dz(change)}</dd></div>}
      <div className={'flex justify-between font-bold '+(debt>0?'text-danger':'text-muted')}><dt className="flex items-center gap-1"><NotebookPen size={16} aria-hidden/>آجل / كريدي</dt><dd>{dz(debt)}</dd></div>
    </dl>
    {overNonCash&&<p className="mt-2 text-sm font-semibold text-danger">مجموع البطاقة والتحويل أكبر من الفاتورة</p>}
    {debt>0&&<div className="mt-3">
      <label className="label" htmlFor="cust"><UserRound size={12} className="inline" aria-hidden/> الزبون صاحب الدين (إجباري)</label>
      <select id="cust" className="field" value={customerId} onChange={e=>setCustomerId(e.target.value)}>
        <option value="">— اختر الزبون —</option>
        {customers?.map(c=><option key={c.id} value={c.id}>{c.name} — الرصيد {dz(c.current_balance)}</option>)}
      </select>
      {customer&&<p className="tnum mt-1 text-xs text-muted">الرصيد بعد البيع: <b className="text-danger">{dz(customer.current_balance+debt)}</b></p>}
    </div>}
  </Modal>;
}
