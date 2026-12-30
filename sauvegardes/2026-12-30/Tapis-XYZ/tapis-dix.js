const clamp=n=>Math.min(1,Math.max(0,n));
export const dix=()=>Array.from({length:10},(_,i)=>({id:'P'+String(i+1).padStart(2,'0'),x:.5,y:.5,z:0,pressed:false}));
export function pont({post,attendre=ms=>new Promise(r=>setTimeout(r,ms)),silence=()=>{}, fenetreRepli=()=>null,ecranInitial=null}) {
 let active=false,ecran=ecranInitial, frame=dix(), moves=[],sending=false,last=0;
 const cadres=new Map();
 async function drain(){
  if(sending)return;
  sending=true;
  try{
   while(active&&moves.length){
    await attendre(Math.max(0,45-(Date.now()-last)));
    if(!active||!moves.length)break;
    const job=moves.shift();last=Date.now();
    await post('xyz',{ecran:job.ecran,pointers:job.pointers});
   }
  }catch(e){active=false;moves=[];cadres.clear();ecran=ecranInitial;frame=dix();silence(e.message)}
  finally{sending=false}
 }
 function queue(edge){
  const j={ecran,pointers:frame.map(p=>({...p})),edge};
  if(!edge&&moves.length&&!moves.at(-1).edge&&moves.at(-1).ecran===ecran)moves[moves.length-1]=j;
  else moves.push(j);
  void drain();
 }
 return {
  async prendre(){try{await post('prendre')}catch(e){
    if(e.message!=='PRISE_INDISPONIBLE')throw e;
    const fenetre=fenetreRepli();
    if(!Number.isInteger(fenetre)||fenetre<0||fenetre>8)throw e;
    await post('inspect',{fenetre,offset:0});
   }active=true;},
  vise(e){if(!Number.isInteger(e)||e<1||e>18||e===ecran)return;
    if(frame.some(p=>p.pressed)){frame=frame.map(p=>({...p,pressed:false}));queue(true);}
    if(ecran!==null)cadres.set(ecran,frame);
    ecran=e;
    frame=cadres.get(e)??dix();
  },
  pointeur(i,x,y,z,pressed,edge=false,color){if(!active||ecran===null||!Number.isInteger(i)||i<0||i>9||![x,y,z].every(Number.isFinite))return false;
    const avant=frame[i];
    const apres={...avant,x:clamp(x),y:clamp(y),z:Math.max(-1,Math.min(1,z)),pressed:!!pressed};
    if(typeof color==="string"&&/^#[0-9a-f]{6}$/i.test(color))apres.color=color;
    // Un relâchement sur place ne crée pas de deuxième appui.
    if(!edge&&apres.pressed&&avant.pressed&&avant.x===apres.x&&avant.y===apres.y&&
       avant.z===apres.z&&avant.color===apres.color)return true;
    frame[i]=apres;queue(edge);return true;},
  lot(values){if(!active||ecran===null||!Array.isArray(values)||values.length!==10||values.some((p,i)=>!p||p.id!==frame[i].id||![p.x,p.y,p.z].every(Number.isFinite)||typeof p.pressed!=='boolean'))return false;
    frame=values.map(p=>({...p,x:clamp(p.x),y:clamp(p.y),z:Math.max(-1,Math.min(1,p.z))}));queue(true);return true;},
  arreter(){active=false;moves=[];cadres.clear();ecran=ecranInitial;frame=dix();},
  couper(){if(!active||ecran===null)return;moves=[];frame=frame.map(p=>({...p,pressed:false}));queue(true);}
 };
}
export async function postProtege(op,donnees){
 const r=await fetch('/atelier/piloter',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({op,donnees})});
 const j=await r.json();if(!r.ok||!j.ok)throw Error(j.erreur||'COMMANDE_REFUSEE');return j;
}
