import {useEffect,useState} from 'react';
import {db,row,type Contact,type DebtTx} from '../db/db';
import {payDebt,type Payment} from '../db/sales';
import {dz} from '../pos/util';

function whatsapp(c:Contact,txs:DebtTx[]){
  let phone=c.phone.replace(/\D/g,'');
  if(phone.startsWith('0')) phone='213'+phone.slice(1);
  const history=txs.slice(0,5).map(t=>`${new Date(t.created_at).toLocaleDateString('fr-DZ')}: ${t.transaction_type==='payment'?'تسديد':'دين'} ${dz(t.amount)}`).join('\n');
  const head=c.type==='customer'?`السلام عليكم ${c.name}، رصيدكم لدى محلنا: ${dz(c.current_balance)}`:`السلام عليكم ${c.name}، رصيدكم عندنا: ${dz(c.current_balance)}`;
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(head+'\n'+history)}`,'_blank');
}
export default function Ledger(){
  const [type,setType]=useState<Contact['type']>('customer'),[list,setList]=useState<Contact[]>([]),[id,setId]=useState(''),[txs,setTxs]=useState<DebtTx[]>([]);
  const [name,setName]=useState(''),[phone,setPhone]=useState(''),[amount,setAmount]=useState(''),[method,setMethod]=useState<Payment['method']>('cash'),[msg,setMsg]=useState('');
  async function load(){setList(await db.contacts.where('type').equals(type).toArray());setTxs(id?(await db.debt_transactions.where('contact_id').equals(id).sortBy('created_at')).reverse():[])}
  useEffect(()=>{load()},[type,id]);
  const c=list.find(x=>x.id===id);
  async function addContact(){if(!name.trim())return setMsg('أدخل الاسم');
    await db.contacts.add({...row(),name:name.trim(),phone,type,current_balance:0,created_at:Date.now()});setName('');setPhone('');setMsg('تمت الإضافة');load()}
  async function pay(){try{await payDebt(id,+amount,method);setAmount('');setMsg('تم تسجيل التسديد');load()}catch(e){setMsg((e as Error).message)}}
  return <main className="mx-auto max-w-3xl space-y-2 p-3">
    <p role="status" className="font-bold text-brand">{msg}</p>
    {c?<><button className="btn" onClick={()=>setId('')}>رجوع</button>
      <h2 className="text-xl font-bold">{c.name}</h2><p>الرصيد: <b className={c.current_balance>0?'text-danger':''}>{dz(c.current_balance)}</b></p>
      <div className="flex gap-2"><input className="field" type="number" min="0" placeholder="مبلغ التسديد" value={amount} onChange={e=>setAmount(e.target.value)}/>
        <select aria-label="طريقة الدفع" className="field" value={method} onChange={e=>setMethod(e.target.value as Payment['method'])}><option value="cash">نقدي</option><option value="card_tpe">بطاقة TPE</option><option value="mobile_transfer">بريدي موب</option></select></div>
      <button className="btn-go w-full" onClick={pay}>تسجيل التسديد</button>
      <button className="btn w-full" onClick={()=>whatsapp(c,txs)}>إرسال كشف عبر واتساب</button>
      {txs.map(t=><div key={t.id} className="flex justify-between border-b border-line py-2"><span>{t.note}<small className="block text-muted">{new Date(t.created_at).toLocaleString('ar-DZ')}</small></span><b className={t.transaction_type==='payment'?'text-action':'text-danger'}>{t.transaction_type==='payment'?'-':'+'}{dz(t.amount)}</b></div>)}
    </>:<>
      <div className="flex gap-2">{(['customer','supplier'] as const).map(t=><button key={t} className={'btn flex-1 '+(t===type?'!border-brand text-brand':'')} onClick={()=>setType(t)}>{t==='customer'?'الزبائن':'الموردون'}</button>)}</div>
      {list.map(x=><button key={x.id} className="btn flex w-full items-center justify-between" onClick={()=>{setId(x.id);setMsg('')}}><span>{x.name}</span><span>{dz(x.current_balance)}</span></button>)}
      <input className="field" placeholder="الاسم" value={name} onChange={e=>setName(e.target.value)}/><input className="field" type="tel" placeholder="رقم الهاتف" value={phone} onChange={e=>setPhone(e.target.value)}/>
      <button className="btn w-full" onClick={addContact}>إضافة</button></>}
  </main>;
}
