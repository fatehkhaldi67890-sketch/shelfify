import {ShoppingCart,Package,Users,LayoutDashboard,WifiOff,type LucideIcon} from 'lucide-react';
import {useSyncExternalStore} from 'react';
import Logo from './Logo';
import {useBadges} from '../db/hooks';

export type Tab = 'pos'|'inventory'|'ledger'|'dashboard';
const tabs:{id:Tab;label:string;icon:LucideIcon;badge?:'inventory'|'ledger';tone?:string}[] = [
  {id:'pos',label:'الكاشير',icon:ShoppingCart},
  {id:'inventory',label:'المخزون',icon:Package,badge:'inventory',tone:'bg-warn text-ink'},
  {id:'ledger',label:'الديون',icon:Users,badge:'ledger',tone:'bg-danger text-surface'},
  {id:'dashboard',label:'لوحة التحكم',icon:LayoutDashboard},
];

function useOnline() {
  return useSyncExternalStore(cb=>{window.addEventListener('online',cb);window.addEventListener('offline',cb);return()=>{window.removeEventListener('online',cb);window.removeEventListener('offline',cb)}},()=>navigator.onLine);
}

function Badge({n,tone}:{n:number;tone:string}) {
  if (!n) return null;
  return <span className={'tnum absolute left-[calc(50%+4px)] top-1.5 min-w-5 rounded-full px-1.5 text-center text-[11px] font-bold leading-5 md:static md:mr-auto '+tone}>{n>99?'99+':n}</span>;
}

export default function Nav({tab,onChange}:{tab:Tab;onChange:(t:Tab)=>void}) {
  const badges = useBadges(), online = useOnline();
  return <>
    <aside className="fixed inset-y-0 right-0 z-30 hidden w-60 flex-col border-l border-line bg-surface p-4 md:flex">
      <Logo/>
      <nav aria-label="التنقل الرئيسي" className="mt-8 flex flex-col gap-1">
        {tabs.map(t=>{const active=t.id===tab;return <button key={t.id} aria-current={active?'page':undefined} onClick={()=>onChange(t.id)}
          className={'relative flex min-h-11 items-center gap-3 rounded-card px-3 text-sm font-semibold transition-colors '+(active?'bg-brand/10 text-brand-dark':'text-muted hover:bg-canvas hover:text-ink')}>
          <t.icon size={20} aria-hidden/>{t.label}{t.badge&&<Badge n={badges[t.badge]} tone={t.tone!}/>}
        </button>})}
      </nav>
      <div className={'mt-auto flex items-center gap-2 rounded-card border border-line px-3 py-2 text-xs font-semibold '+(online?'text-action':'text-warn')}>
        <span className={'h-2 w-2 rounded-full '+(online?'bg-action':'bg-warn')} aria-hidden/>{online?'متصل — المزامنة جاهزة':'وضع عدم الاتصال'}
      </div>
    </aside>
    {!online&&<div role="status" className="fixed inset-x-0 top-0 z-40 flex items-center justify-center gap-2 bg-warn py-1 text-xs font-bold text-ink md:hidden"><WifiOff size={14} aria-hidden/>وضع عدم الاتصال — البيانات محفوظة محلياً</div>}
    <nav aria-label="التنقل الرئيسي" className="fixed inset-x-0 bottom-0 z-30 grid h-[calc(var(--nav-h)+env(safe-area-inset-bottom))] grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      {tabs.map(t=>{const active=t.id===tab;return <button key={t.id} aria-current={active?'page':undefined} onClick={()=>onChange(t.id)}
        className={'relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold '+(active?'text-brand':'text-muted')}>
        {active&&<span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-brand" aria-hidden/>}
        <t.icon size={22} aria-hidden strokeWidth={active?2.4:2}/>{t.label}{t.badge&&<Badge n={badges[t.badge]} tone={t.tone!}/>}
      </button>})}
    </nav>
  </>;
}
