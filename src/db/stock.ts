import {db,row,touch,money,qty,type Product} from './db';

type NewProduct = Pick<Product,'name'|'barcode'|'category'|'unit_type'|'sell_price'|'min_stock_alert'>;
export type ReceiveLine = {product_id:string;create?:NewProduct;quantity:number;buy_price:number;expiry_date:string};

async function addLine(o:ReceiveLine, supplier_id:string|null) {
  if (!(o.quantity>0)||!(o.buy_price>0)) throw new Error('أدخل الكمية وسعر الشراء');
  let id = o.product_id;
  if (!id) {
    const c = o.create!;
    if (!c.name||!(c.sell_price>0)) throw new Error('أدخل اسم المنتج وسعر البيع');
    const p = {...row(),...c,barcode:c.barcode||'N'+Date.now()+Math.floor(Math.random()*1000),created_at:Date.now()};
    await db.products.add(p); id = p.id;
  }
  const batch = {...row(),product_id:id,supplier_id,buy_price:o.buy_price,quantity_remaining:o.quantity,expiry_date:o.expiry_date||'9999-12-31',received_at:Date.now()};
  await db.product_batches.add(batch);
  return money(o.quantity*o.buy_price);
}

/** استلام بضاعة (سطر أو فاتورة كاملة) في معاملة واحدة، مع تسجيل دين المورد عند الحاجة. */
export function receive(lines:ReceiveLine[], supplier_id:string|null, onCredit:boolean, note='شراء بضاعة') {
  return db.transaction('rw',[db.products,db.product_batches,db.contacts,db.debt_transactions],async()=>{
    if (!lines.length) throw new Error('لا توجد أسطر');
    let total = 0;
    for (const l of lines) total = money(total + await addLine(l,supplier_id));
    if (onCredit) {
      const s = supplier_id ? await db.contacts.get(supplier_id) : undefined;
      if (!s) throw new Error('اختر المورد لتسجيل الدين');
      await db.contacts.update(s.id,{current_balance:money(s.current_balance+total),...touch()});
      await db.debt_transactions.add({...row(),contact_id:s.id,reference_id:null,transaction_type:'debt_add',amount:total,payment_method:'credit',note,created_at:Date.now()});
    }
    return total;
  });
}

export function setStock(productId:string,real:number,reason:'count'|'expired'|'waste',batchId?:string){
  return db.transaction('rw',[db.product_batches,db.stock_counts],async()=>{
    const all = await db.product_batches.where('product_id').equals(productId).sortBy('expiry_date');
    const bs = batchId?all.filter(b=>b.id===batchId):all;
    if (!bs.length||!(real>=0)) throw new Error('كمية غير صالحة');
    const difference = qty(real-bs.reduce((s,b)=>s+b.quantity_remaining,0));
    let need = -difference, loss = 0;
    if (difference>0) {const b=bs[bs.length-1];await db.product_batches.update(b.id,{quantity_remaining:qty(b.quantity_remaining+difference),...touch()})}
    for (const b of bs) {
      const take = Math.min(need,b.quantity_remaining); if (take<=0) continue;
      await db.product_batches.update(b.id,{quantity_remaining:qty(b.quantity_remaining-take),...touch()});
      need = qty(need-take); loss += take*b.buy_price;
    }
    await db.stock_counts.add({...row(),product_id:productId,difference,loss:money(loss),reason,created_at:Date.now()});
    return {difference,loss:money(loss)};
  });
}

export async function lastBuyPrice(productId:string) {
  const bs = await db.product_batches.where('product_id').equals(productId).toArray();
  return bs.sort((a,b)=>b.received_at-a.received_at)[0]?.buy_price;
}
