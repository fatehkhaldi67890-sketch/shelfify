import {useState} from 'react';
import {Send,Eye,EyeOff} from 'lucide-react';
import Modal from '../components/Modal';
import {getSettings,saveSettings,type Alerts} from '../utils/settings';
import {sendTelegram,testMessage,queueSize,flushQueue} from '../utils/telegram';
import {toast} from '../utils/toast';

const alertLabels:Record<keyof Alerts,string> = {close:'تقرير إغلاق الصندوق اليومي',debt:'تنبيه دين / كريدي جديد',stock:'تنبيه النواقص بعد البيع'};

export default function SettingsModal({onClose}:{onClose:()=>void}) {
  const [s,setS] = useState(getSettings()), [show,setShow] = useState(false), [testing,setTesting] = useState(false);
  const set = (k:'telegram_bot_token'|'telegram_chat_id'|'gemini_api_key'|'shop_name'|'shop_phone'|'pin') => (e:{target:{value:string}}) => setS({...s,[k]:e.target.value.trim()===''?'':e.target.value});
  const pending = queueSize();

  const validate = () => {
    if (!/^\d{4}$/.test(s.pin)) { toast('الرمز السري يجب أن يكون 4 أرقام','error'); return false }
    if (s.telegram_bot_token && !/^\d+:[\w-]{20,}$/.test(s.telegram_bot_token.trim())) { toast('صيغة توكن البوت غير صحيحة','error'); return false }
    return true;
  };
  const save = () => { if (!validate()) return; saveSettings({...s,telegram_bot_token:s.telegram_bot_token.trim(),telegram_chat_id:s.telegram_chat_id.trim()}); toast('حُفظت الإعدادات'); onClose() };
  const test = async () => {
    if (!validate()) return;
    saveSettings({...s,telegram_bot_token:s.telegram_bot_token.trim(),telegram_chat_id:s.telegram_chat_id.trim()});
    setTesting(true);
    const r = await sendTelegram(testMessage(),{queueIfOffline:false});
    setTesting(false);
    toast(r.ok?'وصلت الرسالة التجريبية إلى تيليغرام ✓':r.error,r.ok?'ok':'error');
  };

  return <Modal title="الإعدادات" onClose={onClose} footer={<button className="btn-brand flex-1" onClick={save}>حفظ الإعدادات</button>}>
    <section className="grid gap-3">
      <h3 className="section-title">بوت تيليغرام</h3>
      <div><label className="label" htmlFor="tg-t">توكن البوت (Bot Token)</label>
        <div className="flex gap-2"><input id="tg-t" dir="ltr" type={show?'text':'password'} autoComplete="off" className="field tnum" placeholder="123456789:AA…" value={s.telegram_bot_token} onChange={set('telegram_bot_token')}/>
          <button className="btn shrink-0 !px-3" aria-label={show?'إخفاء التوكن':'إظهار التوكن'} onClick={()=>setShow(!show)}>{show?<EyeOff size={16}/>:<Eye size={16}/>}</button></div>
        <p className="mt-1 text-xs text-muted">أنشئ بوتاً عبر @BotFather وأرسل له رسالة أولاً.</p></div>
      <div><label className="label" htmlFor="tg-c">معرّف المحادثة (Chat ID)</label><input id="tg-c" dir="ltr" className="field tnum" placeholder="123456789" value={s.telegram_chat_id} onChange={set('telegram_chat_id')}/>
        <p className="mt-1 text-xs text-muted">احصل عليه من @userinfobot.</p></div>
      <button className="btn" disabled={testing||!s.telegram_bot_token||!s.telegram_chat_id} onClick={test}><Send size={16} aria-hidden/>{testing?'جارٍ الإرسال…':'إرسال رسالة تجريبية (Test Telegram)'}</button>
      {pending>0&&<div className="flex items-center justify-between rounded-card bg-warn/15 p-3 text-sm"><span className="tnum">{pending} رسالة في طابور الانتظار</span>
        <button className="btn !min-h-8 text-xs" onClick={async()=>{const n=await flushQueue();toast(n?`أُرسلت ${n} رسالة`:'تعذر الإرسال الآن',n?'ok':'error')}}>إرسال الآن</button></div>}
      <fieldset className="grid gap-2"><legend className="label">الإرسال التلقائي</legend>
        {(Object.keys(alertLabels) as (keyof Alerts)[]).map(k=><label key={k} className="flex items-center justify-between rounded-card border border-line px-3 py-2.5 text-sm font-semibold">
          {alertLabels[k]}
          <input type="checkbox" role="switch" className="h-5 w-5 accent-brand" checked={s.alerts[k]} onChange={e=>setS({...s,alerts:{...s.alerts,[k]:e.target.checked}})}/>
        </label>)}
      </fieldset>
    </section>
    <section className="mt-5 grid gap-3">
      <h3 className="section-title">المتجر والأمان</h3>
      <div className="grid grid-cols-2 gap-2">
        <div><label className="label" htmlFor="sh-n">اسم المتجر</label><input id="sh-n" className="field" value={s.shop_name} onChange={set('shop_name')}/></div>
        <div><label className="label" htmlFor="sh-p">هاتف المتجر</label><input id="sh-p" dir="ltr" className="field tnum" value={s.shop_phone} onChange={set('shop_phone')}/></div>
      </div>
      <div><label className="label" htmlFor="pin">رمز المالك (4 أرقام)</label><input id="pin" type="password" inputMode="numeric" maxLength={4} className="field tnum w-32 tracking-widest" value={s.pin} onChange={e=>setS({...s,pin:e.target.value.replace(/\D/g,'')})}/></div>
      <div><label className="label" htmlFor="gm">مفتاح Gemini API (لرادار الفواتير)</label><input id="gm" dir="ltr" type="password" autoComplete="off" className="field" placeholder="اختياري — بدونه يعمل المحلل التجريبي" value={s.gemini_api_key} onChange={set('gemini_api_key')}/></div>
      <p className="text-xs text-muted">تُحفظ المفاتيح على هذا الجهاز فقط.</p>
    </section>
  </Modal>;
}
