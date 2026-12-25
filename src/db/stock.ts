import {db,row,touch,money,qty,type Product} from './db';

export function receive(o:{product_id:string;create?:Pick<Product,'name'|'barcode'|'category'|'unit_type'|'sell_price'|'min_stock_alert'>;quantity:number;buy_price:number;expiry_date:string;supplier_id:string|null;onCredit:boolean}){
  return db.transaction('rw',[db.products,db.product_batches,db.contacts,db.debt_transactions],async()=>{
    if(!(o.quantity>0)||!(o.buy_price>0)) throw new Error('أدخل الكمية وسعر الشراء');
    let id=o.product_id;
    if(!id){
      const c=o.create!;
      if(!c.name||!(c.sell_price>0)) throw new Error('أدخل اسم المنتج وسعر البيع');
      const p={...row(),...c,barcode:c.barcode||'N'+Date.now(),created_at:Date.now()};
      await db.products.add(p); id=p.id;
    }
    const batch={...row(),product_id:id,supplier_id:o.supplier_id,buy_price:o.buy_price,quantity_remaining:o.quantity,expiry_date:o.expiry_date||'9999-12-31',received_at:Date.now()};
    await db.product_batches.add(batch);
    if(o.onCredit){
      const s=o.supplier_id?await db.contacts.get(o.supplier_id):undefined;
      if(!s) throw new Error('اختر المورد لتسجيل الدين');
      const amount=money(o.quantity*o.buy_price);
      await db.contacts.update(s.id,{current_balance:money(s.current_balance+amount),...touch()});
      await db.debt_transactions.add({...row(),contact_id:s.id,reference_id:batch.id,transaction_type:'debt_add',amount,payment_method:'credit',note:'شراء بضاعة',created_at:Date.now()});
    }
  });
}
export function setStock(productId:string,real:number,reason:'count'|'expired',batchId?:string){
  return db.transaction('rw',[db.product_batches,db.stock_counts],async()=>{
    const all=await db.product_batches.where('product_id').equals(productId).sortBy('expiry_date');
    const bs=batchId?all.filter(b=>b.id===batchId):all;
    if(!bs.length||!(real>=0)) throw new Error('كمية غير صالحة');
    const difference=qty(real-bs.reduce((s,b)=>s+b.quantity_remaining,0));
    let need=-difference,loss=0;
    if(difference>0){const b=bs[bs.length-1];await db.product_batches.update(b.id,{quantity_remaining:qty(b.quantity_remaining+difference),...touch()})}
    for(const b of bs){
      const take=Math.min(need,b.quantity_remaining); if(take<=0) continue;
      await db.product_batches.update(b.id,{quantity_remaining:qty(b.quantity_remaining-take),...touch()});
      need=qty(need-take); loss+=take*b.buy_price;
    }
    await db.stock_counts.add({...row(),product_id:productId,difference,loss:money(loss),reason,created_at:Date.now()});
  });
}
