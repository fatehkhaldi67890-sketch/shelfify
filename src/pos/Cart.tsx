import {Minus,Plus,Trash2,ShoppingBasket} from 'lucide-react';
import type {ProductView} from '../db/hooks';
import {money,qty} from '../db/db';
import {dz,num,unitLabel} from '../utils/format';

export type Line = {product:ProductView;quantity:number};
export const cartTotal = (lines:Line[]) => money(lines.reduce((s,l)=>s+money(l.product.sell_price*l.quantity),0));

export default function Cart({lines,onSet,onClear}:{lines:Line[];onSet:(id:string,q:number)=>void;onClear:()=>void}) {
  if (!lines.length) return <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-sm text-muted">
    <ShoppingBasket size={32} aria-hidden/>السلة فارغة — اختر منتجاً أو امسح الباركود
  </div>;
  return <div>
    <div className="mb-2 flex items-center justify-between">
      <span className="text-sm font-semibold text-muted">{lines.length} صنف</span>
      <button className="btn-ghost !min-h-8 text-xs text-danger" onClick={onClear}>إفراغ السلة</button>
    </div>
    <ul className="divide-y divide-line">
      {lines.map(({product:p,quantity:q})=>{
        const step = p.unit_type==='weight'?0.25:1;
        return <li key={p.id} className="flex items-center gap-2 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{p.name}</p>
            <p className="tnum text-xs text-muted">{dz(p.sell_price)} × {num(q,3)} {unitLabel[p.unit_type]}</p>
          </div>
          <div className="flex items-center gap-1">
            <button className="btn !min-h-8 !px-2" aria-label={`إنقاص ${p.name}`} onClick={()=>onSet(p.id,qty(q-step))}>{q-step<=0?<Trash2 size={14}/>:<Minus size={14}/>}</button>
            <span className="tnum w-12 text-center text-sm font-bold">{num(q,3)}</span>
            <button className="btn !min-h-8 !px-2" aria-label={`زيادة ${p.name}`} disabled={q+step>p.stock} onClick={()=>onSet(p.id,qty(q+step))}><Plus size={14}/></button>
          </div>
          <b className="tnum w-20 text-left text-sm">{dz(money(p.sell_price*q))}</b>
        </li>;
      })}
    </ul>
  </div>;
}
