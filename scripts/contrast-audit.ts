// WCAG contrast audit for theme tokens. Run: npm run audit:contrast (exits 1 on failure).
import { themes } from "../lib/themes";
const lum=(h:string)=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const cr=(a:string,b:string)=>{const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)};
let bad=0;
for(const t of themes){const k=t.tokens;
 const checks:[string,number,number][]=[["text/bg",cr(k.text,k.bg),4.5],["text/surface",cr(k.text,k.surface),4.5],["muted/bg",cr(k.muted,k.bg),4.5],["muted/surface",cr(k.muted,k.surface),4.5],["bg-on-accent",cr(k.bg,k.accent),4.5],["accent/bg",cr(k.accent,k.bg),3],["accent/surface",cr(k.accent,k.surface),3],["accent2/bg",cr(k.accent2,k.bg),3],["accent2/surface",cr(k.accent2,k.surface),3]];
 for(const[n,v,min]of checks) if(v<min){bad++;console.log(t.id,n,v.toFixed(2),"<",min)}}
console.log("fails",bad);
process.exit(bad?1:0);
