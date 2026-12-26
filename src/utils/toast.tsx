import {useSyncExternalStore} from 'react';
import {CheckCircle2,AlertTriangle,Info} from 'lucide-react';

type Toast = {id:number;text:string;tone:'ok'|'error'|'info'};
let toasts:Toast[] = [];
const listeners = new Set<()=>void>();
const emit = () => listeners.forEach(l=>l());

export function toast(text:string, tone:Toast['tone']='ok') {
  const t = {id:Date.now()+Math.random(),text,tone};
  toasts = [...toasts,t].slice(-3); emit();
  setTimeout(()=>{toasts=toasts.filter(x=>x.id!==t.id);emit()},3800);
}

export function Toaster() {
  const list = useSyncExternalStore(cb=>{listeners.add(cb);return()=>listeners.delete(cb)},()=>toasts);
  return <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-[70] flex flex-col items-center gap-2 px-3">
    {list.map(t=>{
      const Icon = t.tone==='ok'?CheckCircle2:t.tone==='error'?AlertTriangle:Info;
      return <div key={t.id} role="status" className={'pointer-events-auto flex max-w-md items-center gap-2 rounded-card px-4 py-3 text-sm font-semibold text-surface shadow-lg '+(t.tone==='ok'?'bg-ink':t.tone==='error'?'bg-danger':'bg-brand')}>
        <Icon size={18} aria-hidden/>{t.text}</div>;
    })}
  </div>;
}
