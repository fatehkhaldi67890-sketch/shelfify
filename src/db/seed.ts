import {db,row,money,dateKey,type Product,type Batch,type Sale,type SaleItem,type SalePayment,type DebtTx,type Contact} from './db';

type BatchSeed = {buy:number;qty:number;days:number;supplier:0|1;receivedDaysAgo?:number};
type ProductSeed = {name:string;category:string;unit:Product['unit_type'];sell:number;min:number;batches:BatchSeed[]};

const products:ProductSeed[] = [
  {name:'حليب كونديا 1ل',category:'ألبان',unit:'piece',sell:120,min:12,batches:[{buy:98,qty:18,days:3,supplier:0,receivedDaysAgo:20},{buy:100,qty:40,days:18,supplier:0}]},
  {name:'ياغورت الصومام',category:'ألبان',unit:'piece',sell:35,min:24,batches:[{buy:27,qty:30,days:4,supplier:0,receivedDaysAgo:12},{buy:28,qty:48,days:21,supplier:0}]},
  {name:'جبن البقرة الضاحكة 16ق',category:'ألبان',unit:'piece',sell:290,min:6,batches:[{buy:240,qty:22,days:95,supplier:0}]},
  {name:'زيت عافية 5ل',category:'مواد غذائية',unit:'piece',sell:1150,min:6,batches:[{buy:960,qty:4,days:290,supplier:1,receivedDaysAgo:40},{buy:1040,qty:10,days:330,supplier:1}]},
  {name:'سكر سيفيتال 1كغ',category:'مواد غذائية',unit:'piece',sell:110,min:20,batches:[{buy:92,qty:85,days:360,supplier:1}]},
  {name:'طماطم مصبرة 800غ',category:'مواد غذائية',unit:'piece',sell:220,min:10,batches:[{buy:180,qty:14,days:24,supplier:1},{buy:185,qty:30,days:410,supplier:1}]},
  {name:'سميد مامة 10كغ',category:'مواد غذائية',unit:'box',sell:1250,min:5,batches:[{buy:1080,qty:12,days:170,supplier:1}]},
  {name:'قهوة بونال 250غ',category:'مشروبات',unit:'piece',sell:340,min:10,batches:[{buy:285,qty:3,days:200,supplier:1}]},
  {name:'حمود بوعلام سليكتو 1ل',category:'مشروبات',unit:'piece',sell:120,min:12,batches:[{buy:95,qty:36,days:120,supplier:0}]},
  {name:'ماء إفري 1.5ل (6)',category:'مشروبات',unit:'box',sell:240,min:5,batches:[{buy:195,qty:15,days:300,supplier:0}]},
  {name:'خبز',category:'مخبوزات',unit:'piece',sell:15,min:30,batches:[{buy:11,qty:120,days:1,supplier:0}]},
  {name:'كرواسون',category:'مخبوزات',unit:'piece',sell:40,min:10,batches:[{buy:28,qty:25,days:2,supplier:0}]},
  {name:'بطاطا',category:'خضر وفواكه',unit:'weight',sell:85,min:15,batches:[{buy:60,qty:70,days:16,supplier:1}]},
  {name:'طماطم طازجة',category:'خضر وفواكه',unit:'weight',sell:140,min:10,batches:[{buy:100,qty:28,days:6,supplier:1}]},
  {name:'تمر دقلة نور',category:'خضر وفواكه',unit:'weight',sell:750,min:5,batches:[{buy:590,qty:18,days:150,supplier:1}]},
  {name:'جافيل لاكروا 1ل',category:'تنظيف',unit:'piece',sell:130,min:10,batches:[{buy:98,qty:40,days:540,supplier:1}]},
  {name:'صابون إيزيس 1كغ',category:'تنظيف',unit:'piece',sell:380,min:6,batches:[{buy:310,qty:16,days:700,supplier:1}]},
];

const iso = (daysFromNow:number) => dateKey(Date.now()+daysFromNow*864e5);

