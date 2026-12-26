export function LogoMark({className='h-9 w-9'}:{className?:string}) {
  return <svg viewBox="0 0 64 64" className={className} role="img" aria-label="Shelfify">
    <rect width="64" height="64" rx="14" fill="#0F766E"/>
    <g fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 14h6l6.5 28h25l5.5-20"/>
      <path d="M21 22h28M23 31h24"/>
    </g>
    <rect x="25" y="25" width="6" height="4" rx="1" fill="#FFFFFF"/>
    <rect x="34" y="25" width="9" height="4" rx="1" fill="#FFFFFF"/>
    <rect x="27" y="34" width="10" height="4" rx="1" fill="#FFFFFF"/>
    <circle cx="25" cy="51" r="3.5" fill="#FFFFFF"/><circle cx="42" cy="51" r="3.5" fill="#FFFFFF"/>
    <circle cx="50" cy="13" r="10" fill="#008060" stroke="#0F766E" strokeWidth="2"/>
    <path d="M45.5 13l3 3 6-6.5" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

export default function Logo({compact=false}:{compact?:boolean}) {
  return <div className="flex items-center gap-2">
    <LogoMark/>
    {!compact&&<div className="leading-tight">
      <b className="block text-lg font-bold text-brand-dark" dir="ltr">Shelfify</b>
      <span className="block text-[10px] font-semibold tracking-[0.18em] text-muted" dir="ltr">POS & INVENTORY</span>
    </div>}
  </div>;
}
