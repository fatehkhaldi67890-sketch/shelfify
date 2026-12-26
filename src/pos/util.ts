import type {Product} from '../db/db';

export function beep() {
  try {
    const a = new AudioContext(), o = a.createOscillator(), g = a.createGain();
    o.frequency.value = 1050; g.gain.value = 0.15;
    o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime+0.09);
    o.onended = () => a.close();
  } catch { /* الصوت غير متاح */ }
}

const norm = (s:string) => s.replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي')
  .replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[,،]/g,' ، ').trim();
const words:Record<string,number> = {'واحد':1,'وحده':1,'زوج':2,'اثنين':2,'جوج':2,'ثلاثه':3,'تلاته':3,'اربعه':4,'خمسه':5,'سته':6,'عشره':10,'نص':.5,'نصف':.5,'ربع':.25};
const units = /^(كيلو|كغ|كلغ|كيلوغرام|غرام|قطعه|علبه|حبه|حبات)$/;

/** يفسّر جملة مثل "2 كيلو بطاطا و 3 خبز". الأسماء الملتبسة أو غير المعروفة تُعاد في missed. */
export function parseVoice(text:string, products:Product[]) {
  const found:{p:Product;q:number}[] = [], missed:string[] = [];
  const parts = norm(text).split(/\s+و\s*(?=\d|نص|ربع|كيلو|واحد|وحده|زوج|جوج|اثنين|ثلاث|تلات|اربع|خمس|ست|عشر)|\s*،\s*/).filter(s=>s.trim());
  for (const part of parts) {
    let t = part.split(/\s+/).filter(Boolean), q = 1, grams = false;
    const n = Number(t[0]);
    if (t.length && (words[t[0]]!==undefined || n>0)) { q = words[t[0]] ?? n; t = t.slice(1) }
    if (t[0]&&units.test(t[0])) { grams = t[0]==='غرام'; t = t.slice(1) }
    if (grams) q = q/1000;
    const tokens = t.map(w=>w.replace(/^ال/,''));
    const hits = products.filter(p=>tokens.length&&tokens.every(w=>norm(p.name).includes(w)));
    const exact = hits.filter(p=>norm(p.name).split(/\s+/)[0].replace(/^ال/,'')===tokens[0]);
    const pick = hits.length===1?hits[0]:exact.length===1?exact[0]:undefined;
    if (pick) found.push({p:pick,q}); else missed.push(part);
  }
  return {found,missed};
}
