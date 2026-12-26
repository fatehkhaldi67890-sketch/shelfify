export default {content:['./index.html','./src/**/*.{ts,tsx}'],theme:{extend:{
 colors:{canvas:'#F1F2F4',surface:'#FFFFFF',line:'#E1E3E5',ink:'#202223',muted:'#6D7175',brand:{DEFAULT:'#0F766E',dark:'#134E4A'},action:'#008060',warn:'#F59E0B',danger:'#EF4444'},
 borderRadius:{card:'12px'},fontFamily:{sans:['Cairo','Tahoma','sans-serif']},
 keyframes:{rise:{from:{opacity:'0',transform:'translateY(16px)'},to:{opacity:'1',transform:'none'}}},
 animation:{rise:'rise .22s ease-out'}}},plugins:[]};
