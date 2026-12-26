import {db,type Sale} from '../db/db';
import {inventorySnapshot,type ProductView,type ExpiringBatch} from '../db/hooks';
import {autoAlert,debtAlert,stockReport,type StockLine,type ExpiryLine} from './telegram';
import {qtyText,dateOnly} from './format';
import {toast} from './toast';

export const toStockLines = (v:ProductView[]):StockLine[] => v.map(p=>({name:p.name,stock:qtyText(p.stock,p.unit_type),min:qtyText(p.min_stock_alert,p.unit_type)}));
export const toExpiryLines = (e:ExpiringBatch[]):ExpiryLine[] => e.map(x=>({name:x.product.name,qty:qtyText(x.batch.quantity_remaining,x.product.unit_type),days:x.days,date:dateOnly(x.batch.expiry_date)}));

function report(r:Awaited<ReturnType<typeof autoAlert>>, label:string) {
  if (!r) return;
  if (!r.ok) toast(`تعذر إرسال ${label}: ${r.error}`,'error');
  else if (r.queued) toast(`${label} محفوظ وسيُرسل عند عودة الاتصال`,'info');
}

/** تنبيهات تلقائية بعد البيع: دين جديد، ونزول منتج تحت حد التنبيه. */
export async function afterSale(sale:Sale, stockBefore:Map<string,number>) {
  if (sale.remaining_debt>0 && sale.customer_id) {
    const c = await db.contacts.get(sale.customer_id);
    if (c) report(await autoAlert('debt',debtAlert({customer:c.name,invoice:sale.invoice_number,debt:sale.remaining_debt,balance:c.current_balance})),'تنبيه الدين');
  }
  const {views} = await inventorySnapshot();
  const crossed = views.filter(v=>stockBefore.has(v.id) && v.stock<=v.min_stock_alert && (stockBefore.get(v.id)??0)>v.min_stock_alert);
  if (crossed.length) report(await autoAlert('stock',stockReport(toStockLines(crossed),[])),'تنبيه المخزون');
}
