import {useState} from 'react';
import {useLiveQuery} from 'dexie-react-hooks';
import {Banknote,CreditCard,Smartphone,NotebookPen,Lock} from 'lucide-react';
import {db,money} from '../db/db';
import {registerSummary,closeRegister} from '../db/sales';
import {sendTelegram,closeReport,isConfigured} from '../utils/telegram';
import {getSettings} from '../utils/settings';
import {dz,dateTime} from '../utils/format';
import {toast} from '../utils/toast';

export default function CashClose() {
  const s = useLiveQuery(registerSummary,[]);
  const last = useLiveQuery(()=>db.cash_closures.orderBy('created_at').last(),[]);
  const [float,setFloat] = useState('5000'), [counted,setCounted] = useState(''), [busy,setBusy] = useState(false);
  if (!s) return null;
  const f = Number(float)||0, expected = money(f+s.cash_sales+s.debt_collected_cash);
  const diff = counted===''?null:money(Number(counted)-expected);

  const close = async () => {
    setBusy(true);
    try {
      const c = await closeRegister(f,Number(counted));
      setCounted('');
      if (isConfigured() && getSettings().alerts.close) {
        const r = await sendTelegram(closeReport(c));
        toast(r.ok?(r.queued?'أُغلق الصندوق — التقرير في طابور الإرسال':'أُغلق الصندوق وأُرسل التقرير لتيليغرام'):`أُغلق الصندوق، لكن: ${r.error}`,r.ok?(r.queued?'info':'ok'):'error');
      } else toast('أُغلق الصندوق — اضبط تيليغرام من الإعدادات لإرسال التقرير','info');
    } catch (e) { toast((e as Error).message,'error') }
    finally { setBusy(false) }
  };

  const cells = [
    {l:'نقدي في الدرج (مبيعات)',v:s.cash_sales,icon:Banknote,c:'text-action'},
    {l:'مبيعات البطاقة TPE',v:s.card_total,icon:CreditCard,c:'text-brand'},
    {l:'تحويلات بريدي موب',v:s.mobile_total,icon:Smartphone,c:'text-brand'},
    {l:'الكريدي الجديد',v:s.credit_total,icon:NotebookPen,c:'text-danger'},
  ];
  return <section className="card" aria-labelledby="close-h">
    <div className="border-b border-line p-4">
      <h2 id="close-h" className="font-bold">إغلاق الصندوق اليومي</h2>
      <p className="tnum text-xs text-muted">منذ {dateTime(s.opened_at)} — {s.invoices} فاتورة — إجمالي {dz(s.total_sales)}{last?` · آخر إغلاق ${dateTime(last.created_at)}`:''}</p>
    </div>
    <div className="grid grid-cols-2 gap-px bg-line">{cells.map(c=><div key={c.l} className="bg-surface p-4">
      <p className="flex items-center gap-1 text-xs text-muted"><c.icon size={14} className={c.c} aria-hidden/>{c.l}</p><b className="tnum text-lg">{dz(c.v)}</b></div>)}</div>
    <div className="grid gap-3 border-t border-line p-4">
      <div className="grid grid-cols-2 gap-2">
        <div><label className="label" htmlFor="cc-f">رصيد بداية الدرج</label><input id="cc-f" className="field tnum" inputMode="decimal" value={float} onChange={e=>setFloat(e.target.value)}/></div>
        <div><label className="label" htmlFor="cc-c">النقد المعدود فعلياً</label><input id="cc-c" className="field tnum" inputMode="decimal" placeholder={String(expected)} value={counted} onChange={e=>setCounted(e.target.value)}/></div>
      </div>
      <dl className="tnum grid gap-1 text-sm">
        <div className="flex justify-between text-muted"><dt>تحصيل ديون نقداً</dt><dd>{dz(s.debt_collected_cash)}</dd></div>
        <div className="flex justify-between font-semibold"><dt>النقد المتوقع في الدرج</dt><dd>{dz(expected)}</dd></div>
        <div className="flex justify-between text-muted"><dt>صافي الربح</dt><dd>{dz(s.net_profit)}</dd></div>
        {diff!==null&&<div className={'flex justify-between rounded-card px-3 py-2 font-bold '+(diff===0?'bg-action/10 text-action':diff>0?'bg-warn/15 text-ink':'bg-danger/10 text-danger')}>
          <dt>{diff===0?'الدرج مطابق':diff>0?'فائض في الدرج':'عجز في الدرج'}</dt><dd>{diff>0?'+':''}{dz(diff)}</dd></div>}
      </dl>
      <button className="btn-go min-h-12" disabled={busy||counted===''||!(Number(counted)>=0)} onClick={close}><Lock size={16} aria-hidden/>إغلاق الصندوق وإرسال التقرير لتيليغرام</button>
    </div>
  </section>;
}
