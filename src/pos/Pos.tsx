import {useEffect,useRef,useState} from 'react';
import {Camera,Mic,Trash2} from 'lucide-react';
import {db,money,qty,type Product} from '../db/db';
import {beep,dz,parseVoice} from './util';
import Scanner from './Scanner';
import Checkout,{type Done} from './Checkout';
import Receipt from './Receipt';
let savedCart:Record<string,number>={}; // تبقى السلة عند تغيير التبويب
export default function Pos(){
  const [products,setProducts]=useState<Product[]>([]),[cart,setCart]=useState<Record<string,number>>(savedCart),[q,setQ]=useState(''),[cat,setCat]=useState('');
  const [msg,setMsg]=useState(''),[view,setView]=useState<''|'cart'|'scan'|'pay'>(''),[weigh,setWeigh]=useState<Product>(),[kg,setKg]=useState(''),[done,setDone]=useState<Done>();
  useEffect(()=>{savedCart=cart},[cart]);
  useEffect(()=>{db.products.toArray().then(setProducts)},[done]);
  const add=(p:Product,n=1)=>{setCart(c=>({...c,[p.id]:qty((c[p.id]??0)+n)}));beep()};
  const choose=(p:Product)=>p.unit_type==='weight'?(setKg(''),setWeigh(p)):add(p);
  const byCode=(code:string)=>{const p=products.find(x=>x.barcode===code);if(p){choose(p);setMsg('')}else setMsg('باركود غير معروف: '+code);return !!p};
  const codeRef=useRef(byCode);codeRef.current=byCode;
  useEffect(()=>{let buf='',last=0; // قارئ خارجي
    const h=(e:KeyboardEvent)=>{if((e.target as HTMLElement).matches('input,select'))return;
      if(e.timeStamp-last>100)buf='';last=e.timeStamp;
      if(e.key==='Enter'){if(buf.length>3){e.preventDefault();codeRef.current(buf)}buf=''}else if(e.key.length===1)buf+=e.key};
    window.addEventListener('keydown',h);return()=>window.removeEventListener('keydown',h)},[]);
  function voice(){const R=(window as any).SpeechRecognition??(window as any).webkitSpeechRecognition;
    if(!R)return setMsg('البيع الصوتي غير مدعوم في هذا المتصفح');
    const r=new R();r.lang='ar-DZ';
    r.onresult=(e:any)=>{const {found,missed}=parseVoice(e.results[0][0].transcript,products);found.forEach(f=>add(f.p,f.q));setMsg(missed.length?'لم أتعرف على: '+missed.join('، '):'تمت الإضافة')};
    r.onerror=()=>setMsg('تعذر التعرف على الصوت. تحقق من الميكروفون والإنترنت.');r.start();setMsg('تكلم الآن…')}
  const lines=products.filter(p=>cart[p.id]>0).map(p=>({p,n:cart[p.id]}));
  const total=money(lines.reduce((s,l)=>s+money(l.p.sell_price*l.n),0));
  const shown=products.filter(p=>(!cat||p.category===cat)&&(p.name.includes(q)||p.barcode.includes(q)));
  const cartBox=<>{lines.map(({p,n})=><div key={p.id} className="flex items-center gap-2 border-b border-line py-2">
      <span className="flex-1">{p.name}<small className="block text-muted">{dz(p.sell_price*n)}</small></span>
      <input aria-label="الكمية" className="field !w-20" type="number" min="0" step={p.unit_type==='weight'?.05:1} value={n} onChange={e=>setCart(c=>({...c,[p.id]:Math.max(0,+e.target.value)}))}/>
      <button aria-label="حذف" className="btn" onClick={()=>setCart(c=>({...c,[p.id]:0}))}><Trash2 size={18}/></button></div>)}
    {!lines.length&&<p className="text-muted">السلة فارغة</p>}
    <button className="btn-go mt-3 w-full" disabled={!lines.length} onClick={()=>setView('pay')}>إتمام البيع {dz(total)}</button></>;
  return <main className="mx-auto max-w-5xl p-3 pb-28 md:grid md:grid-cols-[1fr_340px] md:gap-3 md:pb-3">
    <section>
      <div className="flex gap-2"><input className="field" placeholder="ابحث أو امسح الباركود" value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&byCode(q.trim()))setQ('')}}/>
        <button aria-label="الكاميرا" className="btn" onClick={()=>setView('scan')}><Camera/></button><button aria-label="البيع الصوتي" className="btn" onClick={voice}><Mic/></button></div>
      <p role="status" className="my-1 text-sm text-muted">{msg}</p>
      <div className="mb-2 flex gap-2 overflow-x-auto">{['',...new Set(products.map(p=>p.category))].map(c=><button key={c} className={'btn shrink-0 '+(c===cat?'!border-brand text-brand':'')} onClick={()=>setCat(c)}>{c||'الكل'}</button>)}</div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{shown.map(p=><button key={p.id} className="btn py-3" onClick={()=>choose(p)}>{p.name}<b className="block text-action">{dz(p.sell_price)}{p.unit_type==='weight'&&' / كغ'}</b></button>)}</div>
    </section>
    <aside className="hidden self-start rounded-card border border-line bg-white p-3 md:block">{cartBox}</aside>
    <div className="fixed inset-x-0 bottom-0 flex gap-2 border-t border-line bg-white p-3 md:hidden">
      <button className="btn" onClick={()=>setView('cart')}>{lines.length} أصناف</button><button className="btn-go flex-1" disabled={!lines.length} onClick={()=>setView('pay')}>إتمام البيع {dz(total)}</button></div>
    {view==='cart'&&<div className="sheet">{cartBox}<button className="btn mt-2 w-full" onClick={()=>setView('')}>رجوع</button></div>}
    {view==='scan'&&<Scanner onClose={()=>setView('')} onCode={c=>{setView('');byCode(c)}}/>}
    {view==='pay'&&<Checkout cart={lines.map(l=>({product_id:l.p.id,quantity:l.n}))} total={total} onBack={()=>setView('')} onDone={d=>{setView('');setCart({});setDone(d)}}/>}
    {weigh&&<div className="sheet"><h2 className="text-xl font-bold">{weigh.name}</h2>
      <div className="my-2 grid grid-cols-3 gap-2">{[.25,.5,1].map(w=><button key={w} className="btn" onClick={()=>setKg(String(w))}>{w<1?w*1000+' غ':'1 كغ'}</button>)}</div>
      <input className="field" type="number" min="0" inputMode="decimal" placeholder="الوزن بالكيلو" value={kg} onChange={e=>setKg(e.target.value)}/><p className="my-2 text-2xl font-bold">{dz((+kg||0)*weigh.sell_price)}</p>
      <div className="flex gap-2"><button className="btn" onClick={()=>setWeigh(undefined)}>رجوع</button><button className="btn-go flex-1" disabled={!(+kg>0)} onClick={()=>{add(weigh,+kg);setWeigh(undefined)}}>أضف</button></div></div>}
    {done&&<Receipt done={done} onClose={()=>setDone(undefined)}/>}
  </main>;
}
