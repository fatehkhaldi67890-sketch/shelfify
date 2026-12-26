import {useState} from 'react';
import {useLiveQuery} from 'dexie-react-hooks';
import {Settings,Lock,TrendingUp,TrendingDown,AlarmClock,PackageMinus,ScanText,ChevronLeft,Printer,LogOut} from 'lucide-react';
import {db,money,dateKey,startOfDay} from '../db/db';
import {inventorySnapshot} from '../db/hooks';
import {dz,num,dateTime} from '../utils/format';
import {useSettings} from '../utils/settings';
import Receipt from '../pos/Receipt';
import SettingsModal from './SettingsModal';
import CashClose from './CashClose';
import type {InventoryIntent} from '../stock/Inventory';

async function loadDashboard() {
  const day = 864e5, from = startOfDay()-6*day;
  const [sales,contacts,inv,products] = await Promise.all([db.sales.where('created_at').aboveOrEqual(from-day).toArray(),db.contacts.toArray(),inventorySnapshot(),db.products.toArray()]);
  const items = await db.sale_items.where('sale_id').anyOf(sales.map(s=>s.id)).toArray();
  const saleDay = new Map(sales.map(s=>[s.id,dateKey(s.created_at)]));
  const days = Array.from({length:7},(_,i)=>dateKey(from+i*day));
  const yesterdayKey = dateKey(from-day+6*day);
  const totals = new Map<string,{sales:number;profit:number}>();
  for (const s of sales) { const k=dateKey(s.created_at),t=totals.get(k)??{sales:0,profit:0}; t.sales+=s.total_amount; totals.set(k,t) }
  const prodProfit = new Map<string,number>();
  for (const i of items) { const k=saleDay.get(i.sale_id)!,t=totals.get(k)!,p=i.quantity*(i.unit_price-i.buy_price_at_sale); t.profit+=p; if(k>=days[0])prodProfit.set(i.product_id,(prodProfit.get(i.product_id)??0)+p) }
  const names = new Map(products.map(p=>[p.id,p.name]));
  const customerNames = new Map(contacts.map(c=>[c.id,c.name]));
  const todayK = days[6], t = totals.get(todayK)??{sales:0,profit:0}, y = totals.get(yesterdayKey)??{sales:0,profit:0};
  return {
    today:{sales:money(t.sales),profit:money(t.profit)},
    trend:y.sales?((t.sales-y.sales)/y.sales)*100:null,
    receivables:money(contacts.filter(c=>c.type==='customer').reduce((s,c)=>s+c.current_balance,0)),
    payables:money(contacts.filter(c=>c.type==='supplier').reduce((s,c)=>s+c.current_balance,0)),
    debtors:contacts.filter(c=>c.type==='customer'&&c.current_balance>0).length,
    chart:days.map(d=>({d,...(totals.get(d)??{sales:0,profit:0})})),
    recent:sales.sort((a,b)=>b.created_at-a.created_at).slice(0,8).map(s=>({...s,customer:s.customer_id?customerNames.get(s.customer_id):undefined})),
    top:[...prodProfit].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([id,p])=>({name:names.get(id)??'—',profit:money(p)})),
    expiringSoon:inv.expiring.filter(e=>e.days<=7).length, low:inv.low.length,
  };
}

function PinGate({onUnlock}:{onUnlock:()=>void}) {
  const {pin} = useSettings(), [v,setV] = useState(''), [err,setErr] = useState(false);
  const press = (d:string) => { const n=(v+d).slice(0,4); setV(n); setErr(false); if(n.length===4){ if(n===pin) onUnlock(); else {setErr(true);setV('')} } };
  return <div className="flex min-h-[70dvh] items-center justify-center pb-[var(--nav-h)] md:pb-0">
    <div className="card w-full max-w-xs p-6 text-center">
      <Lock className="mx-auto text-brand" aria-hidden/>
      <h1 className="mt-2 font-bold">لوحة تحكم المالك</h1>
      <p className="text-sm text-muted">أدخل الرمز السري (الافتراضي 1234)</p>
      <div className="my-4 flex justify-center gap-3" aria-live="polite" aria-label={`أُدخل ${v.length} من 4 أرقام`}>
        {[0,1,2,3].map(i=><span key={i} className={'h-3.5 w-3.5 rounded-full border-2 '+(err?'border-danger':'border-brand')+(i<v.length?' bg-brand':'')}/>)}
      </div>
      {err&&<p role="alert" className="mb-2 text-sm font-semibold text-danger">رمز غير صحيح</p>}
      <div className="tnum grid grid-cols-3 gap-2" dir="ltr">
        {['1','2','3','4','5','6','7','8','9','','0','⌫'].map((k,i)=>k===''?<span key={i}/>:
          <button key={i} className="btn min-h-12 text-lg" aria-label={k==='⌫'?'حذف':k} onClick={()=>k==='⌫'?setV(v.slice(0,-1)):press(k)}>{k}</button>)}
      </div>
    </div>
  </div>;
}

