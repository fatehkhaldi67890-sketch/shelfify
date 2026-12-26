import type {Method,Product} from '../db/db';

export const dz = (n:number) => n.toLocaleString('fr-DZ',{maximumFractionDigits:2})+' دج';
export const num = (n:number,d=2) => n.toLocaleString('fr-DZ',{maximumFractionDigits:d});
export const methodLabel:Record<Method,string> = {cash:'نقدي',card_tpe:'بطاقة TPE',mobile_transfer:'بريدي موب',credit:'آجل / كريدي'};
export const unitLabel:Record<Product['unit_type'],string> = {piece:'قطعة',weight:'كغ',box:'علبة'};
export const dateTime = (t:number) => new Date(t).toLocaleString('ar-DZ',{dateStyle:'short',timeStyle:'short'});
export const dateOnly = (t:number|string) => new Date(t).toLocaleDateString('ar-DZ');
export const qtyText = (q:number,u:Product['unit_type']) => `${num(q,3)} ${unitLabel[u]}`;

export function waPhone(phone:string) {
  let p = phone.replace(/\D/g,'');
  if (p.startsWith('0')) p = '213'+p.slice(1);
  return p;
}
export function openWhatsApp(phone:string,text:string) {
  window.open(`https://wa.me/${waPhone(phone)}?text=${encodeURIComponent(text)}`,'_blank','noopener');
}
