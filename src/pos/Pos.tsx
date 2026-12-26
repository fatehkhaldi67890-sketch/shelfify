import {useMemo,useRef,useState} from 'react';
import {Search,ScanBarcode,Mic,MicOff,ShoppingCart,ChevronUp} from 'lucide-react';
import Logo from '../components/Logo';
import Modal from '../components/Modal';
import {useInventory,type ProductView,type StockStatus} from '../db/hooks';
import {db,qty} from '../db/db';
import {createSale,type Payment} from '../db/sales';
import {dz,unitLabel} from '../utils/format';
import {toast} from '../utils/toast';
import {afterSale} from '../utils/alerts';
import {beep,parseVoice} from './util';
import Cart,{cartTotal,type Line} from './Cart';
import Checkout from './Checkout';
import Receipt from './Receipt';
import Scanner from './Scanner';
import WeightModal from './WeightModal';

const categories = ['الكل','مواد غذائية','مشروبات','ألبان','خضر وفواكه','تنظيف','مخبوزات'];
const statusStyle:Record<StockStatus,{dot:string;label:string}> = {
  ok:{dot:'bg-action',label:'متوفر'},low:{dot:'bg-warn',label:'مخزون منخفض'},expiring:{dot:'bg-warn',label:'قريب الانتهاء'},
  expired:{dot:'bg-danger',label:'دفعة منتهية'},out:{dot:'bg-danger',label:'نفد'},
};

