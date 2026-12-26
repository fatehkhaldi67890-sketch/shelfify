import {useState} from 'react';
import {useLiveQuery} from 'dexie-react-hooks';
import {Printer,MessageCircle,Send} from 'lucide-react';
import Modal from '../components/Modal';
import {LogoMark} from '../components/Logo';
import {db,money,type Product} from '../db/db';
import {dz,num,unitLabel,dateTime,methodLabel,openWhatsApp} from '../utils/format';
import {receiptMessage,sendTelegram} from '../utils/telegram';
import {useSettings} from '../utils/settings';
import {toast} from '../utils/toast';

async function loadReceipt(saleId:string) {
  const sale = await db.sales.get(saleId);
  if (!sale) return null;
  const [items,pays,customer] = await Promise.all([
    db.sale_items.where('sale_id').equals(saleId).toArray(),
    db.sale_payments.where('sale_id').equals(saleId).toArray(),
    sale.customer_id?db.contacts.get(sale.customer_id):undefined,
  ]);
  const products = new Map((await db.products.bulkGet([...new Set(items.map(i=>i.product_id))])).filter((p):p is Product=>!!p).map(p=>[p.id,p]));
  const grouped = new Map<string,{name:string;unit:Product['unit_type'];q:number;price:number}>();
  for (const i of items) {
    const g = grouped.get(i.product_id) ?? {name:products.get(i.product_id)?.name??'منتج محذوف',unit:products.get(i.product_id)?.unit_type??'piece',q:0,price:i.unit_price};
    g.q += i.quantity; grouped.set(i.product_id,g);
  }
  return {sale,pays,customer,lines:[...grouped.values()]};
}

export default function Receipt({saleId,onClose}:{saleId:string;onClose:()=>void}) {
  const data = useLiveQuery(()=>loadReceipt(saleId),[saleId]);
  const {shop_name,shop_phone} = useSettings();
  const [sending,setSending] = useState(false);
  if (!data) return null;
  const {sale,pays,customer,lines} = data;
  const msgLines = lines.map(l=>({name:l.name,q:`${num(l.q,3)} ${unitLabel[l.unit]}`,sum:money(l.q*l.price)}));

  const toTelegram = async () => {
    setSending(true);
    const r = await sendTelegram(receiptMessage({invoice:sale.invoice_number,at:sale.created_at,lines:msgLines,total:sale.total_amount,pays,debt:sale.remaining_debt,customer:customer?{name:customer.name,balance:customer.current_balance}:undefined}));
    setSending(false);
    toast(r.ok?(r.queued?'لا يوجد اتصال — الفاتورة في طابور الإرسال':'أُرسلت الفاتورة إلى تيليغرام'):r.error,r.ok?(r.queued?'info':'ok'):'error');
  };
  const toWhatsApp = () => {
    const text = [`${shop_name} — فاتورة ${sale.invoice_number}`,dateTime(sale.created_at),'',...msgLines.map(l=>`• ${l.name} × ${l.q} = ${dz(l.sum)}`),'',`الإجمالي: ${dz(sale.total_amount)}`,
      ...(sale.remaining_debt>0?[`المتبقي كدين: ${dz(sale.remaining_debt)}`]:[]),...(customer?[`رصيدك الحالي: ${dz(customer.current_balance)}`]:[]),'','شكراً لزيارتكم 🌿'].join('\n');
    if (customer?.phone) openWhatsApp(customer.phone,text);
    else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`,'_blank','noopener');
  };

  return <Modal title="تم البيع بنجاح" subtitle={sale.invoice_number} onClose={onClose}
    footer={<div className="grid w-full grid-cols-3 gap-2">
      <button className="btn" onClick={()=>window.print()}><Printer size={16} aria-hidden/>طباعة</button>
      <button className="btn" onClick={toWhatsApp}><MessageCircle size={16} aria-hidden/>واتساب</button>
      <button className="btn-brand" disabled={sending} onClick={toTelegram}><Send size={16} aria-hidden/>إرسال إلى تيليغرام</button>
    </div>}>
    <article id="receipt" dir="rtl" className="mx-auto w-full max-w-[80mm] border border-dashed border-line bg-surface p-3 font-sans text-[12px] leading-relaxed text-ink">
      <header className="flex flex-col items-center gap-1 border-b border-dashed border-line pb-2 text-center">
        <LogoMark className="h-10 w-10"/>
        <b className="text-sm">{shop_name}</b>
        {shop_phone&&<span className="tnum" dir="ltr">{shop_phone}</span>}
        <span className="tnum">{sale.invoice_number} — {dateTime(sale.created_at)}</span>
      </header>
      <table className="tnum my-2 w-full">
        <thead><tr className="text-muted"><th className="text-right font-semibold">الصنف</th><th className="font-semibold">الكمية</th><th className="text-left font-semibold">المبلغ</th></tr></thead>
        <tbody>{msgLines.map((l,i)=><tr key={i} className="align-top"><td className="py-0.5">{l.name}</td><td className="text-center">{l.q}</td><td className="text-left">{dz(l.sum)}</td></tr>)}</tbody>
      </table>
      <div className="tnum flex justify-between border-y border-dashed border-line py-1 text-sm font-bold"><span>الإجمالي</span><span>{dz(sale.total_amount)}</span></div>
      <dl className="tnum mt-1">
        {pays.map(p=><div key={p.id} className="flex justify-between"><dt>{methodLabel[p.method]}{p.reference_note?` (${p.reference_note})`:''}</dt><dd>{dz(p.amount)}</dd></div>)}
        {sale.remaining_debt>0&&<div className="flex justify-between font-bold"><dt>المتبقي كدين</dt><dd>{dz(sale.remaining_debt)}</dd></div>}
      </dl>
      {customer&&<div className="tnum mt-2 border-t border-dashed border-line pt-1"><div className="flex justify-between"><span>الزبون</span><span>{customer.name}</span></div>
        <div className="flex justify-between font-bold"><span>الرصيد الحالي</span><span>{dz(customer.current_balance)}</span></div></div>}
      <p className="mt-3 text-center text-muted">شكراً لزيارتكم — Shelfify</p>
    </article>
  </Modal>;
}
