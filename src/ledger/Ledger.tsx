import {useState} from 'react';
import {useLiveQuery} from 'dexie-react-hooks';
import {UserPlus,Phone,MessageCircle,HandCoins,Search,ArrowDownLeft,ArrowUpRight,ChevronLeft} from 'lucide-react';
import Modal from '../components/Modal';
import {db,row,money,type Contact} from '../db/db';
import {useContacts} from '../db/hooks';
import {payDebt,type Payment} from '../db/sales';
import {dz,dateTime,methodLabel,openWhatsApp} from '../utils/format';
import {useSettings} from '../utils/settings';
import {toast} from '../utils/toast';

function AddContact({type,onClose}:{type:Contact['type'];onClose:()=>void}) {
  const [name,setName] = useState(''), [phone,setPhone] = useState(''), [opening,setOpening] = useState('');
  const save = async () => {
    const n = name.trim(), bal = money(Number(opening)||0);
    if (n.length<2) { toast('أدخل الاسم','error'); return }
    if (phone && !/^0[5-7]\d{8}$/.test(phone.replace(/\s/g,''))) { toast('رقم الهاتف غير صالح (مثال: 0550123456)','error'); return }
    await db.transaction('rw',[db.contacts,db.debt_transactions],async()=>{
      const c:Contact = {...row(),name:n,phone:phone.replace(/\s/g,''),type,current_balance:Math.max(0,bal),created_at:Date.now()};
      await db.contacts.add(c);
      if (bal>0) await db.debt_transactions.add({...row(),contact_id:c.id,reference_id:null,transaction_type:'debt_add',amount:bal,payment_method:null,note:'رصيد افتتاحي',created_at:Date.now()});
    });
    toast(`أُضيف ${n}`); onClose();
  };
  return <Modal title={type==='customer'?'زبون جديد':'مورد جديد'} onClose={onClose} footer={<button className="btn-brand flex-1" onClick={save}>حفظ</button>}>
    <div className="grid gap-3">
      <div><label className="label" htmlFor="c-n">الاسم</label><input id="c-n" autoFocus className="field" value={name} onChange={e=>setName(e.target.value)}/></div>
      <div><label className="label" htmlFor="c-p">الهاتف</label><input id="c-p" dir="ltr" inputMode="tel" className="field tnum" placeholder="0550123456" value={phone} onChange={e=>setPhone(e.target.value)}/></div>
      <div><label className="label" htmlFor="c-o">{type==='customer'?'دين سابق (اختياري)':'مستحقات سابقة (اختياري)'}</label><input id="c-o" inputMode="decimal" className="field tnum" value={opening} onChange={e=>setOpening(e.target.value)}/></div>
    </div>
  </Modal>;
}

function PayModal({contact,onClose}:{contact:Contact;onClose:()=>void}) {
  const [amount,setAmount] = useState(String(contact.current_balance)), [method,setMethod] = useState<Payment['method']>('cash'), [busy,setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { await payDebt(contact.id,money(Number(amount)),method,contact.type==='customer'?'تسديد من الزبون':'دفع للمورد'); toast('سُجّلت الدفعة'); onClose() }
    catch (e) { toast((e as Error).message,'error'); setBusy(false) }
  };
  return <Modal title="تسجيل دفعة تسديد" subtitle={<span className="tnum">{contact.name} — الرصيد {dz(contact.current_balance)}</span>} onClose={onClose}
    footer={<button className="btn-go flex-1" disabled={busy} onClick={save}>تأكيد الدفعة</button>}>
    <label className="label" htmlFor="pay-a">المبلغ (دج)</label>
    <input id="pay-a" autoFocus className="field tnum text-lg" inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/>
    <fieldset className="mt-3"><legend className="label">طريقة الدفع</legend>
      <div className="grid grid-cols-3 gap-2">{(['cash','card_tpe','mobile_transfer'] as const).map(m=>
        <label key={m} className={'btn cursor-pointer text-xs '+(method===m?'!border-brand text-brand-dark':'')}><input type="radio" name="pm" className="sr-only" checked={method===m} onChange={()=>setMethod(m)}/>{methodLabel[m]}</label>)}</div>
    </fieldset>
  </Modal>;
}

