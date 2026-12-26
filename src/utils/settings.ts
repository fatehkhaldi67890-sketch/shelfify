import {useSyncExternalStore} from 'react';

export type Alerts = {close:boolean;debt:boolean;stock:boolean};
export type Settings = {telegram_bot_token:string;telegram_chat_id:string;alerts:Alerts;pin:string;gemini_api_key:string;shop_name:string;shop_phone:string};

const defaults:Settings = {telegram_bot_token:'',telegram_chat_id:'',alerts:{close:true,debt:true,stock:true},pin:'1234',gemini_api_key:'',shop_name:'Shelfify — بقالة الحي',shop_phone:''};
const KEY = 'shelfify_settings';
const listeners = new Set<()=>void>();

function read():Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY)??'{}') as Partial<Settings>;
    return {...defaults,...raw,
      telegram_bot_token:localStorage.getItem('telegram_bot_token')??raw.telegram_bot_token??'',
      telegram_chat_id:localStorage.getItem('telegram_chat_id')??raw.telegram_chat_id??'',
      alerts:{...defaults.alerts,...raw.alerts}};
  } catch { return defaults }
}
let current = read();

export function getSettings() { return current }
export function saveSettings(patch:Partial<Settings>) {
  current = {...current,...patch,alerts:{...current.alerts,...patch.alerts}};
  const {telegram_bot_token,telegram_chat_id,...rest} = current;
  localStorage.setItem('telegram_bot_token',telegram_bot_token.trim());
  localStorage.setItem('telegram_chat_id',telegram_chat_id.trim());
  localStorage.setItem(KEY,JSON.stringify(rest));
  listeners.forEach(l=>l());
}
export function useSettings() {
  return useSyncExternalStore(cb=>{listeners.add(cb);return()=>listeners.delete(cb)},getSettings);
}
