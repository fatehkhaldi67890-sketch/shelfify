import {useEffect,useRef,useState} from 'react';
import {BrowserMultiFormatReader} from '@zxing/browser';
export default function Scanner({onCode,onClose}:{onCode:(c:string)=>void;onClose:()=>void}){
  const video=useRef<HTMLVideoElement>(null),[err,setErr]=useState('');
  useEffect(()=>{let done=false;
    const run=new BrowserMultiFormatReader().decodeFromConstraints({video:{facingMode:'environment'}},video.current!,(r,_e,c)=>{
      if(r&&!done){done=true;c.stop();onCode(r.getText())}});
    run.catch(()=>setErr('تعذر فتح الكاميرا. اسمح بالوصول إليها وافتح التطبيق عبر https.'));
    return ()=>{done=true;run.then(c=>c.stop()).catch(()=>{})};
  },[]);
  return <div className="sheet"><video ref={video} className="w-full rounded-card" muted playsInline/><p className="text-danger">{err}</p><button className="btn w-full" onClick={onClose}>إغلاق</button></div>;
}
