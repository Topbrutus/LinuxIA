import {profilPinceaux} from './souris-claviers-couleurs.js';
import {dix,pont,postProtege} from './tapis-dix.js';
import {installerPaires} from './paires-atelier.js';
let active=false, pending=false, deconnexion=false, epochPaires=0;
const paletteOrigine=['#da4266','#c66a11','#ab8000','#447a1f','#13845d','#027f87','#1670cb','#2e3dc2','#8149bf','#ad377c'];
let nChoisi=1;
const profil=profilPinceaux(paletteOrigine);
const idPalette='palette-par-souris';
const modeDessin=new URLSearchParams(location.search).get('mode')==='dessin';
const zoneSel='[role="application"][aria-label="Zone du tapis de souris virtuel"]';
const libellePrise='Prise générale du Tapis : ';
let voyantGeneral, etatGeneral='non vérifiée', minuteurPrise, generationPrise=0;
function dessinerVoyant(el,texte){
 const ok=texte==='connectée (réponse reçue)';
 const non=texte==='déconnectée'||texte==='aucune prise active';
 const titre=ok?'Connecté':non?'Déconnecté':texte==='prise accordée, réponse à vérifier'?'Connexion à vérifier':'État à vérifier';
 el.textContent=titre;
 el.title=libellePrise+texte;
 el.setAttribute('aria-label',libellePrise+titre);
 el.style.color=ok?'#14532d':non?'#7f1d1d':'#334155';
 el.style.backgroundColor=ok?'#dcfce7':non?'#fee2e2':'#e2e8f0';
}
function afficherPrise(texte, expire=false){
 etatGeneral=texte;
 if(voyantGeneral)dessinerVoyant(voyantGeneral,texte);
 clearTimeout(minuteurPrise);
 if(expire)minuteurPrise=setTimeout(()=>afficherPrise('à revérifier'),60000);
}
async function postGeneral(op, donnees){
 const g=op==='relacher'?++generationPrise:generationPrise;
 try{
  const r=await postProtege(op,donnees);
  if(g===generationPrise){
   if(op==='relacher')afficherPrise('déconnectée');
   else if(op==='prendre')afficherPrise('prise accordée, réponse à vérifier',true);
   else if(['inspect','action','xyz'].includes(op))afficherPrise('connectée (réponse reçue)',true);
  }
  return r;
 }catch(e){
  if(g===generationPrise){
   if(e.message==='PRISE_INACTIVE')afficherPrise('aucune prise active');
   else if(op==='relacher')afficherPrise('déconnexion non confirmée');
   else if(op==='prendre'||op==='inspect')afficherPrise('connexion non confirmée',true);
  }
  throw e;
 }
}
function lireLotDessins(texte){
 const rows=JSON.parse(texte);
 if(!Array.isArray(rows)||rows.length!==10||rows.some(r=>!Array.isArray(r)||r.length!==8||r.some((v,k)=>!Number.isFinite(v)||(k<4?(v<0||v>1):!Number.isInteger(v)||v<(k===4?1:0)||v>(k===4?500:255)))||(r[0]===r[2]&&r[1]===r[3])))
  throw Error('Il faut dix traits valides.');
 return rows;
}
function trameLot(rows,o,pressed){
 return dix().map((p,k)=>({...p,x:rows[k][o],y:rows[k][o+1],z:2*(rows[k][4]-1)/499-1,pressed,color:'#'+rows[k].slice(5).map(v=>v.toString(16).padStart(2,'0')).join('')}));
}
function installerLotGeneral(ligne){
 const zone=document.createElement('details');
 zone.style.flexBasis='100%';
 const titre=document.createElement('summary');titre.textContent='Dessin · dix traits et leurs couleurs';
 const entree=document.createElement('textarea');entree.setAttribute('aria-label','Dix traits du lot Dessin');entree.rows=3;
 const lancer=document.createElement('button');lancer.type='button';lancer.textContent='Tracer les dix traits';
 const retour=document.createElement('span');retour.setAttribute('role','status');
 let derniere=null;
 zone.append(titre,entree,lancer,retour);ligne.append(zone);
 lancer.onclick=async()=>{
  if(lancer.disabled||deconnexion||pending)return;
  let rows,k,mon,dernier,appuye=false;
  try{
   rows=lireLotDessins(entree.value);k=fenetreRepli();mon=ecranCourant();
   if(k===null||mon===null)throw Error('Choisis la fenêtre de l’Atelier et son écran.');
   const genial=()=>k===fenetreRepli()&&mon===ecranCourant()&&!deconnexion;
   const sig=JSON.stringify([k,mon,rows]);
   if(sig===derniere)throw Error('Ce lot a déjà été tenté. Vérifie la toile avant de le renvoyer.');
   lancer.disabled=true;
   let offset=0, trouve=false, essais=0;
   do{
    const r=await postGeneral('inspect',{fenetre:k,offset});
    trouve=r.controles.some(c=>c.module==='dessin'&&c.type==='bouton'&&/^Pinceaux XYZ$/i.test(c.libelle));
    offset=r.suite;
    if(!genial())throw Error('La cible a changé.');
    if(!trouve&&Number.isInteger(offset))await new Promise(r=>setTimeout(r,75));
   }while(!trouve&&Number.isInteger(offset)&&offset>0&&offset<=256&&++essais<12);
   if(!trouve)throw Error('Dessin et ses pinceaux XYZ ne sont pas confirmés dans cette fenêtre.');
   const envoyer=async(f)=>{
    if(!genial())throw Error('La cible a changé.');
    await postGeneral('xyz',{ecran:mon,pointers:f});
    await new Promise(r=>setTimeout(r,85));
   };
   // First check the selected screen without pressing any of the ten pointers.
   await envoyer(trameLot(rows,0,false));
   if(!genial())throw Error('La cible a changé.');
   derniere=sig;
   dernier=trameLot(rows,0,true);appuye=true;await envoyer(dernier);
   dernier=trameLot(rows,2,true);await envoyer(dernier);
   await envoyer(trameLot(rows,2,false));appuye=false;
   retour.textContent='Lot transmis : F'+k+' · moniteur '+mon+' · vérifier la toile.';
  }catch(e){
   if(appuye&&dernier)try{await new Promise(r=>setTimeout(r,90));await postGeneral('xyz',{ecran:mon,pointers:dernier.map(v=>({...v,pressed:false}))});}catch{}
   retour.textContent='Lot non confirmé : '+(e.message||'réponse absente');
  }finally{lancer.disabled=false;}
 };
}
function installerPalette(){
 if(document.getElementById(idPalette))return true;
 const titre=document.querySelector(zoneSel)??(modeDessin&&[...document.querySelectorAll('h2')].find(e=>e.textContent.trim()==='Clavier virtuel'));
 if(!titre)return false;
 const ligne=document.createElement('div');ligne.id=idPalette;
 ligne.style.cssText='display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;font-size:.75rem';
 const l=document.createElement('label');l.textContent='Souris et clavier ';
 const ch=document.createElement('select');ch.setAttribute('aria-label','Souris et clavier');ch.style.color='#172a43';
 for(let i=1;i<=10;i++){const o=document.createElement('option');o.value=i;o.textContent='P'+i+' / K'+i;ch.append(o);}
 ch.value=nChoisi;l.append(ch);ligne.append(l);
 const lc=document.createElement('label');lc.textContent='Couleur de cette souris ';
 const c=document.createElement('input');c.type='color';c.setAttribute('aria-label','Couleur de cette souris');c.value=profil.lire(nChoisi).color;lc.append(c);ligne.append(lc);
 ch.onchange=()=>{effacerRepere();nChoisi=Number(ch.value);c.value=profil.lire(nChoisi).color};
 c.onchange=()=>{profil.attribuer(nChoisi,c.value);};
 const tout=document.createElement('button');tout.type='button';tout.textContent='Dix noirs';tout.onclick=()=>{for(let i=1;i<=10;i++){profil.attribuer(i,'#000000');}c.value='#000000'};
 ligne.append(tout);
 const deconnecter=document.createElement('button');deconnecter.type='button';deconnecter.textContent='Déconnecter';
 const retour=document.createElement('span');retour.setAttribute('role','status');
 if(!modeDessin){
  voyantGeneral=retour;
  retour.style.cssText='display:inline-block;padding:.3rem .65rem;border-radius:.5rem .5rem .15rem .15rem;font-weight:700';
  dessinerVoyant(retour,etatGeneral);
 }
 deconnecter.addEventListener('click',async()=>{
  if(deconnexion||pending)return;
  deconnexion=true;epochPaires++;deconnecter.disabled=true;
  try{
   await postGeneral('relacher');
   fin();
   if(modeDessin)retour.textContent='Souris du Tapis déconnectée.';
  }catch(err){
   if(err.message==='PRISE_INACTIVE'){fin();if(modeDessin)retour.textContent='Aucune prise active dans cette session.';}
   else if(modeDessin)retour.textContent='Déconnexion non confirmée : '+(err.message||'erreur de liaison');
  }finally{deconnexion=false;deconnecter.disabled=false;}
 });
 ligne.append(deconnecter,retour);
 if(!modeDessin){
  const entete=document.createElement('strong');entete.textContent='Commandes générales de l’Atelier';entete.style.flexBasis='100%';ligne.prepend(entete);
  ligne.setAttribute('role','group');ligne.setAttribute('aria-label','Commandes générales de l’Atelier');
 }
 titre.insertAdjacentElement('afterend',ligne);
 installerPaires({palette:ligne,selecteur:ch,post:postGeneral,jeton:()=>deconnexion?null:epochPaires});
 installerLotGeneral(ligne);
 return true;
}