type SR = {lang:string;interimResults:boolean;maxAlternatives:number;start():void;stop():void;
  onresult:((e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onerror:((e:{error:string})=>void)|null;onend:(()=>void)|null};
const SpeechCtor = (window as unknown as {SpeechRecognition?:new()=>SR;webkitSpeechRecognition?:new()=>SR});
const Recognition = SpeechCtor.SpeechRecognition ?? SpeechCtor.webkitSpeechRecognition;

function ProductCard({p,inCart,onPick}:{p:ProductView;inCart:number;onPick:()=>void}) {
  const s = statusStyle[p.status], out = p.stock<=0;
  return <button onClick={onPick} disabled={out} aria-label={`${p.name}، ${dz(p.sell_price)}، ${s.label}`}
    className={'card relative flex flex-col items-start gap-1 p-3 text-right transition-colors hover:border-brand disabled:opacity-50 '+(inCart?'!border-brand ring-1 ring-brand':'')}>
    <div className="flex w-full items-center justify-between gap-1">
      <span className="pill bg-canvas text-muted">{unitLabel[p.unit_type]}</span>
      <span className={'h-2.5 w-2.5 rounded-full '+s.dot} title={s.label} aria-hidden/>
    </div>
    <span className="line-clamp-2 min-h-10 text-sm font-semibold leading-5">{p.name}</span>
    <span className="tnum text-base font-bold text-brand-dark">{dz(p.sell_price)}{p.unit_type==='weight'&&<small className="font-normal text-muted"> /كغ</small>}</span>
    {p.old_price&&<span className="tnum text-xs text-muted line-through">{dz(p.old_price)}</span>}
    {inCart>0&&<span className="tnum absolute left-2 top-9 rounded-full bg-brand px-2 text-xs font-bold leading-5 text-surface">{inCart}</span>}
  </button>;
}

export default function Pos() {
  const inv = useInventory();
  const [query,setQuery] = useState(''), [cat,setCat] = useState('الكل');
  const [cart,setCart] = useState<{id:string;q:number}[]>([]);
  const [weightFor,setWeightFor] = useState<ProductView|null>(null);
  const [modal,setModal] = useState<null|'scan'|'checkout'|'cart'>(null);
  const [receiptId,setReceiptId] = useState<string|null>(null);
  const [busy,setBusy] = useState(false), [listening,setListening] = useState(false), [heard,setHeard] = useState('');
  const recRef = useRef<SR|null>(null);

  const views = inv?.views ?? [];
  const byId = useMemo(()=>new Map(views.map(v=>[v.id,v])),[views]);
  const lines:Line[] = cart.flatMap(c=>{const p=byId.get(c.id);return p?[{product:p,quantity:c.q}]:[]});
  const total = cartTotal(lines);
  const count = lines.length;
  const shown = views.filter(p=>(cat==='الكل'||p.category===cat)&&(!query||p.name.includes(query.trim())||p.barcode.includes(query.trim())))
    .sort((a,b)=>Number(b.stock>0)-Number(a.stock>0));

  const setQty = (id:string,q:number) => setCart(c=>q<=0?c.filter(x=>x.id!==id):c.some(x=>x.id===id)?c.map(x=>x.id===id?{...x,q}:x):[...c,{id,q}]);
  const add = (p:ProductView,q:number) => {
    const cur = cart.find(c=>c.id===p.id)?.q ?? 0, next = qty(cur+q);
    if (next>p.stock) { toast(`المخزون غير كاف: ${p.name}`,'error'); return false }
    setQty(p.id,next); return true;
  };
  const pick = (p:ProductView) => p.unit_type==='weight'?setWeightFor(p):add(p,1);

  const onCode = async (code:string) => {
    const p = byId.get((await db.products.where('barcode').equals(code).first())?.id ?? '');
    if (!p) { toast(`لا يوجد منتج بالرمز ${code}`,'error'); return }
    beep(); setModal(null); pick(p);
  };
  const onSearchEnter = () => {
    const q = query.trim(); if (!q) return;
    const exact = views.find(v=>v.barcode===q);
    if (exact) { beep(); pick(exact); setQuery(''); return }
    if (shown.length===1) { pick(shown[0]); setQuery('') }
  };

  const toggleVoice = () => {
    if (!Recognition) { toast('المتصفح لا يدعم الإدخال الصوتي — جرّب Chrome','error'); return }
    if (listening) { recRef.current?.stop(); return }
    const r = new Recognition(); recRef.current = r;
    r.lang = 'ar-DZ'; r.interimResults = false; r.maxAlternatives = 1;
    r.onresult = e => {
      const text = e.results[0][0].transcript; setHeard(text);
      const {found,missed} = parseVoice(text,views);
      let added = 0;
      for (const f of found) { const v = byId.get(f.p.id); if (v&&add(v,f.q)) added++ }
      if (added) { beep(); toast(`أضيف ${added} صنف من الأمر الصوتي`) }
      if (missed.length) toast(`لم أتعرف على: ${missed.join('، ')}`,'error');
    };
    r.onerror = e => { if (e.error!=='aborted') toast(e.error==='not-allowed'?'اسمح باستخدام الميكروفون':'تعذر التعرف على الصوت','error') };
    r.onend = () => setListening(false);
    setListening(true); setHeard(''); r.start();
  };

  const checkout = async (pays:Payment[],customerId:string|null) => {
    setBusy(true);
    const before = new Map(lines.map(l=>[l.product.id,l.product.stock]));
    try {
      const sale = await createSale(cart.map(c=>({product_id:c.id,quantity:c.q})),pays,customerId);
      setCart([]); setModal(null); setReceiptId(sale.id);
      afterSale(sale,before).catch(()=>{});
    } catch (e) { toast((e as Error).message,'error') }
    finally { setBusy(false) }
  };

  return <div className="lg:grid lg:grid-cols-[1fr_360px] lg:gap-4">
    <section className="flex min-w-0 flex-col gap-3 pb-[calc(var(--nav-h)+88px)] md:pb-24 lg:pb-0">
      <div className="flex items-center gap-2">
        <div className="md:hidden"><Logo compact/></div>
        <div className="relative flex-1">
          <Search size={18} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden/>
          <label htmlFor="pos-search" className="sr-only">بحث بالاسم أو الباركود</label>
          <input id="pos-search" className="field !pr-10" placeholder="ابحث بالاسم أو الباركود…" value={query} onChange={e=>setQuery(e.target.value)}
            onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&e.keyCode!==229)onSearchEnter()}}/>
        </div>
        <button className="btn !px-3" aria-label="ماسح الباركود" onClick={()=>setModal('scan')}><ScanBarcode size={20}/></button>
        <button className={listening?'btn-danger !px-3 animate-pulse':'btn !px-3'} aria-pressed={listening} aria-label={listening?'إيقاف الاستماع':'البيع بالصوت'} onClick={toggleVoice}>{listening?<MicOff size={20}/>:<Mic size={20}/>}</button>
      </div>
      {(listening||heard)&&<p role="status" className="card px-3 py-2 text-sm text-muted">{listening?'أستمع… قل مثلاً: "2 كيلو بطاطا و 3 خبز"':<>سمعت: <b className="text-ink">{heard}</b></>}</p>}

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" role="tablist" aria-label="الأصناف">
        {categories.map(c=><button key={c} role="tab" aria-selected={cat===c} onClick={()=>setCat(c)}
          className={'shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold '+(cat===c?'border-brand bg-brand text-surface':'border-line bg-surface text-muted hover:text-ink')}>{c}</button>)}
      </div>

      {!inv?<p className="py-10 text-center text-muted">جارٍ التحميل…</p>
        :shown.length===0?<p className="py-10 text-center text-muted">لا توجد منتجات مطابقة</p>
        :<div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {shown.map(p=><ProductCard key={p.id} p={p} inCart={cart.find(c=>c.id===p.id)?.q??0} onPick={()=>pick(p)}/>)}
        </div>}
    </section>

    <aside className="sticky top-4 hidden h-[calc(100dvh-2rem)] flex-col lg:flex">
      <div className="card flex min-h-0 flex-1 flex-col">
        <h2 className="flex items-center gap-2 border-b border-line px-4 py-3 font-bold"><ShoppingCart size={18} aria-hidden/>السلة</h2>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2"><Cart lines={lines} onSet={setQty} onClear={()=>setCart([])}/></div>
        <div className="border-t border-line p-4">
          <div className="tnum mb-3 flex items-baseline justify-between"><span className="text-muted">الإجمالي</span><b className="text-2xl">{dz(total)}</b></div>
          <button className="btn-go min-h-12 w-full text-base" disabled={!count} onClick={()=>setModal('checkout')}>إتمام البيع / الدفع</button>
        </div>
      </div>
    </aside>

    <div className="fixed inset-x-0 bottom-[calc(var(--nav-h)+env(safe-area-inset-bottom))] z-20 border-t border-line bg-surface px-3 py-2 md:bottom-0 md:right-60 lg:hidden">
      <div className="mx-auto flex max-w-3xl items-center gap-2">
        <button className="flex flex-1 items-center gap-2 rounded-card px-2 py-1 text-right hover:bg-canvas" onClick={()=>setModal('cart')} aria-label="عرض السلة">
          <span className="tnum relative flex h-10 w-10 items-center justify-center rounded-card bg-canvas"><ShoppingCart size={20} aria-hidden/>
            {count>0&&<span className="absolute -left-1 -top-1 min-w-5 rounded-full bg-brand px-1 text-center text-[11px] font-bold leading-5 text-surface">{count}</span>}</span>
          <span className="leading-tight"><span className="block text-xs text-muted">{count} صنف <ChevronUp size={12} className="inline" aria-hidden/></span><b className="tnum text-lg">{dz(total)}</b></span>
        </button>
        <button className="btn-go min-h-12 px-5 text-base" disabled={!count} onClick={()=>setModal('checkout')}>إتمام البيع / الدفع</button>
      </div>
    </div>

    {modal==='cart'&&<Modal title="السلة" onClose={()=>setModal(null)} footer={<button className="btn-go min-h-12 flex-1" disabled={!count} onClick={()=>setModal('checkout')}>الدفع <span className="tnum">{dz(total)}</span></button>}>
      <Cart lines={lines} onSet={setQty} onClear={()=>setCart([])}/></Modal>}
    {modal==='scan'&&<Scanner onCode={onCode} onClose={()=>setModal(null)}/>}
    {modal==='checkout'&&<Checkout total={total} busy={busy} onConfirm={checkout} onClose={()=>setModal(null)}/>}
    {weightFor&&<WeightModal product={weightFor} onClose={()=>setWeightFor(null)} onAdd={kg=>{if(add(weightFor,kg))setWeightFor(null)}}/>}
    {receiptId&&<Receipt saleId={receiptId} onClose={()=>setReceiptId(null)}/>}
  </div>;
}
