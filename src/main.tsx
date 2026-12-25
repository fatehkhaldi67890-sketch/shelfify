import {StrictMode,useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import '@fontsource/cairo/400.css';
import '@fontsource/cairo/700.css';
import './index.css';
import {seed} from './db/seed';
import Pos from './pos/Pos';
import Inventory from './stock/Inventory';
import Ledger from './ledger/Ledger';
function App(){
  const [state,setState]=useState('loading'),[tab,setTab]=useState(0);
  useEffect(()=>{seed().then(()=>setState('ok')).catch(e=>setState('تعذر فتح قاعدة البيانات: '+e.message))},[]);
  if(state!=='ok') return <p className="p-4">{state==='loading'?'جارٍ التحميل…':state}</p>;
  return <><header className="flex items-center gap-2 px-3 pt-3"><img src="/logo.svg" alt="" className="h-10"/><div><b className="text-brand">Shelfify</b><small className="block text-muted">POS & INVENTORY</small></div></header><nav className="flex gap-2 px-3 pt-2">{['البيع','المخزون','الديون'].map((t,i)=><button key={t} className={'btn flex-1 '+(i===tab?'!border-brand text-brand':'')} onClick={()=>setTab(i)}>{t}</button>)}</nav>{tab===0?<Pos/>:tab===1?<Inventory/>:<Ledger/>}</>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>);