const slots=new Map(), pressions=new Map();
const statut=document.createElement('span');statut.setAttribute('role','status');
Object.assign(statut.style,{position:'absolute',width:'1px',height:'1px',overflow:'hidden',clipPath:'inset(50%)'});
document.body.append(statut);
const dire=t=>{statut.textContent=t};
const fenetreRepli=()=>{
 const choix=document.querySelector('#'+idPalette+' [data-paires-atelier] select');
 return choix&&/^[0-8]$/.test(choix.value)?Number(choix.value):null;
};
async function posterPointeurs(op, donnees){
 if(op!=='xyz')return postGeneral(op,donnees);
 const {ecran,pointers}=donnees;
 const lot=profil.lot(ecran,pointers);
 const generation=generationPrise,choisi=nChoisi;
 const retour=await postGeneral(op,{ecran,pointers:lot});
 if(generation===generationPrise && choisi===nChoisi && active && !deconnexion && ecran===ecranCourant() && !document.hidden){
  const p=lot[choisi-1];
  if(p)montrerRepere(ecran,p);
 }
 return retour;
}
const bridge=pont({post:posterPointeurs,fenetreRepli,ecranInitial:null,
 silence:e=>{active=false;slots.clear();pressions.clear();effacerRepere();dire(e)}});
const zone=()=>document.querySelector(zoneSel);
let calque=null, expiration=null, moniteurAffiche=null, badgeVue=null;
function effacerRepere(){
 clearTimeout(expiration);calque?.remove();calque=null;moniteurAffiche=null;
 badgeVue?.remove();badgeVue=null;
}
function montrerRepere(ecran,p){
 const z=zone();if(!z)return;
 if(!calque||calque.parentElement!==z){
  effacerRepere();
  calque=document.createElement('span');
  calque.dataset.repereTapis='xyz';
  calque.setAttribute('aria-hidden','true');
  calque.style.cssText='pointer-events:none;position:absolute;z-index:4;box-sizing:border-box;width:17px;height:17px;transform:translate(-50%,-50%);border-radius:50%;border:3px solid;box-shadow:0 0 0 1px white,0 0 0 2px #132033,inset 0 0 0 1px white';
  z.append(calque);
 }
 moniteurAffiche=ecran;
 calque.dataset.pointeur=p.id;
 calque.style.left=(p.x*100)+'%';calque.style.top=(p.y*100)+'%';
 calque.style.borderColor=p.color;
 calque.style.backgroundColor=p.pressed?p.color:'transparent';
 // Un repère de réception, pas une seconde position Windows. La surface
 // de dessin peut ne couvrir qu'une partie de la vue.
 const image=[...document.querySelectorAll('img[alt]')].find(img=>
  img.alt==='Flux en direct du moniteur '+ecran||img.alt==='Moniteur '+ecran+' en direct');
 const parent=image?.parentElement;
 if(badgeVue&&badgeVue.parentElement!==parent){badgeVue.remove();badgeVue=null;}
 if(parent){
  if(!badgeVue){
   badgeVue=document.createElement('span');
   badgeVue.setAttribute('aria-hidden','true');
   badgeVue.dataset.repereVue='xyz';
   badgeVue.style.cssText='pointer-events:none;position:absolute;z-index:3;left:6px;bottom:6px;background:#132033ed;color:#fff;font:600 11px system-ui;padding:2px 6px;border-radius:4px;border-left:6px solid';
   parent.append(badgeVue);
  }
  const texte=p.id+' · XYZ';
  if(badgeVue.textContent!==texte)badgeVue.textContent=texte;
  badgeVue.style.borderLeftColor=p.color;
 }
 clearTimeout(expiration);expiration=setTimeout(effacerRepere,1200);
}
function ecranCourant(){
 const m=zone()?.innerText?.match(/Moniteur\s*(\d{1,2})\b/i);
 const n=Number(m?.[1]);return n>=1&&n<=18?n:null;
}
function numeroImage(img){
 const m=img?.alt?.match(/^(?:Flux en direct du moniteur (\d{1,2})|Moniteur (\d{1,2}) en direct)$/);
 const n=Number(m?.[1]??m?.[2]);return n>=1&&n<=18?n:null;
}
function imagePour(ev){
 const x=ev.clientX,y=ev.clientY;
 if(!Number.isFinite(x)||!Number.isFinite(y))return null;
 const dans=(img)=>{
  const ecran=numeroImage(img);
  if(ecran===null)return null;
  const r=img.getBoundingClientRect();
  return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom
   ?{type:'image',element:img,ecran}:null;
 };
 const cible=ev.target instanceof Element?ev.target.closest('img[alt]'):null;
 const direct=cible&&dans(cible);
 if(direct)return direct;
 for(const img of document.querySelectorAll('img[alt]')){
  if(img===cible)continue;
  const trouve=dans(img);if(trouve)return trouve;
 }
 return null;
}
function surfacePour(ev){
 const image=imagePour(ev);
 if(image)return image;
 const z=zone();
 if(z?.contains(ev.target)){
  const ecran=ecranCourant();
  if(ecran!==null)return{type:'zone',element:z,ecran};
 }
 return null;
}
function coordonneesImage(img,ev,r){
 let x=ev.clientX-r.left,y=ev.clientY-r.top;
 const nw=img.naturalWidth,nh=img.naturalHeight;
 if(nw>0&&nh>0){
  const fit=getComputedStyle(img).objectFit||'fill';
  if(['contain','cover','scale-down','none'].includes(fit)){
   const contain=Math.min(r.width/nw,r.height/nh);
   const scale=fit==='contain'?contain:fit==='cover'?Math.max(r.width/nw,r.height/nh):fit==='scale-down'?Math.min(1,contain):1;
   const w=nw*scale,h=nh*scale;
   const p=getComputedStyle(img).objectPosition.trim().split(/\s+/);
   const offset=(s,free,first)=>{
    if(s?.endsWith('%'))return free*Number(s.slice(0,-1))/100;
    if(s==='left'||s==='top')return 0;
    if(s==='right'||s==='bottom')return free;
    return free/2;
   };
   const ox=offset(p[0],r.width-w,true),oy=offset(p[1]??'50%',r.height-h,false);
   x-=ox;y-=oy;
   if((fit==='contain'||fit==='scale-down'||fit==='none')&&(x<0||y<0||x>w||y>h))return null;
   return{x:x/w,y:y/h};
  }
 }
 return{x:x/r.width,y:y/r.height};
}
const paletteObs=new MutationObserver(()=>{
 installerPalette();
 if(moniteurAffiche!==null&&ecranCourant()!==moniteurAffiche)effacerRepere();
 if(slots.size&&[...slots.values()].some(s=>s.type==='zone'&&s.ecran!==ecranCourant())){
  bridge.couper();slots.clear();pressions.clear();
 }
});
paletteObs.observe(document.getElementById('root')||document.body,{childList:true,characterData:true,subtree:true});
installerPalette();
function fin(){
 annulerMouvement();effacerRepere();
 if(deconnexion)bridge.arreter();else bridge.couper();slots.clear();pressions.clear();active=false;dire('Pointeurs relâchés.');
}
document.addEventListener('click',async e=>{
 const target=e.target instanceof Element?e.target.closest('button'):null;
 if(!target)return;
 const nom=(target.getAttribute('aria-label')||target.textContent||'').trim();
 if(/^Relâcher(?: la souris virtuelle| \(Échap\))?$/.test(nom)){
  fin();return;
 }
 if(!/^Ramasser(?: la souris virtuelle)?$/.test(nom)||pending||active||deconnexion)return;
 if(!zone())return;
 pending=true;
 try{
  await bridge.prendre();active=true;
  const n=ecranCourant();
   if(n!==null)bridge.vise(n);
   dire('Tapis connecté. Les dix pointeurs suivent le moniteur sélectionné.');
 }
 catch(err){dire(err.message||'Prise indisponible.')}
 finally{pending=false}
},true);
// Le curseur virtuel tient compte du gain, de la traversée 3×3 et du
// verrouillage du pointeur. Les contacts tactiles restent indépendants.
function coordonnees(z,ev,r){
 if(ev.pointerType==='mouse'){
  const souris=z.querySelector('button[aria-label="Relâcher la souris virtuelle"]');
  const sx=souris?.style.left, sy=souris?.style.top;
  if(sx?.endsWith('%')&&sy?.endsWith('%')){
   const x=Number(sx.slice(0,-1))/100,y=Number(sy.slice(0,-1))/100;
   if(Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&y>=0&&x<=1&&y<=1)return {x,y};
  }
 }
 return {x:(ev.clientX-r.left)/r.width,y:(ev.clientY-r.top)/r.height};
}
let attente=null;
function annulerMouvement(){
 if(attente!==null)cancelAnimationFrame(attente);
 attente=null;
}
function point(ev,pressed,edge){
 const z=zone(),slot=slots.get(ev.pointerId);
 if(deconnexion||!slot||!z)return;
 const n=slot.type==='image'?slot.ecran:ecranCourant();
 if(!n||(slot.type==='zone'&&slot.ecran!==n)){
  bridge.couper();slots.clear();pressions.clear();effacerRepere();return;
 }
 const el=slot.type==='image'&&slot.element?.isConnected?slot.element:z;
 const r=el.getBoundingClientRect();if(!r.width||!r.height)return;
 bridge.vise(n);
 const xy=slot.type==='image'?coordonneesImage(el,ev,r):coordonnees(z,ev,r);
 if(!xy)return;
 const i=slot.i;
 const pression=ev.pointerType==='mouse'?0:ev.pressure>0?ev.pressure*2-1:pressions.get(ev.pointerId)??0;
 if(pressed)pressions.set(ev.pointerId,pression);
 bridge.pointeur(i,xy.x,xy.y,pression,pressed,edge,profil.lire(i+1).color);
}
document.addEventListener('pointerdown',e=>{
 const s=surfacePour(e),z=zone();
 if(deconnexion||!active||!s||!z||e.button!==0||(s.type==='zone'&&e.target.closest('button')))return;
 const n=s.ecran;if(n===null)return;
 const taken=new Set([...slots.values()].map(x=>x.i));
 const prefere=nChoisi-1;
 const i=e.pointerType==='mouse'
  ?(taken.has(prefere)?undefined:prefere)
  :[prefere,...Array.from({length:10},(_,j)=>j)].find(j=>!taken.has(j));
 if(i===undefined)return;
 annulerMouvement();slots.set(e.pointerId,{i,ecran:n,type:s.type,element:s.element});
 try{z.setPointerCapture(e.pointerId)}catch{}
 point(e,true,true);
},{capture:true});
function mouvement(e){
 if(slots.has(e.pointerId)){point(e,true,false);return;}
 const s=surfacePour(e);
 if(deconnexion||!active||e.pointerType!=='mouse'||e.buttons||!s||slots.size)return;
 const r=s.element.getBoundingClientRect();if(!r.width||!r.height)return;
 const xy=s.type==='image'?coordonneesImage(s.element,e,r):coordonnees(s.element,e,r);
 if(!xy)return;
 bridge.vise(s.ecran);
 bridge.pointeur(nChoisi-1,xy.x,xy.y,0,false,false,profil.lire(nChoisi).color);
}
document.addEventListener('pointermove',e=>{
 if(!active||deconnexion)return;
 if(!slots.has(e.pointerId)&&!surfacePour(e))return;
 annulerMouvement();
 attente=requestAnimationFrame(()=>{attente=null;if(active&&!deconnexion)mouvement(e);});
},true);
function relache(e){
 if(!slots.has(e.pointerId))return;
 if(e.pointerType==='mouse')annulerMouvement();
 if(e.type==='pointerup')point(e,true,false);
 point(e,false,true);slots.delete(e.pointerId);pressions.delete(e.pointerId);
}
document.addEventListener('pointerup',relache,true);
document.addEventListener('pointercancel',relache,true);
document.addEventListener('lostpointercapture',relache,true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')fin()},true);
window.addEventListener('blur',()=>{annulerMouvement();effacerRepere();if(slots.size){bridge.couper();slots.clear();pressions.clear()}});
if(modeDessin&&new URLSearchParams(location.search).get('essai-pinceaux')==='1'){
 const ajouter=()=>{
  const z=zone();if(!z||document.getElementById('essai-pinceaux'))return false;
  const b=document.createElement('button');b.id='essai-pinceaux';b.type='button';b.textContent='Essai sur le moniteur sélectionné · dix pinceaux';
  z.insertAdjacentElement('afterend',b);
  b.onclick=async()=>{
    const mon=ecranCourant();if(mon===null){dire('Sélectionne un moniteur.');return;}
   b.disabled=true;
   const pause=()=>new Promise(r=>setTimeout(r,85));
   const f=async(y,dx,pressed)=>{
    const pointers=dix().map((p,i)=>({...p,x:.082+(i%5)*.19+dx,y:y+(i<5?0:.40),z:2*([5,12,22,34,48,8,17,27,39,65][i]-1)/499-1,pressed}));
    if(pressed&&mon!==ecranCourant())throw Error('Sélection modifiée.');
    await postGeneral('xyz',{ecran:mon,pointers:profil.lot(mon,pointers)});await pause();
   };
   try{
    if(!active){await bridge.prendre();active=true}
    await f(.17,0,false);await f(.17,0,true);await f(.17,0,false);
    await f(.29,0,false);await f(.29,0,true);await f(.29,.028,true);
    await f(.29,.056,true);await f(.29,.080,true);await f(.29,.080,false);
    dire('Essai transmis au moniteur '+mon+'. Vérifie la toile.');
   } catch(e){try{await f(.29,.080,false)}catch{};dire(e.message||'Essai refusé.')}
   finally{b.disabled=false}
  };return true
 };
 if(!ajouter()){const o=new MutationObserver(()=>{if(ajouter())o.disconnect()});o.observe(document.getElementById('root')||document.body,{childList:true,subtree:true})}
}

if(modeDessin&&new URLSearchParams(location.search).get("commande-examen")==="1")void import("./examen-tapis.js");

void import("./mode-emploi-dessin.js");
