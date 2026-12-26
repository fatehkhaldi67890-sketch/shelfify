import {dateKey,type Product,type Contact} from '../db/db';

export type OcrItem = {name:string;quantity:number;buy_price:number;expiry_date:string};
export type OcrInvoice = {supplier_name:string;items:OcrItem[]};

const schema = {
  type:'OBJECT',
  properties:{
    supplier_name:{type:'STRING'},
    items:{type:'ARRAY',items:{type:'OBJECT',properties:{
      name:{type:'STRING'},quantity:{type:'NUMBER'},buy_price:{type:'NUMBER',description:'سعر شراء الوحدة بالدينار'},
      expiry_date:{type:'STRING',description:'YYYY-MM-DD أو فارغ'},
    },required:['name','quantity','buy_price']}},
  },
  required:['supplier_name','items'],
};

const toBase64 = (f:File) => new Promise<string>((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=()=>rej(r.error);r.readAsDataURL(f)});

export async function parseWithGemini(file:File, apiKey:string):Promise<OcrInvoice> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      contents:[{parts:[
        {text:'استخرج من صورة فاتورة المورد الجزائرية: اسم المورد، وكل الأصناف مع الكمية وسعر شراء الوحدة بالدينار وتاريخ انتهاء الصلاحية إن وجد. أعد JSON فقط.'},
        {inline_data:{mime_type:file.type||'image/jpeg',data:await toBase64(file)}},
      ]}],
      generationConfig:{responseMimeType:'application/json',responseSchema:schema,temperature:0},
    }),
  });
  if (!res.ok) throw new Error(`Gemini: ${res.status} ${(await res.json().catch(()=>({})))?.error?.message??''}`.trim());
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('لم يتمكن Gemini من قراءة الفاتورة');
  const parsed = JSON.parse(text) as OcrInvoice;
  return {supplier_name:parsed.supplier_name??'',items:(parsed.items??[]).filter(i=>i.name&&i.quantity>0&&i.buy_price>0).map(i=>({...i,expiry_date:/^\d{4}-\d{2}-\d{2}$/.test(i.expiry_date??'')?i.expiry_date:''}))};
}

/** محلل تجريبي واقعي يعمل دون مفتاح: يبني فاتورة من منتجات المورد الحقيقية مع رفع سعر أحدها. */
export function parseDemo(products:Product[], suppliers:Contact[], lastPrice:Map<string,number>):OcrInvoice {
  const iso = (d:number) => dateKey(Date.now()+d*864e5);
  const pick = (name:string) => products.find(p=>p.name.includes(name));
  const lines:[string,number,number,number][] = [['زيت عافية',12,1.12,320],['سكر سيفيتال',50,1.02,365],['طماطم مصبرة',24,1,400],['قهوة بونال',20,1.11,210]];
  const items:OcrItem[] = lines.flatMap(([n,q,f,d])=>{const p=pick(n);if(!p)return[];const base=lastPrice.get(p.id)??p.sell_price*0.82;
    return [{name:p.name,quantity:q,buy_price:Math.round(base*f),expiry_date:iso(d)}]});
  items.push({name:'عجائن صفاء 500غ',quantity:30,buy_price:95,expiry_date:iso(540)});
  return {supplier_name:suppliers.find(s=>s.name.includes('سيفيتال'))?.name ?? suppliers[0]?.name ?? 'مورد',items};
}

const norm = (s:string) => s.replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();
export function matchProduct(name:string, products:Product[]) {
  const n = norm(name);
  return products.find(p=>norm(p.name)===n) ?? products.find(p=>{const w=norm(p.name).split(' ').slice(0,2).join(' ');return n.includes(w)||norm(p.name).includes(n)});
}
