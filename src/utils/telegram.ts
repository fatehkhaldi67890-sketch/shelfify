import {getSettings,type Alerts} from './settings';
import {dz,dateTime,methodLabel} from './format';
import type {CashClosure,Method} from '../db/db';

const QUEUE_KEY = 'shelfify_tg_queue';
type Queued = {text:string;at:number};
export type SendResult = {ok:true;queued?:boolean}|{ok:false;error:string};

export const esc = (s:string) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const readQueue = ():Queued[] => {try{return JSON.parse(localStorage.getItem(QUEUE_KEY)??'[]')}catch{return []}};
const writeQueue = (q:Queued[]) => localStorage.setItem(QUEUE_KEY,JSON.stringify(q.slice(-50)));
export const queueSize = () => readQueue().length;

export function isConfigured() {
  const s = getSettings();
  return !!(s.telegram_bot_token && s.telegram_chat_id);
}

async function post(text:string):Promise<SendResult> {
  const {telegram_bot_token:token,telegram_chat_id:chat} = getSettings();
  if (!token||!chat) return {ok:false,error:'أدخل رمز البوت ومعرّف المحادثة في الإعدادات'};
  const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`,{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({chat_id:chat,text,parse_mode:'HTML',disable_web_page_preview:true}),
  });
  const data = await res.json().catch(()=>({})) as {ok?:boolean;description?:string};
  if (!res.ok||!data.ok) return {ok:false,error:data.description??`خطأ ${res.status}`};
  return {ok:true};
}

/** يرسل الرسالة، أو يضعها في الطابور إن كان الجهاز غير متصل. */
export async function sendTelegram(text:string, {queueIfOffline=true}={}):Promise<SendResult> {
  if (!isConfigured()) return {ok:false,error:'تيليغرام غير مُعدّ — افتح الإعدادات في لوحة التحكم'};
  if (!navigator.onLine && queueIfOffline) { writeQueue([...readQueue(),{text,at:Date.now()}]); return {ok:true,queued:true} }
  try { return await post(text) }
  catch {
    if (queueIfOffline) { writeQueue([...readQueue(),{text,at:Date.now()}]); return {ok:true,queued:true} }
    return {ok:false,error:'تعذر الاتصال بخوادم تيليغرام'};
  }
}

/** تنبيه تلقائي: يُرسل فقط إن كان النوع مفعّلاً. */
export function autoAlert(kind:keyof Alerts, text:string) {
  if (!getSettings().alerts[kind] || !isConfigured()) return Promise.resolve(null);
  return sendTelegram(text);
}

let flushing = false;
export async function flushQueue() {
  if (flushing || !navigator.onLine || !isConfigured()) return 0;
  flushing = true; let sent = 0;
  try {
    let q = readQueue();
    while (q.length) {
      const r = await post(`${q[0].text}\n\n<i>⏱ رسالة مؤجلة من ${esc(dateTime(q[0].at))}</i>`).catch(()=>null);
      if (!r?.ok) break;
      q = q.slice(1); writeQueue(q); sent++;
    }
  } finally { flushing = false }
  return sent;
}

export function startQueueWatcher(onFlushed:(n:number)=>void) {
  const run = () => flushQueue().then(n=>{if(n)onFlushed(n)});
  window.addEventListener('online',run);
  run();
  return () => window.removeEventListener('online',run);
}

// ---------- قوالب الرسائل ----------
const shop = () => esc(getSettings().shop_name);

export function testMessage() {
  return `✅ <b>${shop()}</b>\nتم ربط بوت تيليغرام بنجاح مع نظام Shelfify.\n<i>${esc(dateTime(Date.now()))}</i>`;
}

export function closeReport(c:CashClosure) {
  const diff = c.difference===0?'مطابق ✅':c.difference>0?`فائض ${dz(c.difference)} ⬆️`:`عجز ${dz(-c.difference)} ⚠️`;
  return [
    `🧾 <b>إغلاق الصندوق اليومي — ${shop()}</b>`,
    `<i>${esc(dateTime(c.opened_at))} ← ${esc(dateTime(c.created_at))}</i>`,'',
    `🧮 عدد الفواتير: <b>${c.invoices}</b>`,
    `💰 إجمالي المبيعات: <b>${dz(c.total_sales)}</b>`,
    `📈 صافي الربح: <b>${dz(c.net_profit)}</b>`,'',
    `💵 نقدي (مبيعات): ${dz(c.cash_sales)}`,
    `💳 بطاقة TPE: ${dz(c.card_total)}`,
    `📱 بريدي موب: ${dz(c.mobile_total)}`,
    `📒 كريدي جديد: ${dz(c.credit_total)}`,
    `🤝 تحصيل ديون نقداً: ${dz(c.debt_collected_cash)}`,'',
    `🗄 رصيد افتتاحي: ${dz(c.opening_float)}`,
    `🎯 النقد المتوقع في الدرج: <b>${dz(c.expected_cash)}</b>`,
    `🔢 النقد المعدود: <b>${dz(c.counted_cash)}</b>`,
    `⚖️ الفرق: <b>${diff}</b>`,
  ].join('\n');
}

export function debtAlert(o:{customer:string;invoice:string;debt:number;balance:number}) {
  return [`📒 <b>كريدي جديد — ${shop()}</b>`,'',
    `👤 الزبون: <b>${esc(o.customer)}</b>`,`🧾 الفاتورة: ${esc(o.invoice)}`,
    `➕ الدين المضاف: <b>${dz(o.debt)}</b>`,`💼 الرصيد الإجمالي: <b>${dz(o.balance)}</b>`].join('\n');
}

export type StockLine = {name:string;stock:string;min?:string};
export type ExpiryLine = {name:string;qty:string;days:number;date:string};
export function stockReport(low:StockLine[], expiring:ExpiryLine[]) {
  const lines = [`📦 <b>تنبيهات المخزون — ${shop()}</b>`];
  if (low.length) { lines.push('',`🔻 <b>نواقص (${low.length})</b>`); low.forEach(l=>lines.push(`• ${esc(l.name)}: ${esc(l.stock)}${l.min?` (الحد ${esc(l.min)})`:''}`)) }
  if (expiring.length) { lines.push('',`⏳ <b>قريب الانتهاء — FEFO (${expiring.length})</b>`); expiring.forEach(e=>lines.push(`• ${esc(e.name)}: ${esc(e.qty)} — ${e.days<0?'❌ منتهي':e.days===0?'ينتهي اليوم':`باقي ${e.days} يوم`} (${esc(e.date)})`)) }
  if (!low.length&&!expiring.length) lines.push('','لا توجد تنبيهات حالياً ✅');
  return lines.join('\n');
}

export function receiptMessage(o:{invoice:string;at:number;lines:{name:string;q:string;sum:number}[];total:number;pays:{method:Method;amount:number}[];customer?:{name:string;balance:number};debt:number}) {
  return [`🧾 <b>فاتورة ${esc(o.invoice)}</b> — ${shop()}`,`<i>${esc(dateTime(o.at))}</i>`,'',
    ...o.lines.map(l=>`• ${esc(l.name)} × ${esc(l.q)} = ${dz(l.sum)}`),'',
    `<b>الإجمالي: ${dz(o.total)}</b>`,
    ...o.pays.map(p=>`${methodLabel[p.method]}: ${dz(p.amount)}`),
    ...(o.debt>0?[`📒 المتبقي كدين: <b>${dz(o.debt)}</b>`]:[]),
    ...(o.customer?[`👤 ${esc(o.customer.name)} — الرصيد: ${dz(o.customer.balance)}`]:[]),
  ].join('\n');
}