export default function Dashboard({onGo}:{onGo:(intent:InventoryIntent)=>void}) {
  const [unlocked,setUnlocked] = useState(()=>sessionStorage.getItem('shelfify_unlocked')==='1');
  const [settings,setSettings] = useState(false), [receipt,setReceipt] = useState<string|null>(null);
  const d = useLiveQuery(loadDashboard,[]);
  if (!unlocked) return <PinGate onUnlock={()=>{sessionStorage.setItem('shelfify_unlocked','1');setUnlocked(true)}}/>;
  if (!d) return <p className="py-10 text-center text-muted">جارٍ التحميل…</p>;
  const max = Math.max(1,...d.chart.map(c=>c.sales));
  const kpis = [
    {l:'مبيعات اليوم',v:d.today.sales,extra:d.trend!==null&&<span className={'pill tnum '+(d.trend>=0?'bg-action/10 text-action':'bg-danger/10 text-danger')}>{d.trend>=0?<TrendingUp size={12} aria-hidden/>:<TrendingDown size={12} aria-hidden/>}{num(Math.abs(d.trend),0)}%</span>},
    {l:'صافي الربح الفعلي',v:d.today.profit,extra:<span className="tnum text-xs text-muted">هامش {d.today.sales?num(d.today.profit/d.today.sales*100,0):0}%</span>},
    {l:'ديون الزبائن',v:d.receivables,tone:'text-danger',extra:<span className="tnum text-xs text-muted">{d.debtors} زبون مدين</span>},
    {l:'مستحقات الموردين',v:d.payables,extra:null},
  ];
  const feed = [
    d.expiringSoon>0&&{icon:AlarmClock,tone:'border-warn bg-warn/10',ic:'text-warn',t:`${d.expiringSoon} دفعات تنتهي خلال 7 أيام`,s:'طبّق خصم التصفية قبل الخسارة',go:'expiry' as const},
    d.low>0&&{icon:PackageMinus,tone:'border-danger bg-danger/5',ic:'text-danger',t:`${d.low} منتجات تحت حد التنبيه`,s:'أرسل طلب النواقص للمورد',go:'low' as const},
    {icon:ScanText,tone:'border-line bg-surface',ic:'text-brand',t:'رادار فواتير الموردين',s:'صوّر فاتورة المورد لإدخال الدفعات وكشف ارتفاع الأسعار',go:'ocr' as const},
  ].filter(Boolean) as {icon:typeof AlarmClock;tone:string;ic:string;t:string;s:string;go:InventoryIntent}[];

  return <div className="flex flex-col gap-4 pb-[calc(var(--nav-h)+24px)] md:pb-6">
    <header className="flex items-center justify-between gap-2">
      <div><h1 className="text-xl font-bold">لوحة التحكم</h1><p className="text-sm text-muted">نظرة عامة على أداء المتجر</p></div>
      <div className="flex gap-2">
        <button className="btn !px-3" aria-label="قفل اللوحة" onClick={()=>{sessionStorage.removeItem('shelfify_unlocked');setUnlocked(false)}}><LogOut size={18}/></button>
        <button className="btn !px-3" aria-label="الإعدادات" onClick={()=>setSettings(true)}><Settings size={18}/></button>
      </div>
    </header>

    <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">{kpis.map(k=><div key={k.l} className="card flex flex-col gap-1 p-4">
      <p className="text-xs font-semibold text-muted">{k.l}</p><b className={'tnum text-xl sm:text-2xl '+(k.tone??'')}>{dz(k.v)}</b>{k.extra}</div>)}</div>

    <ul className="grid gap-2 lg:grid-cols-3">{feed.map(f=><li key={f.t}><button onClick={()=>onGo(f.go)} className={'flex w-full items-center gap-3 rounded-card border p-3 text-right hover:border-brand '+f.tone}>
      <f.icon size={22} className={'shrink-0 '+f.ic} aria-hidden/><span className="min-w-0 flex-1"><b className="block text-sm">{f.t}</b><span className="text-xs text-muted">{f.s}</span></span><ChevronLeft size={18} className="text-muted" aria-hidden/>
    </button></li>)}</ul>

    <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
      <section className="card p-4" aria-labelledby="chart-h">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 id="chart-h" className="font-bold">المبيعات وصافي الربح — 7 أيام</h2>
          <div className="flex gap-3 text-xs text-muted"><span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-brand/25" aria-hidden/>المبيعات</span><span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-action" aria-hidden/>صافي الربح</span></div></div>
        <div className="flex h-48 items-end gap-2" role="img" aria-label={'مخطط المبيعات: '+d.chart.map(c=>`${c.d}: ${dz(money(c.sales))}`).join('، ')}>
          {d.chart.map((c,i)=><div key={c.d} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="tnum text-[10px] text-muted opacity-0 group-hover:opacity-100">{num(c.sales,0)}</span>
            <div className="relative w-full max-w-12 rounded-t-md bg-brand/25" style={{height:`${(c.sales/max)*100}%`}}>
              <div className="absolute inset-x-1.5 bottom-0 rounded-t-sm bg-action" style={{height:c.sales?`${(c.profit/c.sales)*100}%`:0}}/>
            </div>
            <span className={'text-[11px] '+(i===6?'font-bold text-ink':'text-muted')}>{i===6?'اليوم':new Date(c.d).toLocaleDateString('ar-DZ',{weekday:'short'})}</span>
          </div>)}
        </div>
      </section>
      <section className="card" aria-labelledby="top-h">
        <h2 id="top-h" className="border-b border-line p-4 font-bold">الأكثر ربحاً (7 أيام)</h2>
        <ol className="divide-y divide-line">{d.top.map((t,i)=><li key={t.name} className="flex items-center gap-3 px-4 py-2.5 text-sm">
          <span className="tnum flex h-6 w-6 items-center justify-center rounded-full bg-canvas text-xs font-bold text-muted">{i+1}</span><span className="flex-1 truncate">{t.name}</span><b className="tnum text-action">{dz(t.profit)}</b></li>)}</ol>
      </section>
    </div>

    <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
      <section className="card" aria-labelledby="rec-h">
        <h2 id="rec-h" className="border-b border-line p-4 font-bold">آخر الفواتير</h2>
        <div className="overflow-x-auto"><table className="tnum w-full min-w-[480px] text-sm">
          <thead className="bg-canvas text-xs text-muted"><tr><th className="p-3 text-right">الفاتورة</th><th className="p-3 text-right">الوقت</th><th className="p-3">المبلغ</th><th className="p-3">الدين</th><th className="p-3"><span className="sr-only">إجراء</span></th></tr></thead>
          <tbody className="divide-y divide-line">{d.recent.map(s=><tr key={s.id}>
            <td className="p-3 font-semibold">{s.invoice_number}{s.customer&&<span className="block text-xs font-normal text-muted">{s.customer}</span>}</td>
            <td className="p-3 text-muted">{dateTime(s.created_at)}</td><td className="p-3 text-center">{dz(s.total_amount)}</td>
            <td className={'p-3 text-center '+(s.remaining_debt>0?'font-bold text-danger':'text-muted')}>{s.remaining_debt>0?dz(s.remaining_debt):'—'}</td>
            <td className="p-3"><button className="btn !min-h-8 !px-2" aria-label={`إعادة طباعة ${s.invoice_number}`} onClick={()=>setReceipt(s.id)}><Printer size={14}/></button></td>
          </tr>)}</tbody>
        </table></div>
      </section>
      <CashClose/>
    </div>

    {settings&&<SettingsModal onClose={()=>setSettings(false)}/>}
    {receipt&&<Receipt saleId={receipt} onClose={()=>setReceipt(null)}/>}
  </div>;
}
