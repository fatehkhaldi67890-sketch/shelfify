import {useEffect,useState} from 'react';
import {db,money,touch,today,type Product,type Batch,type Contact} from '../db/db';
import {receive,setStock} from '../db/stock';
import {dz} from '../pos/util';
import Scanner from '../pos/Scanner';

const empty={pid:'',name:'',barcode:'',category:'',unit:'piece',sell:'',min:'5',buy:'',q:'',exp:'',sup:''};
export default function Inventory(){
  const [ps,setPs]=useState<Product[]>([]),[bs,setBs]=useState<Batch[]>([]),[sups,setSups]=useState<Contact[]>([]);
  const [f,setF]=useState(empty),[credit,setCredit]=useState(false),[cp,setCp]=useState(''),[real,setReal]=useState(''),[scan,setScan]=useState(false),[msg,setMsg]=useState('');
  async function load(){setPs(await db.products.toArray());setBs((await db.product_batches.orderBy('expiry_date').toArray()).filter(b=>b.quantity_remaining>0));setSups(await db.contacts.where('type').equals('supplier').toArray())}
  useEffect(()=>{load()},[]);
  const run=async(job:()=>Promise<unknown>,ok='تم الحفظ')=>{try{await job();setMsg(ok);await load();return true}catch(e){const x=e as Error;setMsg(x.name==='ConstraintError'?'الباركود مستعمل لمنتج آخر':x.message);return false}};
  const stockOf=(id:string)=>+bs.filter(b=>b.product_id===id).reduce((s,b)=>s+b.quantity_remaining,0).toFixed(3);
  const near=bs.map(b=>({b,p:ps.find(p=>p.id===b.product_id),d:Math.round((Date.parse(b.expiry_date)-Date.parse(today()))/864e5)})).filter(x=>x.p&&x.d<=30);
  const find=(code:string)=>{const p=ps.find(x=>x.barcode===code.trim());if(p){setCp(p.id);setMsg(p.name)}else setMsg('باركود غير معروف')};
  const input=(k:keyof typeof empty,label:string,type='number')=><label className="block">{label}<input className="field" type={type} min="0" value={f[k]} onChange={e=>setF({...f,[k]:e.target.value})}/></label>;
  const options=<>{ps.map(p=><option key={p.id} value={p.id}>{p.name} ({stockOf(p.id)})</option>)}</>;
  const card='space-y-2 rounded-card border border-line bg-white p-3';
  return <main className="mx-auto max-w-3xl space-y-3 p-3">
    <p role="status" className="font-bold text-brand">{msg}</p>
    <section className={card}><h2 className="font-bold">تنبيهات الصلاحية</h2>
      {near.map(({b,p,d})=><div key={b.id} className="flex flex-wrap items-center gap-2 border-b border-line py-1">
        <span className={'flex-1 '+(d<=7?'text-danger':'text-warn')}>{p!.name}: {b.quantity_remaining}، {d<0?'منتهي':`باقي ${d} يوم`}</span>
        {d<0?<button className="btn" onClick={()=>run(()=>setStock(p!.id,0,'expired',b.id),'تم الإتلاف')}>إتلاف</button>
          :p!.old_price?<button className="btn" onClick={()=>run(()=>db.products.update(p!.id,{sell_price:p!.old_price,old_price:undefined,...touch()}),'رجع السعر الأصلي')}>إلغاء الخصم</button>
          :<button className="btn" onClick={()=>{const price=money(p!.sell_price*.7);if(confirm(`السعر الجديد ${dz(price)} وسعر الشراء ${dz(b.buy_price)}. تطبيق الخصم على كل كمية المنتج؟`))run(()=>db.products.update(p!.id,{sell_price:price,old_price:p!.sell_price,...touch()}))}}>خصم 30%</button>}
      </div>)}
      {!near.length&&<p className="text-muted">لا توجد دفعات قريبة الانتهاء</p>}</section>
    <section className={card}><h2 className="font-bold">النواقص</h2>
      {ps.filter(p=>stockOf(p.id)<=p.min_stock_alert).map(p=><p key={p.id}>{p.name}: {stockOf(p.id)}</p>)}</section>
    <section className={card}><h2 className="font-bold">استلام بضاعة</h2>
      <select aria-label="المنتج" className="field" value={f.pid} onChange={e=>setF({...f,pid:e.target.value})}><option value="">منتج جديد</option>{options}</select>
      {!f.pid&&<>{input('name','الاسم','text')}{input('barcode','الباركود','text')}{input('category','الفئة','text')}
        <label className="block">الوحدة<select className="field" value={f.unit} onChange={e=>setF({...f,unit:e.target.value})}><option value="piece">حبة</option><option value="weight">وزن (كغ)</option><option value="box">كرتون</option></select></label>
        {input('sell','سعر البيع')}{input('min','حد التنبيه')}</>}
      {input('q','الكمية')}{input('buy','سعر الشراء للوحدة')}{input('exp','تاريخ الصلاحية','date')}
      <label className="block">المورد<select className="field" value={f.sup} onChange={e=>setF({...f,sup:e.target.value})}><option value="">بدون</option>{sups.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label className="flex gap-2"><input type="checkbox" checked={credit} onChange={e=>setCredit(e.target.checked)}/>لم أدفع للمورد بعد</label>
      <button className="btn-go w-full" onClick={async()=>{const ok=await run(()=>receive({product_id:f.pid,create:{name:f.name.trim(),barcode:f.barcode.trim(),category:f.category.trim()||'عام',unit_type:f.unit as Product['unit_type'],sell_price:+f.sell,min_stock_alert:+f.min},quantity:+f.q,buy_price:+f.buy,expiry_date:f.exp,supplier_id:f.sup||null,onCredit:credit}));if(ok){setF(empty);setCredit(false)}}}>حفظ</button></section>
    <section className={card}><h2 className="font-bold">جرد الرف</h2>
      <div className="flex gap-2"><input className="field" placeholder="امسح الباركود" onKeyDown={e=>{if(e.key==='Enter')find(e.currentTarget.value)}}/><button className="btn" onClick={()=>setScan(true)}>الكاميرا</button></div>
      <select aria-label="المنتج" className="field" value={cp} onChange={e=>setCp(e.target.value)}><option value="">اختر المنتج</option>{options}</select>
      <input className="field" type="number" min="0" placeholder="الكمية الفعلية" value={real} onChange={e=>setReal(e.target.value)}/>
      <button className="btn w-full" disabled={!cp||real===''} onClick={async()=>{if(await run(()=>setStock(cp,+real,'count'),'تم تصحيح الكمية'))setReal('')}}>تصحيح الكمية</button></section>
    {scan&&<Scanner onClose={()=>setScan(false)} onCode={c=>{setScan(false);find(c)}}/>}
  </main>;
}
