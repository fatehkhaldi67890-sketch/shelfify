import {db,row,touch,money,qty,today,startOfDay,type Method,type CashClosure} from './db';

export type CartLine = {product_id:string; quantity:number};
export type Payment = {method:Exclude<Method,'credit'>; amount:number; reference_note?:string};

/** بيع ذري: أي خطأ يلغي كل العملية. يخصم المخزون حسب FEFO (الأقرب انتهاءً أولاً) دون الدفعات المنتهية. */
export function createSale(cart:CartLine[], payments:Payment[], customerId:string|null=null) {
  return db.transaction('rw',[db.products,db.product_batches,db.sales,db.sale_items,db.sale_payments,db.contacts,db.debt_transactions], async () => {
    if (!cart.length) throw new Error('السلة فارغة');
    const saleId = row().id;
    let total = 0;
    for (const line of cart) {
      const product = await db.products.get(line.product_id);
      if (!product || !(line.quantity>0)) throw new Error('سطر غير صالح في السلة');
      total = money(total + money(product.sell_price*line.quantity));
      const batches = await db.product_batches.where('[product_id+expiry_date]')
        .between([product.id,today()],[product.id,'\uffff'],true,true).toArray();
      let need = qty(line.quantity);
      for (const b of batches) {
        const take = Math.min(need,b.quantity_remaining);
        if (take<=0) continue;
        await db.product_batches.update(b.id,{quantity_remaining:qty(b.quantity_remaining-take),...touch()});
        await db.sale_items.add({...row(),sale_id:saleId,product_id:product.id,batch_id:b.id,quantity:take,unit_price:product.sell_price,buy_price_at_sale:b.buy_price});
        need = qty(need-take);
        if (!need) break;
      }
      if (need>0) throw new Error(`المخزون غير كاف: ${product.name}`);
    }
    if (payments.some(p=>!(p.amount>=0))) throw new Error('مبلغ دفع غير صالح');
    const paid = money(payments.reduce((s,p)=>s+p.amount,0));
    const debt = money(total-paid);
    if (debt<0) throw new Error('المدفوع أكبر من الفاتورة');
    const now = Date.now();
    const count = await db.sales.count();
    const invoice_number = `SH-${String(2000+count).padStart(5,'0')}`;
    if (debt>0) {
      const c = customerId ? await db.contacts.get(customerId) : undefined;
      if (!c || c.type!=='customer') throw new Error('اختر زبوناً لتسجيل الدين');
      await db.contacts.update(c.id,{current_balance:money(c.current_balance+debt),...touch()});
      await db.debt_transactions.add({...row(),contact_id:c.id,reference_id:saleId,transaction_type:'debt_add',amount:debt,payment_method:'credit',note:`فاتورة ${invoice_number}`,created_at:now});
    }
    const all = [...payments,...(debt>0?[{method:'credit' as const,amount:debt,reference_note:''}]:[])];
    for (const p of all) if (p.amount>0)
      await db.sale_payments.add({...row(),sale_id:saleId,method:p.method,amount:p.amount,reference_note:p.reference_note??'',created_at:now});
    const sale = {id:saleId,invoice_number,customer_id:customerId,total_amount:total,paid_amount:paid,remaining_debt:debt,created_at:now,...touch()};
    await db.sales.add(sale);
    return sale;
  });
}

export function payDebt(contactId:string, amount:number, method:Payment['method'], note='تسديد') {
  return db.transaction('rw',[db.contacts,db.debt_transactions], async () => {
    const c = await db.contacts.get(contactId);
    if (!c || !(amount>0) || amount>c.current_balance+0.001) throw new Error('مبلغ التسديد غير صالح');
    await db.contacts.update(c.id,{current_balance:money(c.current_balance-amount),...touch()});
    await db.debt_transactions.add({...row(),contact_id:c.id,reference_id:null,transaction_type:'payment',amount,payment_method:method,note,created_at:Date.now()});
  });
}

export async function stockMap() {
  const m = new Map<string,number>();
  for (const b of await db.product_batches.toArray()) m.set(b.product_id,qty((m.get(b.product_id)??0)+b.quantity_remaining));
  return m;
}

export type RegisterSummary = Omit<CashClosure,'id'|'created_at'|'opening_float'|'counted_cash'|'difference'|'expected_cash'|'updated_at'|'sync_status'>;

/** ملخص الصندوق منذ آخر إغلاق اليوم (أو منذ بداية اليوم). */
export async function registerSummary():Promise<RegisterSummary> {
  const last = await db.cash_closures.orderBy('created_at').last();
  const opened_at = Math.max(startOfDay(), last?.created_at ?? 0);
  const sales = await db.sales.where('created_at').aboveOrEqual(opened_at).toArray();
  const ids = sales.map(s=>s.id);
  const pays = await db.sale_payments.where('sale_id').anyOf(ids).toArray();
  const items = await db.sale_items.where('sale_id').anyOf(ids).toArray();
  const sum = (m:Method) => money(pays.filter(p=>p.method===m).reduce((s,p)=>s+p.amount,0));
  const collected = (await db.debt_transactions.where('created_at').aboveOrEqual(opened_at).toArray())
    .filter(t=>t.transaction_type==='payment'&&t.payment_method==='cash');
  const customerIds = new Set((await db.contacts.where('type').equals('customer').primaryKeys()) as string[]);
  return {
    opened_at, invoices:sales.length,
    total_sales:money(sales.reduce((s,x)=>s+x.total_amount,0)),
    cash_sales:sum('cash'), card_total:sum('card_tpe'), mobile_total:sum('mobile_transfer'), credit_total:sum('credit'),
    debt_collected_cash:money(collected.filter(t=>customerIds.has(t.contact_id)).reduce((s,t)=>s+t.amount,0)),
    net_profit:money(items.reduce((s,i)=>s+i.quantity*(i.unit_price-i.buy_price_at_sale),0)),
  };
}

export async function closeRegister(opening_float:number, counted_cash:number) {
  if (!(opening_float>=0) || !(counted_cash>=0)) throw new Error('أدخل مبالغ صحيحة');
  const s = await registerSummary();
  const expected_cash = money(opening_float + s.cash_sales + s.debt_collected_cash);
  const closure:CashClosure = {...row(),...s,created_at:Date.now(),opening_float,counted_cash,expected_cash,difference:money(counted_cash-expected_cash)};
  await db.cash_closures.add(closure);
  return closure;
}
