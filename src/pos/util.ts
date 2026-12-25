import type {Product} from '../db/db';
export const dz=(n:number)=>n.toLocaleString('fr-DZ',{maximumFractionDigits:2})+' دج';
export function beep(){const a=new AudioContext(),o=a.createOscillator();o.frequency.value=900;o.connect(a.destination);o.start();o.stop(a.currentTime+.08);o.onended=()=>a.close()}
const norm=(s:string)=>s.replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).trim();
const words:Record<string,number>={'واحد':1,'زوج':2,'اثنين':2,'ثلاثه':3,'اربعه':4,'خمسه':5,'نصف':.5,'ربع':.25};
/** "2 كيلو بطاطا و3 خبز" — الاسم الملتبس لا يضاف */
export function parseVoice(text:string,products:Product[]){
  const found:{p:Product;q:number}[]=[],missed:string[]=[];
  for(const part of norm(text).split(/\s+و\s*(?=\d|نصف|ربع|كيلو|واحد|زوج|اثنين|ثلاث|اربع|خمس)|[،,]/)){
    let t=part.split(/\s+/).filter(Boolean),q=1;
    if(t.length && (words[t[0]]||Number(t[0]))) q=words[t.shift()!]??Number(part.trim().split(/\s+/)[0]);
    if(/^(كيلو|كغ)/.test(t[0]??'')) t=t.slice(1);
    const hits=products.filter(p=>t.length&&t.every(w=>norm(p.name).includes(w)));
    if(hits.length===1) found.push({p:hits[0],q}); else missed.push(part);
  }
  return {found,missed};
}
