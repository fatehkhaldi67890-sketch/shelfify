import {useEffect,useRef,useState} from 'react';
import {BrowserMultiFormatReader} from '@zxing/browser';
import {CameraOff,ScanBarcode} from 'lucide-react';
import Modal from '../components/Modal';

export default function Scanner({onCode,onClose,title='مسح الباركود'}:{onCode:(c:string)=>void;onClose:()=>void;title?:string}) {
  const video = useRef<HTMLVideoElement>(null), [err,setErr] = useState(''), [code,setCode] = useState('');
  const cb = useRef(onCode); cb.current = onCode;
  useEffect(()=>{
    let done = false;
    const run = new BrowserMultiFormatReader().decodeFromConstraints({video:{facingMode:'environment'}},video.current!,(r,_e,c)=>{
      if (r&&!done) { done = true; c.stop(); cb.current(r.getText()) }
    });
    run.catch(()=>setErr('تعذر فتح الكاميرا — اسمح بالوصول إليها، أو أدخل الرمز يدوياً.'));
    return ()=>{done = true; run.then(c=>c.stop()).catch(()=>{})};
  },[]);
  const submit = () => { if (code.trim()) cb.current(code.trim()) };
  return <Modal title={title} onClose={onClose}>
    <div className="relative overflow-hidden rounded-card bg-ink">
      <video ref={video} className="aspect-video w-full object-cover" muted playsInline/>
      {err?<div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-sm text-surface"><CameraOff aria-hidden/>{err}</div>
        :<div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 bg-danger" aria-hidden/>}
    </div>
    <form className="mt-4 flex gap-2" onSubmit={e=>{e.preventDefault();submit()}}>
      <label className="sr-only" htmlFor="manual-code">إدخال الباركود يدوياً</label>
      <input id="manual-code" className="field tnum" dir="ltr" inputMode="numeric" placeholder="أو أدخل رقم الباركود" value={code} onChange={e=>setCode(e.target.value)}/>
      <button className="btn-brand shrink-0"><ScanBarcode size={18} aria-hidden/>إضافة</button>
    </form>
  </Modal>;
}