function ContactDetail({id,onClose}:{id:string;onClose:()=>void}) {
  const {shop_name} = useSettings();
  const data = useLiveQuery(async()=>{
    const c = await db.contacts.get(id); if (!c) return null;
    const tx = await db.debt_transactions.where('contact_id').equals(id).reverse().sortBy('created_at');
    return {c,tx};
  },[id]);
  const [pay,setPay] = useState(false);
  if (!data) return null;
  const {c,tx} = data, isCustomer = c.type==='customer';
  const remind = () => openWhatsApp(c.phone,[`السلام عليكم ${c.name}،`,`نذكّركم بلطف أن رصيدكم الحالي لدى ${shop_name} هو ${dz(c.current_balance)}.`,'يمكنكم التسديد نقداً أو بالبطاقة أو عبر بريدي موب في أي وقت يناسبكم.','شكراً على ثقتكم 🌿'].join('\n'));
  return <>
    <Modal title={c.name} subtitle={c.phone&&<span className="tnum" dir="ltr">{c.phone}</span>} onClose={onClose}
      footer={<div className="grid w-full grid-cols-2 gap-2">
        <button className="btn-go" disabled={c.current_balance<=0} onClick={()=>setPay(true)}><HandCoins size={16} aria-hidden/>تسجيل دفعة تسديد</button>
        {isCustomer?<button className="btn" disabled={!c.phone||c.current_balance<=0} onClick={remind}><MessageCircle size={16} aria-hidden/>تذكير واتساب</button>
          :<a className="btn" href={c.phone?`tel:${c.phone}`:undefined} aria-disabled={!c.phone}><Phone size={16} aria-hidden/>اتصال</a>}
      </div>}>
      <div className={'rounded-card p-4 text-center '+(c.current_balance>0?(isCustomer?'bg-danger/10':'bg-warn/15'):'bg-action/10')}>
        <p className="text-xs font-semibold text-muted">{isCustomer?'الدين المستحق على الزبون':'المستحق للمورد'}</p>
        <p className={'tnum text-3xl font-bold '+(c.current_balance>0?(isCustomer?'text-danger':'text-ink'):'text-action')}>{dz(c.current_balance)}</p>
      </div>
      <h3 className="mb-2 mt-4 text-sm font-bold">سجل المعاملات</h3>
      {!tx.length?<p className="py-6 text-center text-sm text-muted">لا توجد معاملات</p>:
      <ol className="divide-y divide-line rounded-card border border-line">{tx.map(t=>{const add=t.transaction_type==='debt_add';return <li key={t.id} className="flex items-center gap-3 p-3">
        <span className={'flex h-8 w-8 shrink-0 items-center justify-center rounded-full '+(add?'bg-danger/10 text-danger':'bg-action/10 text-action')} aria-hidden>{add?<ArrowUpRight size={16}/>:<ArrowDownLeft size={16}/>}</span>
        <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{add?(isCustomer?'دين جديد':'شراء بالآجل'):'تسديد'}{t.payment_method&&t.payment_method!=='credit'?` — ${methodLabel[t.payment_method]}`:''}</p>
          <p className="tnum text-xs text-muted">{t.note} · {dateTime(t.created_at)}</p></div>
        <b className={'tnum text-sm '+(add?'text-danger':'text-action')}>{add?'+':'−'}{dz(t.amount)}</b>
      </li>})}</ol>}
    </Modal>
    {pay&&<PayModal contact={c} onClose={()=>setPay(false)}/>}
  </>;
}

export default function Ledger() {
  const [type,setType] = useState<Contact['type']>('customer'), [q,setQ] = useState('');
  const [add,setAdd] = useState(false), [open,setOpen] = useState<string|null>(null);
  const contacts = useContacts(type), customers = useContacts('customer'), suppliers = useContacts('supplier');
  const sum = (l?:Contact[]) => money((l??[]).reduce((s,c)=>s+c.current_balance,0));
  const list = (contacts??[]).filter(c=>!q||c.name.includes(q.trim())||c.phone.includes(q.trim())).sort((a,b)=>b.current_balance-a.current_balance);

  return <div className="flex flex-col gap-4 pb-[calc(var(--nav-h)+24px)] md:pb-6">
    <header className="flex items-center justify-between gap-2">
      <div><h1 className="text-xl font-bold">الديون — الزبائن والموردون</h1><p className="text-sm text-muted">دفتر الكريدي الذكي</p></div>
      <button className="btn-brand" onClick={()=>setAdd(true)}><UserPlus size={18} aria-hidden/><span className="hidden sm:inline">{type==='customer'?'زبون جديد':'مورد جديد'}</span><span className="sr-only sm:hidden">إضافة</span></button>
    </header>
    <div className="grid grid-cols-2 gap-2">
      <div className="card p-3"><p className="text-xs text-muted">ديون الزبائن</p><b className="tnum text-lg text-danger">{dz(sum(customers))}</b></div>
      <div className="card p-3"><p className="text-xs text-muted">مستحقات الموردين</p><b className="tnum text-lg">{dz(sum(suppliers))}</b></div>
    </div>
    <div role="tablist" aria-label="نوع الحساب" className="grid grid-cols-2 gap-1 rounded-card border border-line bg-surface p-1">
      {([['customer','الزبائن'],['supplier','الموردون']] as const).map(([k,l])=><button key={k} role="tab" aria-selected={type===k} onClick={()=>setType(k)}
        className={'min-h-10 rounded-lg text-sm font-semibold '+(type===k?'bg-brand text-surface':'text-muted hover:text-ink')}>{l}</button>)}
    </div>
    <div className="relative"><Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden/>
      <label htmlFor="led-q" className="sr-only">بحث</label><input id="led-q" className="field !pr-9" placeholder="بحث بالاسم أو الهاتف…" value={q} onChange={e=>setQ(e.target.value)}/></div>
    <ul className="card divide-y divide-line">
      {!list.length&&<li className="p-6 text-center text-sm text-muted">لا توجد حسابات</li>}
      {list.map(c=><li key={c.id}><button className="flex w-full items-center gap-3 p-4 text-right hover:bg-canvas" onClick={()=>setOpen(c.id)}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/10 font-bold text-brand-dark" aria-hidden>{c.name.trim()[0]}</span>
        <div className="min-w-0 flex-1"><p className="truncate font-semibold">{c.name}</p><p className="tnum text-xs text-muted" dir="ltr">{c.phone||'—'}</p></div>
        <b className={'tnum '+(c.current_balance>0?(type==='customer'?'text-danger':'text-ink'):'text-action')}>{dz(c.current_balance)}</b>
        <ChevronLeft size={18} className="text-muted" aria-hidden/>
      </button></li>)}
    </ul>
    {add&&<AddContact type={type} onClose={()=>setAdd(false)}/>}
    {open&&<ContactDetail id={open} onClose={()=>setOpen(null)}/>}
  </div>;
}
