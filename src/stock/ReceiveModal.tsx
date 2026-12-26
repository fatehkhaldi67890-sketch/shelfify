import {useState} from 'react';
import Modal from '../components/Modal';
import {useContacts,type ProductView} from '../db/hooks';
import {receive} from '../db/stock';
import type {Product} from '../db/db';
import {dz} from '../utils/format';
import {toast} from '../utils/toast';

const cats = ['مواد غذائية','مشروبات','ألبان','خضر وفواكه','تنظيف','مخبوزات'];

export default function ReceiveModal({products,onClose}:{products:ProductView[];onClose:()=>void}) {
  const suppliers = useContacts('supplier');
  const [pid,setPid] = useState(''), [f,setF] = useState({name:'',barcode:'',category:cats[0],unit:'piece' as Product['unit_type'],sell:'',min:'5',qty:'',buy:'',expiry:''});
  const [sup,setSup] = useState(''), [credit,setCredit] = useState(false), [busy,setBusy] = useState(false);
  const set = (k:keyof typeof f) => (e:{target:{value:string}}) => setF({...f,[k]:e.target.value});
  const isNew = pid==='new';

  const save = async () => {
    setBusy(true);
    try {
      const t = await receive([{product_id:isNew?'':pid,quantity:Number(f.qty),buy_price:Number(f.buy),expiry_date:f.expiry,
        create:isNew?{name:f.name.trim(),barcode:f.barcode.trim(),category:f.category,unit_type:f.unit,sell_price:Number(f.sell),min_stock_alert:Number(f.min)||0}:undefined}],sup||null,credit);
      toast(`استُلمت الدفعة بقيمة ${dz(t)}`); onClose();
    } catch (e) { toast((e as Error).message,'error'); setBusy(false) }
  };

  return <Modal title="استلام بضاعة / منتج جديد" onClose={onClose} footer={<button className="btn-brand flex-1" disabled={!pid||busy} onClick={save}>حفظ الدفعة</button>}>
    <div className="grid gap-3">
      <div><label className="label" htmlFor="rc-p">المنتج</label>
        <select id="rc-p" className="field" value={pid} onChange={e=>setPid(e.target.value)}>
          <option value="">— اختر —</option><option value="new">+ منتج جديد</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
      {isNew&&<div className="grid grid-cols-2 gap-2 rounded-card bg-canvas p-3">
        <div className="col-span-2"><label className="label" htmlFor="rc-n">اسم المنتج</label><input id="rc-n" className="field" value={f.name} onChange={set('name')}/></div>
        <div><label className="label" htmlFor="rc-b">الباركود</label><input id="rc-b" dir="ltr" className="field tnum" value={f.barcode} onChange={set('barcode')}/></div>
        <div><label className="label" htmlFor="rc-c">الصنف</label><select id="rc-c" className="field" value={f.category} onChange={set('category')}>{cats.map(c=><option key={c}>{c}</option>)}</select></div>
        <div><label className="label" htmlFor="rc-u">الوحدة</label><select id="rc-u" className="field" value={f.unit} onChange={set('unit')}><option value="piece">قطعة</option><option value="weight">كغ (وزن)</option><option value="box">علبة</option></select></div>
        <div><label className="label" htmlFor="rc-s">سعر البيع (دج)</label><input id="rc-s" className="field tnum" inputMode="decimal" value={f.sell} onChange={set('sell')}/></div>
        <div><label className="label" htmlFor="rc-m">حد التنبيه</label><input id="rc-m" className="field tnum" inputMode="decimal" value={f.min} onChange={set('min')}/></div>
      </div>}
      <div className="grid grid-cols-3 gap-2">
        <div><label className="label" htmlFor="rc-q">الكمية</label><input id="rc-q" className="field tnum" inputMode="decimal" value={f.qty} onChange={set('qty')}/></div>
        <div><label className="label" htmlFor="rc-bp">سعر الشراء</label><input id="rc-bp" className="field tnum" inputMode="decimal" value={f.buy} onChange={set('buy')}/></div>
        <div><label className="label" htmlFor="rc-e">الصلاحية</label><input id="rc-e" type="date" className="field" value={f.expiry} onChange={set('expiry')}/></div>
      </div>
      <div><label className="label" htmlFor="rc-sup">المورد</label>
        <select id="rc-sup" className="field" value={sup} onChange={e=>setSup(e.target.value)}><option value="">— بدون —</option>{suppliers?.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
      <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-4 w-4 accent-brand" checked={credit} onChange={e=>setCredit(e.target.checked)}/>بالآجل (يُضاف لمستحقات المورد)</label>
    </div>
  </Modal>;
}
