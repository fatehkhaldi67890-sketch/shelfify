import {useState} from 'react';
import {Camera,Sparkles,TrendingUp,FileCheck2} from 'lucide-react';
import Modal from '../components/Modal';
import {db} from '../db/db';
import {useContacts} from '../db/hooks';
import {receive,type ReceiveLine} from '../db/stock';
import {parseWithGemini,parseDemo,matchProduct} from '../utils/ocr';
import {useSettings} from '../utils/settings';
import {dz,num} from '../utils/format';
import {toast} from '../utils/toast';

type Row = {name:string;product_id:string;quantity:number;buy_price:number;expiry_date:string;prev?:number;sell:number;category:string;unit:'piece'|'weight'|'box'};

export default function OcrModal({onClose}:{onClose:()=>void}) {
  const suppliers = useContacts('supplier');
  const {gemini_api_key} = useSettings();
  const [rows,setRows] = useState<Row[]|null>(null), [supplierId,setSupplierId] = useState(''), [onCredit,setOnCredit] = useState(true);
  const [busy,setBusy] = useState(''), [preview,setPreview] = useState(''), [source,setSource] = useState('');

  const build = async (file:File|null) => {
    setBusy(file&&gemini_api_key?'يقرأ Gemini الفاتورة…':'جارٍ تحليل الفاتورة…');
    try {
      const products = await db.products.toArray(), batches = await db.product_batches.toArray();
      const last = new Map<string,number>();
      for (const b of batches.sort((a,b)=>a.received_at-b.received_at)) last.set(b.product_id,b.buy_price);
      const sup = suppliers ?? [];
      const inv = file&&gemini_api_key ? await parseWithGemini(file,gemini_api_key) : parseDemo(products,sup,last);
      setSource(file&&gemini_api_key?'Gemini 2.5 Flash':'المحلل التجريبي');
      const s = sup.find(x=>x.name.includes(inv.supplier_name)||inv.supplier_name.includes(x.name.split(' ')[0]));
      setSupplierId(s?.id??sup[0]?.id??'');
      setRows(inv.items.map(i=>{const p=matchProduct(i.name,products);
        return {name:i.name,product_id:p?.id??'',quantity:i.quantity,buy_price:i.buy_price,expiry_date:i.expiry_date,prev:p?last.get(p.id):undefined,sell:p?.sell_price??Math.ceil(i.buy_price*1.2/5)*5,category:p?.category??'مواد غذائية',unit:p?.unit_type??'piece'}}));
    } catch (e) { toast((e as Error).message,'error') }
    finally { setBusy('') }
  };
  const onFile = (f?:File) => { if (!f) return; setPreview(URL.createObjectURL(f)); build(f) };

  const update = (i:number,patch:Partial<Row>) => setRows(r=>r!.map((x,j)=>j===i?{...x,...patch}:x));
  const total = rows?.reduce((s,r)=>s+r.quantity*r.buy_price,0) ?? 0;
  const hikes = rows?.filter(r=>r.prev&&r.buy_price>=r.prev*1.1) ?? [];

  const post = async () => {
    if (!rows) return;
    setBusy('جارٍ الإدخال…');
    try {
      const lines:ReceiveLine[] = rows.map(r=>({product_id:r.product_id,quantity:r.quantity,buy_price:r.buy_price,expiry_date:r.expiry_date,
        create:r.product_id?undefined:{name:r.name,barcode:'',category:r.category,unit_type:r.unit,sell_price:r.sell,min_stock_alert:5}}));
      const t = await receive(lines,supplierId||null,onCredit,'فاتورة مورد (رادار الفواتير)');
      toast(`أُدخلت ${rows.length} دفعات بقيمة ${dz(t)}`); onClose();
    } catch (e) { toast((e as Error).message,'error'); setBusy('') }
  };

  return <Modal wide title="رادار فواتير الموردين" subtitle={gemini_api_key?'قراءة ذكية عبر Gemini 2.5 Flash':'وضع تجريبي — أضف مفتاح Gemini من الإعدادات للقراءة الحقيقية'} onClose={onClose}
    footer={rows&&<button className="btn-go flex-1" disabled={!!busy||!rows.length} onClick={post}><FileCheck2 size={18} aria-hidden/>إدخال الدفعات للمخزون <span className="tnum">{dz(total)}</span></button>}>
    {!rows?<div className="flex flex-col gap-3">
      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-line bg-canvas p-8 text-center hover:border-brand">
        {preview?<img src={preview} alt="صورة الفاتورة" className="max-h-48 rounded-card"/>:<Camera size={32} className="text-brand" aria-hidden/>}
        <b>{busy||'التقط أو ارفع صورة الفاتورة'}</b>
        <span className="text-xs text-muted">JPG / PNG — تُستخرج الأصناف والأسعار وتواريخ الصلاحية</span>
        <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={!!busy} onChange={e=>onFile(e.target.files?.[0])}/>
      </label>
      <button className="btn" disabled={!!busy} onClick={()=>build(null)}><Sparkles size={16} aria-hidden/>تجربة بفاتورة نموذجية</button>
    </div>:<div className="flex flex-col gap-3">
      <p className="text-xs text-muted">المصدر: {source}. راجع القيم قبل الإدخال.</p>
      {hikes.length>0&&<div role="alert" className="flex gap-2 rounded-card border border-danger bg-danger/10 p-3 text-sm text-danger">
        <TrendingUp size={18} className="shrink-0" aria-hidden/>
        <div><b>تنبيه ارتفاع الأسعار (10% أو أكثر)</b>
          <ul className="tnum mt-1">{hikes.map(h=><li key={h.name}>{h.name}: {dz(h.prev!)} ← {dz(h.buy_price)} (+{num((h.buy_price/h.prev!-1)*100,1)}%)</li>)}</ul></div>
      </div>}
      <div className="grid gap-2 sm:grid-cols-2">
        <div><label className="label" htmlFor="ocr-sup">المورد</label>
          <select id="ocr-sup" className="field" value={supplierId} onChange={e=>setSupplierId(e.target.value)}>
            <option value="">— بدون مورد —</option>{suppliers?.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
        <label className="flex items-center gap-2 self-end rounded-card border border-line px-3 py-2.5 text-sm font-semibold">
          <input type="checkbox" checked={onCredit} onChange={e=>setOnCredit(e.target.checked)} className="h-4 w-4 accent-brand"/>إضافة المبلغ لمستحقات المورد</label>
      </div>
      <div className="overflow-x-auto rounded-card border border-line">
        <table className="tnum w-full min-w-[560px] text-sm">
          <thead className="bg-canvas text-xs text-muted"><tr><th className="p-2 text-right">الصنف</th><th className="p-2">الكمية</th><th className="p-2">سعر الشراء</th><th className="p-2">الصلاحية</th></tr></thead>
          <tbody className="divide-y divide-line">{rows.map((r,i)=>{const hike=r.prev&&r.buy_price>=r.prev*1.1;return <tr key={i} className={hike?'bg-danger/5':''}>
            <td className="p-2"><b>{r.name}</b><span className={'block text-xs '+(r.product_id?'text-muted':'text-brand')}>{r.product_id?`السابق: ${r.prev?dz(r.prev):'—'}`:`منتج جديد — سعر البيع ${dz(r.sell)}`}</span></td>
            <td className="p-2"><input aria-label={`كمية ${r.name}`} className="field !min-h-9 w-20" inputMode="decimal" value={r.quantity} onChange={e=>update(i,{quantity:Number(e.target.value)||0})}/></td>
            <td className="p-2"><input aria-label={`سعر شراء ${r.name}`} className={'field !min-h-9 w-24 '+(hike?'!border-danger text-danger':'')} inputMode="decimal" value={r.buy_price} onChange={e=>update(i,{buy_price:Number(e.target.value)||0})}/></td>
            <td className="p-2"><input aria-label={`صلاحية ${r.name}`} type="date" className="field !min-h-9" value={r.expiry_date} onChange={e=>update(i,{expiry_date:e.target.value})}/></td>
          </tr>})}</tbody>
        </table>
      </div>
      <button className="btn-ghost self-start text-sm" onClick={()=>{setRows(null);setPreview('')}}>مسح فاتورة أخرى</button>
    </div>}
  </Modal>;
}
