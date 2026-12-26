import {useEffect,useId,useRef,type ReactNode} from 'react';
import {X} from 'lucide-react';

export default function Modal({title,onClose,children,footer,wide=false,subtitle}:{title:ReactNode;subtitle?:ReactNode;onClose:()=>void;children:ReactNode;footer?:ReactNode;wide?:boolean}) {
  const id = useId(), ref = useRef<HTMLDivElement>(null), close = useRef(onClose);
  close.current = onClose;
  useEffect(()=>{
    const prev = document.activeElement as HTMLElement|null;
    ref.current?.focus();
    const h = (e:KeyboardEvent)=>{if(e.key==='Escape')close.current()};
    window.addEventListener('keydown',h);
    document.body.style.overflow='hidden';
    return ()=>{window.removeEventListener('keydown',h);document.body.style.overflow='';prev?.focus?.()};
  },[]);
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 md:items-center md:p-6" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id}
      className={'flex max-h-[92dvh] w-full animate-rise flex-col rounded-t-2xl border border-line bg-surface outline-none md:rounded-card '+(wide?'md:max-w-3xl':'md:max-w-lg')}>
      <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
        <div><h2 id={id} className="text-base font-bold text-ink">{title}</h2>{subtitle&&<p className="text-xs text-muted">{subtitle}</p>}</div>
        <button className="btn-ghost !min-h-9 !px-2" aria-label="إغلاق" onClick={onClose}><X size={18}/></button>
      </header>
      <div className="flex-1 overflow-y-auto p-4">{children}</div>
      {footer&&<footer className="flex gap-2 border-t border-line px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</footer>}
    </div>
  </div>;
}