export function seed() {
  return db.transaction('rw',db.tables,async () => {
    if (await db.products.count()) return;
    const now = Date.now(), day = 864e5;
    const suppliers:Contact[] = [
      {...row(),name:'مؤسسة الحضنة للتوزيع',phone:'0550123456',type:'supplier',current_balance:0,created_at:now-60*day},
      {...row(),name:'شركة سيفيتال للتوزيع - فرع البليدة',phone:'0661987654',type:'supplier',current_balance:0,created_at:now-60*day},
    ];
    const customers:Contact[] = [
      {...row(),name:'عمي رابح',phone:'0770112233',type:'customer',current_balance:0,created_at:now-90*day},
      {...row(),name:'سميرة بن علي',phone:'0555443322',type:'customer',current_balance:0,created_at:now-50*day},
      {...row(),name:'يوسف مقهى النجمة',phone:'0698765432',type:'customer',current_balance:0,created_at:now-30*day},
    ];
    await db.contacts.bulkAdd([...suppliers,...customers]);

    const productRows:Product[] = [], batchRows:Batch[] = [];
    products.forEach((p,i) => {
      const prod:Product = {...row(),barcode:`613${String(100000000+i*7919).slice(-10)}`,name:p.name,category:p.category,sell_price:p.sell,unit_type:p.unit,min_stock_alert:p.min,created_at:now-60*day};
      productRows.push(prod);
      for (const b of p.batches) batchRows.push({...row(),product_id:prod.id,supplier_id:suppliers[b.supplier].id,buy_price:b.buy,quantity_remaining:b.qty,expiry_date:iso(b.days),received_at:now-(b.receivedDaysAgo??5)*day});
    });
    await db.products.bulkAdd(productRows);
    await db.product_batches.bulkAdd(batchRows);

    // سجل مبيعات 6 أيام سابقة لعرض المنحنى ولوحة التحكم
    const sales:Sale[] = [], items:SaleItem[] = [], pays:SalePayment[] = [];
    let n = 1000;
    for (let d = 6; d >= 1; d--) {
      const count = 5 + ((d*7) % 5);
      for (let s = 0; s < count; s++) {
        const at = now - d*day - (s*47+30)*60e3;
        const saleId = row().id;
        let total = 0;
        for (let k = 0; k < 3; k++) {
          const idx = (d*3+s*5+k*7) % productRows.length;
          const p = productRows[idx], b = batchRows.find(x=>x.product_id===p.id)!;
          const q = p.unit_type==='weight' ? 1.5 : 1+((s+k)%3);
          total = money(total+p.sell_price*q);
          items.push({...row(),sync_status:'synced',sale_id:saleId,product_id:p.id,batch_id:b.id,quantity:q,unit_price:p.sell_price,buy_price_at_sale:b.buy_price});
        }
        const card = s%4===0 ? money(total*.6) : 0, mob = s%5===2 ? money(total-card) : 0;
        const cash = money(total-card-mob);
        for (const [method,amount] of [['cash',cash],['card_tpe',card],['mobile_transfer',mob]] as const)
          if (amount>0) pays.push({...row(),sync_status:'synced',sale_id:saleId,method,amount,reference_note:'',created_at:at});
        sales.push({...row(),sync_status:'synced',id:saleId,invoice_number:`SH-${n++}`,customer_id:null,total_amount:total,paid_amount:total,remaining_debt:0,created_at:at});
      }
    }
    await db.sales.bulkAdd(sales);
    await db.sale_items.bulkAdd(items);
    await db.sale_payments.bulkAdd(pays);

    // أرصدة افتتاحية للزبائن والموردين
    const opening:[Contact,number,number,string][] = [
      [customers[0],4850,42,'رصيد سابق - دفتر الكريدي'],
      [customers[1],1320,6,'مشتريات بالآجل'],
      [customers[2],2600,12,'طلبية المقهى'],
      [suppliers[0],18500,8,'فاتورة توريد ألبان'],
      [suppliers[1],42300,15,'فاتورة توريد مواد غذائية'],
    ];
    const txs:DebtTx[] = opening.map(([c,amount,ago,note])=>({...row(),contact_id:c.id,reference_id:null,transaction_type:'debt_add',amount,payment_method:'credit',note,created_at:now-ago*day}));
    txs.push({...row(),contact_id:customers[0].id,reference_id:null,transaction_type:'payment',amount:1000,payment_method:'cash',note:'تسديد جزئي',created_at:now-35*day});
    await db.debt_transactions.bulkAdd(txs);
    for (const [c,amount] of opening) {
      const paid = txs.filter(t=>t.contact_id===c.id&&t.transaction_type==='payment').reduce((s,t)=>s+t.amount,0);
      await db.contacts.update(c.id,{current_balance:money(amount-paid)});
    }
  });
}
