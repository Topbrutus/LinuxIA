const id = n => {
 if (!Number.isInteger(n) || n<1 || n>10) throw new RangeError('Souris 1 à 10');
 return 'P'+String(n).padStart(2,'0');
};
const couleur = c => {
 if (typeof c!=='string'||!/^#[0-9a-f]{6}$/i.test(c))throw new TypeError('Couleur RVB invalide');
 return c.toLowerCase();
};
export function profilPinceaux(defauts=Array(10).fill('#172a43')){
 if (!Array.isArray(defauts)||defauts.length!==10)throw new TypeError('Dix pinceaux requis');
 const palette=defauts.map(couleur);
 return Object.freeze({
  attribuer(n,c){id(n);palette[n-1]=couleur(c);return this.lire(n);},
  lire(n){return {id:id(n),pointeur:n,clavier:n,color:palette[n-1]};},
  texte(n,fenetre,cible,texte){id(n);return{fenetre,cible,pointeur:n,clavier:n,op:'coller',texte};},
  lot(ecran,positions){
   if(!Number.isInteger(ecran)||ecran<1||ecran>18)throw new RangeError('Moniteur invalide');
   if (!Array.isArray(positions)||positions.length!==10)throw new TypeError('Dix positions requises');
   const vus=new Set();
   return positions.map(p=>{
    if(!p || !/^P(?:0[1-9]|10)$/.test(p.id)||vus.has(p.id)) throw new TypeError('Identifiant de souris invalide');
    vus.add(p.id);
    const {id,x,y,z,pressed}=p;
    return {id,x,y,z,pressed,color:palette[Number(id.slice(1))-1]};
   });
  }
 });
}
