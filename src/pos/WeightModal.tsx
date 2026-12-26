import {useState} from 'react';
import Modal from '../components/Modal';
import type {ProductView} from '../db/hooks';
import {qty} from '../db/db';
import {dz,num} from '../utils/format';

const presets = [0.25,0.5,0.75,1,1.5,2,2.5,3];

export default function WeightModal({product,onAdd,onClose}:{product:ProductView;onAdd:(kg:number)=>void;onClose:()=>void}) {
  const [mode,setMode] = useState<'kg'|'g'|'dzd'>('kg'), [val,setVal] = useState('');
  const n = Number(val.replace(',','.'));
  const kg = !(n>0)?0:qty(mode==='kg'?n:mode==='g'?n/1000:n/product.sell_price);
  const over = kg>product.stock;
  const add = (k:number) => { if (k>0&&k<=product.stock) onAdd(k) };
  return <Modal title={product.name} subtitle={<span className="tnum">{dz(product.sell_price)} / كغ — المتوفر {num(product.stock,3)} كغ</span>} onClose={onClose}
    footer={<button className="btn-go flex-1" disabled={!kg||over} onClick={()=>add(kg)}>إضافة {kg?<span className="tnum">{num(kg,3)} كغ = {dz(kg*product.sell_price)}</span>:''}</button>}>
    <div className="grid grid-cols-4 gap-2">
      {presets.map(p=><button key={p} disabled={p>product.stock} className="btn tnum flex-col !gap-0 py-2" onClick={()=>add(p)}>
        <span>{num(p)} كغ</span><span className="text-xs font-normal text-muted">{dz(p*product.sell_price)}</span></button>)}
    </div>
    <div role="radiogroup" aria-label="طريقة الإدخال" className="mt-4 grid grid-cols-3 gap-1 rounded-card bg-canvas p-1">
      {([['kg','كيلوغرام'],['g','غرام'],['dzd','مبلغ (دج)']] as const).map(([k,l])=>
        <button key={k} role="radio" aria-checked={mode===k} onClick={()=>setMode(k)} className={'min-h-9 rounded-lg text-sm font-semibold '+(mode===k?'bg-surface text-brand-dark shadow-sm':'text-muted')}>{l}</button>)}
    </div>
    <label className="label mt-3" htmlFor="w-in">{mode==='dzd'?'المبلغ المطلوب بالدينار':'الكمية'}</label>
    <input id="w-in" autoFocus className="field tnum text-lg" inputMode="decimal" value={val} onChange={e=>setVal(e.target.value)}
      onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&e.keyCode!==229)add(kg)}} placeholder={mode==='kg'?'1.25':mode==='g'?'750':'200'}/>
    {over&&<p className="mt-2 text-sm font-semibold text-danger">الكمية أكبر من المتوفر</p>}
  </Modal>;
}
