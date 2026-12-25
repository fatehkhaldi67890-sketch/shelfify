import {db,row,type Product} from './db';

// الاسم، الفئة، الوحدة، البيع، الشراء، الكمية، أيام الصلاحية — أسعار تجريبية
const items:[string,string,Product['unit_type'],number,number,number,number][] = [
 ['حليب مبستر كيس 1ل','ألبان','piece',25,23,60,3],
 ['ياغورت الصومام','ألبان','piece',30,25,80,12],
 ['جبن البقرة الضاحكة 16 قطعة','ألبان','piece',260,225,30,120],
 ['خبز','مخبزة','piece',15,12,100,1],
 ['سميد 10كغ','مواد أساسية','piece',600,540,25,180],
 ['سكر سيفيتال 1كغ','مواد أساسية','piece',95,86,70,365],
 ['زيت المائدة 5ل','مواد أساسية','piece',650,600,20,300],
 ['طماطم مصبرة 800غ','معلبات','piece',190,160,40,400],
 ['عجائن 500غ','مواد أساسية','piece',60,48,90,270],
 ['قهوة أروما 250غ','مشروبات','piece',280,240,35,200],
 ['حمود بوعلام 1ل','مشروبات','piece',100,82,48,90],
 ['ماء معدني 1.5ل (كرتون 6)','مشروبات','box',210,175,4,240],
 ['بطاطا','خضر','weight',80,60,50,14],
 ['بصل','خضر','weight',70,50,30,25],
 ['تمر دقلة نور','فواكه','weight',600,480,15,150],
];

export function seed() {
  return db.transaction('rw',[db.contacts,db.products,db.product_batches], async () => {
    if (await db.products.count()) return;
    const now = Date.now();
    const supplier = {...row(),name:'مؤسسة التوزيع',phone:'',type:'supplier' as const,current_balance:0,created_at:now};
    await db.contacts.bulkAdd([supplier,
      {...row(),name:'كريم',phone:'',type:'customer',current_balance:0,created_at:now},
      {...row(),name:'أمينة',phone:'',type:'customer',current_balance:0,created_at:now}]);
    for (const [i,[name,category,unit_type,sell_price,buy_price,quantity,days]] of items.entries()) {
      const p = {...row(),barcode:`613000000${100+i}`,name,category,unit_type,sell_price,min_stock_alert:5,created_at:now};
      await db.products.add(p);
      await db.product_batches.add({...row(),product_id:p.id,supplier_id:supplier.id,buy_price,quantity_remaining:quantity,
        expiry_date:new Date(now+days*864e5).toLocaleDateString('en-CA'),received_at:now});
    }
  });
}
