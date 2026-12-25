import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {VitePWA} from 'vite-plugin-pwa';
export default defineConfig({plugins:[react(),VitePWA({registerType:'autoUpdate',
 workbox:{globPatterns:['**/*.{js,css,html,svg,png,woff,woff2}']},
 manifest:{name:'Shelfify',short_name:'Shelfify',lang:'ar',dir:'rtl',display:'standalone',theme_color:'#0F766E',background_color:'#F1F2F4',
 icons:[{src:'icon-192.png',sizes:'192x192',type:'image/png'},{src:'icon-512.png',sizes:'512x512',type:'image/png'}]}})]});
