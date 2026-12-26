import {useEffect,useRef,useState} from 'react';
import {AlarmClock,PackageMinus,ClipboardCheck,ScanText,Send,MessageCircle,Percent,Undo2,Trash2,PackagePlus,Search} from 'lucide-react';
import {useInventory,useContacts,type ProductView} from '../db/hooks';
import {db,touch,money} from '../db/db';
import {setStock} from '../db/stock';
import {dz,qtyText,dateOnly,openWhatsApp} from '../utils/format';
import {sendTelegram,stockReport} from '../utils/telegram';
import {toStockLines,toExpiryLines} from '../utils/alerts';
import {toast} from '../utils/toast';
import StocktakeModal from './StocktakeModal';
import OcrModal from './OcrModal';
import ReceiveModal from './ReceiveModal';

export type InventoryIntent = 'ocr'|'expiry'|'low'|null;

function countdown(days:number) {
  if (days<0) return {text:`منتهي منذ ${-days} يوم`,cls:'bg-danger text-surface'};
  if (days===0) return {text:'ينتهي اليوم',cls:'bg-danger text-surface'};
  if (days<=7) return {text:`${days} أيام`,cls:'bg-warn text-ink'};
  return {text:`${days} يوم`,cls:'bg-canvas text-muted'};
}

async function toggleClearance(p:ProductView) {
  if (p.old_price) await db.products.update(p.id,{sell_price:p.old_price,old_price:undefined,...touch()});
  else await db.products.update(p.id,{old_price:p.sell_price,sell_price:money(Math.round(p.sell_price*0.7/5)*5),...touch()});
  toast(p.old_price?`أُلغي الخصم على ${p.name}`:`طُبّق خصم 30% على ${p.name}`);
}

