import {StrictMode,useCallback,useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import '@fontsource/cairo/400.css';
import '@fontsource/cairo/600.css';
import '@fontsource/cairo/700.css';
import './index.css';
import {seed} from './db/seed';
import Nav,{type Tab} from './components/Nav';
import {Toaster,toast} from './utils/toast';
import {startQueueWatcher} from './utils/telegram';
import Pos from './pos/Pos';
import Inventory,{type InventoryIntent} from './stock/Inventory';
import Ledger from './ledger/Ledger';
import Dashboard from './dashboard/Dashboard';

function App() {
  const [state,setState] = useState('loading'), [tab,setTab] = useState<Tab>('pos'), [intent,setIntent] = useState<InventoryIntent>(null);
  useEffect(()=>{seed().then(()=>setState('ok')).catch(e=>setState('تعذر فتح قاعدة البيانات: '+e.message))},[]);
  useEffect(()=>startQueueWatcher(n=>toast(`أُرسلت ${n} رسائل تيليغرام كانت في الانتظار`,'info')),[]);
  const done = useCallback(()=>setIntent(null),[]);
  if (state!=='ok') return <p className="p-6 text-center text-muted">{state==='loading'?'جارٍ تجهيز Shelfify…':state}</p>;
  return <>
    <Nav tab={tab} onChange={t=>{setTab(t);window.scrollTo(0,0)}}/>
    <main className="mx-auto max-w-[1400px] px-4 pt-4 md:pr-64">
      {tab==='pos'?<Pos/>:tab==='inventory'?<Inventory intent={intent} onIntentDone={done}/>:tab==='ledger'?<Ledger/>:<Dashboard onGo={i=>{setIntent(i);setTab('inventory')}}/>}
    </main>
    <Toaster/>
  </>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>);
