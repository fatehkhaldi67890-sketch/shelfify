import {useState} from 'react';
import {ScanBarcode} from 'lucide-react';
import Modal from '../components/Modal';
import Scanner from '../pos/Scanner';
import {beep} from '../pos/util';
import {qty} from '../db/db';
import {setStock} from '../db/stock';
import type {ProductView} from '../db/hooks';
import {dz,qtyText} from '../utils/format';
import {toast} from '../utils/toast';

export default function StocktakeModal({products,onClose}:{products:ProductView[];onClose:()=>void}) {
  const [id,setId] = useState(''), [real,setReal] = useState(''), [reason,setReason] = useState<'count'|'waste'|'expired'>('count');
  const [scan,setScan] = useState(false), [busy,setBusy] = useState(false);
  const p = products.find(x=>x.id===id);
  const n = Number(real.replace(',','.')), valid = real!==''&&n>=0;
  const diff = p&&valid?qty(n-p.stock):0;

  const save = async () => {
    if (!p||!valid) return;
    setBusy(true);
    try {
      const r = await setStock(p.id,n,reason);
      toast(r.difference===0?'الجرد مطابق':`سُجّل فرق ${qtyText(r.difference,p.unit_type)}${r.loss?` — خسارة ${dz(r.loss)}`:''}`);
      setId(''); setReal('');
    } catch (e) { toast((e as Error).message,'error') }
    finally { setBusy(false) }
  };

  if (scan) return <Scanner title="مسح منتج للجرد" onClose={()=>setScan(false)} onCode={c=>{const f=products.find(x=>x.barcode===c);
    if(f){beep();setId(f.id);setScan(false)}else toast(`لا يوجد منتج بالرمز ${c}`,'error')}}/>;

  return <Modal title="جرد الرف السريع" subtitle="أدخل العدد الفعلي على الرف لتسجيل العجز أو التالف" onClose={onClose}
    footer={<button className="btn-brand flex-1" disabled={!p||!valid||busy} onClick={save}>حفظ الجرد</button>}>
    <label className="label" htmlFor="st-p">المنتج</label>
    <div className="flex gap-2">
      <select id="st-p" className="field" value={id} onChange={e=>{setId(e.target.value);setReal('')}}>
        <option value="">— اختر المنتج —</option>{products.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>
      <button className="btn shrink-0 !px-3" aria-label="مسح الباركود" onClick={()=>setScan(true)}><ScanBarcode size={18}/></button>
    </div>
    {p&&<>
      <div className="tnum mt-3 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-card bg-canvas p-3"><p className="text-xs text-muted">في النظام</p><b className="text-lg">{qtyText(p.stock,p.unit_type)}</b></div>
        <div className={'rounded-card p-3 '+(diff<0?'bg-danger/10 text-danger':diff>0?'bg-action/10 text-action':'bg-canvas')}><p className="text-xs">الفرق</p><b className="text-lg">{diff>0?'+':''}{qtyText(diff,p.unit_type)}</b></div>
      </div>
      <label className="label mt-3" htmlFor="st-real">العدد الفعلي على الرف</label>
      <input id="st-real" autoFocus className="field tnum text-lg" inputMode="decimal" value={real} onChange={e=>setReal(e.target.value)}/>
      <fieldset className="mt-3"><legend className="label">سبب الفرق</legend>
        <div className="grid grid-cols-3 gap-2">{([['count','جرد عادي'],['waste','تالف / كسر'],['expired','منتهي الصلاحية']] as const).map(([k,l])=>
          <label key={k} className={'btn cursor-pointer text-xs '+(reason===k?'!border-brand text-brand-dark':'')}><input type="radio" name="reason" className="sr-only" checked={reason===k} onChange={()=>setReason(k)}/>{l}</label>)}</div>
      </fieldset>
    </>}
  </Modal>;
}