export default function Inventory({intent,onIntentDone}:{intent:InventoryIntent;onIntentDone:()=>void}) {
  const inv = useInventory(), suppliers = useContacts('supplier');
  const [modal,setModal] = useState<null|'count'|'ocr'|'receive'>(null), [sending,setSending] = useState(false), [q,setQ] = useState('');
  const expiryRef = useRef<HTMLElement>(null), lowRef = useRef<HTMLElement>(null);

  useEffect(()=>{
    if (!intent) return;
    if (intent==='ocr') setModal('ocr');
    else (intent==='expiry'?expiryRef:lowRef).current?.scrollIntoView({behavior:'smooth',block:'start'});
    onIntentDone();
  },[intent,onIntentDone]);

  if (!inv) return <p className="py-10 text-center text-muted">جارٍ التحميل…</p>;
  const {views,expiring,low} = inv;
  const byId = new Map(views.map(v=>[v.id,v]));

  const sendReport = async (kind:'all'|'expiry') => {
    setSending(true);
    const r = await sendTelegram(stockReport(kind==='all'?toStockLines(low):[],toExpiryLines(expiring)));
    setSending(false);
    toast(r.ok?(r.queued?'لا يوجد اتصال — التقرير في طابور الإرسال':'أُرسل التقرير إلى تيليغرام'):r.error,r.ok?(r.queued?'info':'ok'):'error');
  };
  const orderWhatsApp = (supplierId:string) => {
    const s = suppliers?.find(x=>x.id===supplierId);
    const text = ['السلام عليكم،','نرجو تجهيز الطلبية التالية:','',...low.map(p=>`• ${p.name}: ${qtyText(Math.max(p.min_stock_alert*2-p.stock,p.min_stock_alert),p.unit_type)}`),'','شكراً — Shelfify'].join('\n');
    if (s?.phone) openWhatsApp(s.phone,text); else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`,'_blank','noopener');
  };
  const writeOff = async (productId:string,batchId:string,name:string) => {
    try { const r = await setStock(productId,0,'expired',batchId); toast(`شُطبت دفعة ${name} — خسارة ${dz(r.loss)}`) }
    catch (e) { toast((e as Error).message,'error') }
  };
  const list = views.filter(v=>!q||v.name.includes(q.trim())||v.barcode.includes(q.trim())).sort((a,b)=>a.name.localeCompare(b.name,'ar'));

  return <div className="flex flex-col gap-4 pb-[calc(var(--nav-h)+24px)] md:pb-6">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <div><h1 className="text-xl font-bold">المخزون ورادار الصلاحية</h1><p className="text-sm text-muted">البيع يتم تلقائياً بنظام FEFO — الأقرب انتهاءً يخرج أولاً</p></div>
      <div className="flex flex-wrap gap-2">
        <button className="btn" onClick={()=>setModal('count')}><ClipboardCheck size={18} aria-hidden/>جرد الرف السريع</button>
        <button className="btn" onClick={()=>setModal('receive')}><PackagePlus size={18} aria-hidden/>استلام بضاعة</button>
        <button className="btn-brand" onClick={()=>setModal('ocr')}><ScanText size={18} aria-hidden/>رادار فواتير الموردين</button>
      </div>
    </header>

    <button className="btn-brand w-full sm:w-auto sm:self-start" disabled={sending} onClick={()=>sendReport('all')}><Send size={16} aria-hidden/>إرسال تنبيهات المخزون إلى تيليغرام</button>

    <section ref={expiryRef} className="card scroll-mt-4" aria-labelledby="exp-h">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-4">
        <h2 id="exp-h" className="flex items-center gap-2 font-bold"><AlarmClock size={20} className="text-warn" aria-hidden/>تنبيهات الصلاحية (FEFO) <span className="pill tnum bg-warn/15 text-ink">{expiring.length}</span></h2>
        <button className="btn !min-h-9 text-xs" disabled={sending||!expiring.length} onClick={()=>sendReport('expiry')}><Send size={14} aria-hidden/>إرسال تقرير الصلاحية لتيليغرام</button>
      </div>
      {!expiring.length?<p className="p-6 text-center text-sm text-muted">لا توجد دفعات تنتهي خلال 30 يوماً</p>:
      <ul className="divide-y divide-line">{expiring.map(({batch:b,product:p,days})=>{const c=countdown(days),v=byId.get(p.id)!;return <li key={b.id} className="flex flex-wrap items-center gap-3 p-4">
        <span className={'pill tnum shrink-0 '+c.cls}>{c.text}</span>
        <div className="min-w-0 flex-1"><p className="font-semibold">{p.name}</p>
          <p className="tnum text-xs text-muted">{qtyText(b.quantity_remaining,p.unit_type)} — ينتهي {dateOnly(b.expiry_date)} — شراء {dz(b.buy_price)}</p></div>
        <div className="flex w-full gap-2 sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-none">
          {days<0?<button className="btn-danger !min-h-9 text-xs" onClick={()=>writeOff(p.id,b.id,p.name)}><Trash2 size={14} aria-hidden/>شطب كتالف</button>
          :<button className={(v.old_price?'btn':'btn-go')+' !min-h-9 text-xs'} onClick={()=>toggleClearance(v)}>
            {v.old_price?<><Undo2 size={14} aria-hidden/>إلغاء الخصم</>:<><Percent size={14} aria-hidden/>تطبيق خصم تصفية 30%</>}</button>}
        </div>
      </li>})}</ul>}
    </section>

    <section ref={lowRef} className="card scroll-mt-4" aria-labelledby="low-h">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-4">
        <h2 id="low-h" className="flex items-center gap-2 font-bold"><PackageMinus size={20} className="text-danger" aria-hidden/>النواقص <span className="pill tnum bg-danger/10 text-danger">{low.length}</span></h2>
        {low.length>0&&<div className="flex gap-2">
          <label htmlFor="ord-sup" className="sr-only">المورد</label>
          <select id="ord-sup" className="field !min-h-9 !py-1 text-xs" defaultValue="" onChange={e=>{if(e.target.value)orderWhatsApp(e.target.value);e.target.value=''}}>
            <option value="" disabled>طلب نواقص عبر واتساب…</option>{suppliers?.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <button className="btn-go !min-h-9 text-xs" onClick={()=>orderWhatsApp(suppliers?.[0]?.id??'')}><MessageCircle size={14} aria-hidden/>طلب نواقص عبر واتساب</button>
        </div>}
      </div>
      {!low.length?<p className="p-6 text-center text-sm text-muted">كل المنتجات فوق حد التنبيه</p>:
      <ul className="divide-y divide-line">{low.map(p=><li key={p.id} className="flex items-center gap-3 p-4">
        <div className="min-w-0 flex-1"><p className="font-semibold">{p.name}</p><p className="tnum text-xs text-muted">الحد الأدنى {qtyText(p.min_stock_alert,p.unit_type)}</p></div>
        <b className={'tnum '+(p.stock<=0?'text-danger':'text-warn')}>{qtyText(p.stock,p.unit_type)}</b>
      </li>)}</ul>}
    </section>

    <section className="card" aria-labelledby="all-h">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-4">
        <h2 id="all-h" className="font-bold">كل المنتجات <span className="tnum text-sm font-normal text-muted">({views.length})</span></h2>
        <div className="relative"><Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden/>
          <label htmlFor="inv-q" className="sr-only">بحث</label><input id="inv-q" className="field !min-h-9 !pr-9 text-sm" placeholder="بحث…" value={q} onChange={e=>setQ(e.target.value)}/></div>
      </div>
      <div className="overflow-x-auto"><table className="tnum w-full min-w-[520px] text-sm">
        <thead className="bg-canvas text-xs text-muted"><tr><th className="p-3 text-right">المنتج</th><th className="p-3 text-right">الصنف</th><th className="p-3">المخزون</th><th className="p-3">سعر البيع</th><th className="p-3">أقرب صلاحية</th></tr></thead>
        <tbody className="divide-y divide-line">{list.map(p=><tr key={p.id}>
          <td className="p-3 font-semibold">{p.name}</td><td className="p-3 text-muted">{p.category}</td>
          <td className={'p-3 text-center '+(p.stock<=p.min_stock_alert?'font-bold text-danger':'')}>{qtyText(p.stock,p.unit_type)}</td>
          <td className="p-3 text-center">{dz(p.sell_price)}{p.old_price&&<span className="pill mr-1 bg-action/10 text-action">-30%</span>}</td>
          <td className={'p-3 text-center '+(p.nearestDays!==undefined&&p.nearestDays<=7?'font-bold text-warn':'text-muted')}>{p.nearestExpiry&&p.nearestExpiry<'9999'?dateOnly(p.nearestExpiry):'—'}</td>
        </tr>)}</tbody>
      </table></div>
    </section>

    {modal==='count'&&<StocktakeModal products={views} onClose={()=>setModal(null)}/>}
    {modal==='ocr'&&<OcrModal onClose={()=>setModal(null)}/>}
    {modal==='receive'&&<ReceiveModal products={views} onClose={()=>setModal(null)}/>}
  </div>;
}
