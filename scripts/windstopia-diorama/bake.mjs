// Step 2 of 2: node scripts/windstopia-diorama/bake.mjs <folder with the captured files> <island.bin>
// Writes island.bin, and land.png and sky.png in the folder; save those two as .webp (land.webp
// needs its transparency) in public/gallery/windstopia, and raise their ?v= in app/gallery.
import fs from 'fs';import zlib from 'zlib';const D=process.argv[2],OUT=process.argv[3];
const {MeshoptSimplifier:MS}=await import('meshoptimizer');
await MS.ready;MS.useExperimentalFeatures=true;

function png(w,h,rgb,file,c=3){const raw=Buffer.alloc(h*(w*c+1));for(let y=0;y<h;y++){raw[y*(w*c+1)]=0;rgb.copy(raw,y*(w*c+1)+1,y*w*c,(y+1)*w*c)}
const crcT=[...Array(256)].map((_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});const crc=b=>{let c=~0>>>0;for(const x of b)c=crcT[(c^x)&255]^(c>>>8);return(~c)>>>0};
const ch=(t,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(t),d]);const k=Buffer.alloc(4);k.writeUInt32BE(crc(td));return Buffer.concat([l,td,k])};
const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=c===4?6:2;fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',ih),ch('IDAT',zlib.deflateSync(raw,{level:6})),ch('IEND',Buffer.alloc(0))]))}
const meta=JSON.parse(fs.readFileSync(D+'/meta.json')),C=meta.C,L=meta.level,SEA=L-.55;
const f32=n=>{const b=fs.readFileSync(D+'/'+n);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
const H0=f32('height.f32'),G=257;
const hash=(x,z)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s)},sm=t=>t*t*(3-2*t);
const noise=(x,z)=>{const a=Math.floor(x),b=Math.floor(z),u=sm(x-a),v=sm(z-b);const p=hash(a,b),q=hash(a+1,b),r=hash(a,b+1),s=hash(a+1,b+1);return p+(q-p)*u+(r-p)*v+(p-q-r+s)*u*v};
const fbm=(x,z,o)=>{let t=0,a=.5,f=1;for(let i=0;i<o;i++){t+=noise(x*f+i*17,z*f+i*9)*a;f*=2.03;a*=.5}return t};
const step=(x,a,b)=>sm(Math.min(1,Math.max(0,(x-a)/(b-a)))),mix=(a,b,t)=>a+(b-a)*t;
const cubic=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
const at0=(i,j)=>H0[Math.min(G-1,Math.max(0,j))*G+Math.min(G-1,Math.max(0,i))];
// world → grid
const gx=x=>((x-C.x)/C.size+.5)*(G-1),gz=z=>((z-C.z)/C.size+.5)*(G-1);
const base=(x,z)=>{const v=raw(x,z),t=v-L-6;return t>0?v+.55*t*t/(t+8):v};
const raw=(x,z)=>{const u=gx(x),v=gz(z),i=Math.floor(u),j=Math.floor(v),r=[];for(let k=-1;k<3;k++)r.push(cubic(at0(i-1,j+k),at0(i,j+k),at0(i+1,j+k),at0(i+2,j+k),u-i));return cubic(...r,v-j)};
// The mountains get the ridges and gullies a model maker would carve into them.
const high=(x,z)=>{const h=base(x,z),up=step(h-L,7,20),ridge=1-Math.abs(2*fbm(x*.05,z*.05,3)-0.9)*1.6;return h+up*((ridge-.45)*7.5+(fbm(x*.17,z*.17,3)-.44)*4.2)};
const Z=440,N=1536,h=new Float32Array(N*N),W=i=>((i+.5)/N-.5)*Z;
for(let j=0;j<N;j++)for(let i=0;i<N;i++)h[j*N+i]=high(C.x+W(i),C.z+W(j));
const px=Z/N;
// Trees: the game's own, and groves of the same kind on the foothills.
let s=7;const rnd=()=>((s=(s*16807)%2147483647)/2147483647);
const lane=(x,z)=>{const t=Math.min(1,Math.max(0,((x+14)*-42+(z-5)*24)/(42*42+24*24)));return Math.hypot(x+14+42*t,z-5-24*t)<19};
const trees=meta.T.map(t=>[t[0],t[2],t[3]*1.0,rnd()]).filter(t=>Math.hypot(t[0]+14,t[1]-4)>12&&!lane(t[0],t[1])&&!(t[0]>-8&&t[0]<14&&Math.abs(t[1])<11)&&Math.hypot(t[0]-45,t[1]+34)>12);
const src=fs.readFileSync(D+'/top.rgba');
const cl=v=>Math.min(2047,Math.max(0,Math.round(v)));const top=(i,j)=>{const x=cl((W(i)/C.size+.5)*2048-.5),y=2047-cl((W(j)/C.size+.5)*2048-.5),k=(y*2048+x)*4;return[src[k]/255,src[k+1]/255,src[k+2]/255]};
const topAt=(x,z)=>top(((x-C.x)/Z+.5)*N-.5,((z-C.z)/Z+.5)*N-.5);
let guard=0;while(trees.length<620&&guard++<40000){const x=C.x+(rnd()-.5)*C.size,z=C.z+(rnd()-.5)*C.size,y=base(x,z)-L;const c=topAt(x,z);
 if(y<.35||y>19||x>-26||c[2]>c[0]*1.25||c[1]<c[0]*1.2)continue; if(fbm(x*.022+3,z*.022,2)<(y>5?.36:.47))continue;
 if(Math.hypot(x+14,z-4)<13||lane(x,z))continue;if(trees.some(t=>(t[0]-x)**2+(t[1]-z)**2<9))continue; trees.push([x,z,.75+rnd()*.6,rnd()])}
const TREE=2.0,VE=1.25;
// Things and where they stand, each a little larger than life so that they can be seen.
const sets=[['cafe',[-6,L,0],1.85,9500,null],['tower',[45.4,5.9,-34.2],1.9,6500,null],['pier',[70.9,SEA,14.8],1.1,2600,null],['bits',[-235,33.8,-40],2.4,1500,c=>c[0]<-200],['bits',[22,SEA+.4,0],1.25,1600,c=>c[0]>5&&c[0]<34]];
// Light: the sun over the guest's left shoulder.
const sun=(()=>{const v=[.44,.62,.56],l=Math.hypot(...v);return v.map(n=>n/l)})();
const lit=new Float32Array(N*N);
const blockers=[[45.4,-34.2,8*1.2,15*1.9],[3,0,9,9]];
for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,a=h[k];if(a<SEA-30){lit[k]=1;continue}
 let vis=0;for(let q=0;q<3;q++){const jx=(q-1)*.05,dx=sun[0]+jx,dz=sun[2]-jx,dl=Math.hypot(dx,dz),sl=sun[1]*VE**-1/dl;let y=a+.25,t=1.2+hash(i,j)*1.2,clear=1;while(t<95){const X=i+dx/dl*t/px,Z=j+dz/dl*t/px,xi=X|0,zi=Z|0;if(xi<0||zi<0||xi>=N||zi>=N)break;const d=h[zi*N+xi]-(a+.25+sl*t);if(d>0){clear=Math.max(0,1-d*1.2);break}if(a+sl*t>72)break;t+=1+t*.035}vis+=clear/3}lit[k]=vis}
// Shadows of trees and buildings.
const stamp=(x,z,r,len,dark)=>{const dl=Math.hypot(sun[0],sun[2]),ux=-sun[0]/dl,uz=-sun[2]/dl,cx=x+ux*len/2,cz=z+uz*len/2,R=len/2+r;const i0=Math.max(0,((cx-R-C.x)/Z+.5)*N|0),i1=Math.min(N-1,((cx+R-C.x)/Z+.5)*N|0),j0=Math.max(0,((cz-R-C.z)/Z+.5)*N|0),j1=Math.min(N-1,((cz+R-C.z)/Z+.5)*N|0);
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const X=C.x+W(i)-x,Z=C.z+W(j)-z,al=Math.min(len,Math.max(0,X*ux+Z*uz)),d=Math.hypot(X-ux*al,Z-uz*al);lit[j*N+i]*=1-dark*(1-step(d,r*.55,r*1.1))}};
for(const t of trees)stamp(t[0],t[1],1.5*TREE*t[2],3*TREE*t[2],.66);
stamp(45.4,-34.2,7.5,26,.75);stamp(3,0,10,9,.6);
// A blurred copy of the land tells hollows from ridges.
const blur=(a,r)=>{const o=new Float32Array(N*N),t=new Float32Array(N*N);for(const [A,B,f] of [[a,t,1],[t,o,0]])for(let j=0;j<N;j++){let sum=0;const g=(i)=>f?j*N+Math.min(N-1,Math.max(0,i)):Math.min(N-1,Math.max(0,i))*N+j;for(let i=-r;i<=r;i++)sum+=A[g(i)];for(let i=0;i<N;i++){B[g(i)]=sum/(2*r+1);sum+=A[g(i+r+1)]-A[g(i-r)]}}return o};
const wide=blur(h,14),fine=blur(h,4);
const lin=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4,enc=c=>Math.round(255*Math.min(1,Math.max(0,c<=.0031308?c*12.92:1.055*c**(1/2.4)-.055)));
const hex=n=>[(n>>16)/255,(n>>8&255)/255,(n&255)/255].map(lin);
const [ROCK,ROCK2,SNOW,SAND,WET,WATER,ROAD,G1,G2,G3,DIRT]=[0xa09b90,0x6f6b64,0xf0f1ee,0xe6d3a4,0xb79d6c,0x4aa3b0,0x55565a,0x5c8a34,0x86aa45,0x44702c,0x9c7d52].map(hex);
const mask=new Float32Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const o=top(i,j);mask[j*N+i]=o[2]>o[0]*1.7&&o[2]>.12&&h[j*N+i]<L+1.5?1:0}
const pipe=(pts,w)=>{for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=C.x+W(i),z=C.z+W(j);for(let q=1;q<pts.length;q++){const [a,b]=[pts[q-1],pts[q]],ux=b[0]-a[0],uz=b[1]-a[1],t=Math.min(1,Math.max(0,((x-a[0])*ux+(z-a[1])*uz)/(ux*ux+uz*uz)));if(Math.hypot(x-a[0]-ux*t,z-a[1]-uz*t)<w)mask[j*N+i]=1}}};
pipe([[40,-143],[44,-154],[49,-166],[53,-178]],3.4);pipe([[45,144],[48,154],[50,164],[52,176]],3.4);
const wet=blur(mask,7);
// Where the floating piece of sea ends, by the angle around the middle.
const R0=360,rim=[];for(let q=0;q<R0;q++){const t=q/R0*Math.PI*2;let r=60;for(let v=60;v<250;v+=.5)if(Math.abs(Math.cos(t)*v)<189&&Math.abs(Math.sin(t)*v)<189&&base(C.x+Math.cos(t)*v,C.z+Math.sin(t)*v)>SEA)r=v;const d=Math.atan2(Math.sin(t-.07),Math.cos(t-.07));rim.push(r+13+27*Math.exp(-((d/.2)**2)))}
let edge=rim;for(let k=0;k<5;k++)edge=edge.map((_,q)=>{let s=0;for(let e=-4;e<=4;e++)s+=edge[(q+e+R0)%R0];return s/9});edge=edge.map((r,q)=>r+(noise(q*.21,3)-.5)*5+(noise((q%R0)*.6,8)-.5)*2);
for(let q=0;q<12;q++){const f=q/12;edge[R0-12+q]=mix(edge[R0-12+q],edge[0],f)}
const edgeAt=t=>{const u=((t/(Math.PI*2))%1+1)%1*R0,i=Math.floor(u);return mix(edge[i%R0],edge[(i+1)%R0],u-i)};
const out=Buffer.alloc(N*N*4);
for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,x=C.x+W(i),z=C.z+W(j),a=h[k],al0=a-L;
 const l=h[j*N+Math.max(0,i-1)],r=h[j*N+Math.min(N-1,i+1)],u=h[Math.max(0,j-1)*N+i],d=h[Math.min(N-1,j+1)*N+i];
 const flat=1-Math.max(step(wet[k],.4,.55)*(al0<1.6?1:0),step(SEA-a,0,.1));let nx=(l-r)*VE/(2*px)*flat,nz=(u-d)*VE/(2*px)*flat,nl=Math.hypot(nx,1,nz);nx/=nl;nz/=nl;const ny=1/nl,slope=1-ny;
 const o=top(i,j),n1=fbm(x*.09,z*.09,3),n2=noise(x*1.1,z*1.1),n3=hash(i,j),al=a-L;
 let c=[0,1,2].map(q=>mix(mix(G3[q],G1[q],step(n1,.25,.55)),G2[q],step(n1,.42,.75)*.8));
 c=c.map((v,q)=>v*(.8+.28*n2+.2*(n3-.5)));
 // flowers, trail, road and river keep the colours they have in the game
 const max=Math.max(...o),min=Math.min(...o),blue=o[2]>o[0]*1.7&&o[2]>.12,road=max<.02&&al<3,brown=o[0]>o[1]*1.08&&o[0]<.45&&al>.05&&al<44,white=min>.3&&al<14,flower=(!(o[0]>.36&&o[2]<o[1]*.86&&o[0]<o[1]*1.5)&&max>.3&&!blue&&al>-.1&&al<30&&(o[0]>o[1]*1.1||white));
 const rock=Math.max(step(slope,.3,.5)*step(al,-.2,.8),step(slope,.16,.34)*step(al,5,11),step(al,15,27)*.85*step(slope,.03,.14));const vein=fbm(x*.35,a*.9+z*.35,3);
 c=c.map((v,q)=>mix(v,mix(ROCK2[q],ROCK[q],step(vein,.25,.62)),rock));
 const snow=step(al+(n1-.5)*12,39,49)*(1-step(slope,.34,.6));c=c.map((v,q)=>mix(v,SNOW[q],snow));
 const beach=(x,z)=>0;const sandy=o[0]>.42&&o[2]<o[1]*.86&&o[0]<o[1]*1.5&&al<7?1:step(-al,.12,.5);const steep=step(slope,.3,.5)*step(al,-.2,.8);
 c=c.map((v,q)=>mix(v,mix(SAND[q],WET[q],step(SEA+.12-a,-.15,.15))*(.92+.14*n2),sandy*(1-steep)));
 if(brown&&!sandy)c=c.map((v,q)=>DIRT[q]*(.8+.35*n2));
 if(flower&&!sandy)c=o.map(v=>Math.min(1,v*1.1));
 if(road)c=ROAD.map(v=>v*(.85+.3*n3));
 const river=al<1.6?step(wet[k],.4,.55):0;let pad=x>-6&&x<13&&Math.abs(z)<10&&!road;if(pad)c=hex(0xb9b2a4).map(v=>v*(.9+.1*n2));const dep=SEA-a,sea=step(dep,.02,.12)*(1-river),water=pad?0:Math.max(river,sea);
 if(water){const deep=step(dep,.2,3.4)*sea,W1=hex(0x7fd4cf),W2=hex(0x2b8fa8),foam=sea*(1-step(dep,.05,.5+.5*n1));const w=[0,1,2].map(q=>mix(mix(mix(W1[q],WATER[q],river*(1-sea)),W2[q],deep),.93,foam*.85)*(.9+.2*fbm(x*.4,z*.4,2)));c=c.map((v,q)=>mix(v,w[q],water))}
 const ao=Math.min(1.12,Math.max(.55,1+(a-wide[k])*.045+(a-fine[k])*.12));
 const sunl=Math.max(0,nx*sun[0]+ny*sun[1]+nz*sun[2])*mix(lit[k],1,water*.25),sky=(.5+.5*ny);
 const S=[1.28,1.16,.94],A=[.36,.44,.56];
 for(let q=0;q<3;q++)out[k*4+q]=enc(c[q]*mix(ao,1,water)*(S[q]*sunl+A[q]*sky)*.92);const X=x-C.x,Y=z-C.z;out[k*4+3]=Math.hypot(X,Y)<edgeAt(Math.atan2(Y,X))?Math.round(255-77*water):0;}
png(N,N,out,D+'/land.png',4);
// ——— things
const V=[],K=[],I=[];
for(const [n,anchor,scale,target,test] of sets){const P=f32(n+'.pos'),Q=fs.readFileSync(D+'/'+n+'.col'),map=new Map(),pos=[],col=[],idx=[];const y0=base(anchor[0],anchor[2]);
 for(let t=0;t<P.length;t+=9){const c=[(P[t]+P[t+3]+P[t+6])/3,(P[t+1]+P[t+4]+P[t+7])/3,(P[t+2]+P[t+5]+P[t+8])/3];if(test&&!test(c))continue;if(n==='cafe'&&(c[1]<L-.25))continue;
  const id=[0,3,6].map(o=>{const q=[0,1,2].map(e=>P[t+o+e]),cc=[0,1,2].map(e=>Q[t+o+e]>>3),key=q.map(v=>Math.round(v*50)).join()+'|'+cc.join();let i=map.get(key);if(i===undefined){i=pos.length/3;map.set(key,i);pos.push(...q);col.push(...[0,1,2].map(e=>Q[t+o+e]/255))}return i});
  if(id[0]!==id[1]&&id[1]!==id[2]&&id[0]!==id[2])idx.push(...id)}
 const p=new Float32Array(pos),cc=new Float32Array(col);let ix=new Uint32Array(idx),err=0;
 if(ix.length/3>target){[ix,err]=MS.simplifyWithAttributes(ix,p,3,cc,3,[.35,.35,.35],null,target*3,.03,[]);if(ix.length/3>target*1.4)[ix,err]=MS.simplifySloppy(ix,p,3,null,target*3,.05)}
 const used=new Map();for(const i of ix){let q=used.get(i);if(q===undefined){q=V.length/3;used.set(i,q);const Y=n==='pier'||n==='bits'&&anchor[0]>0?anchor[1]:base(anchor[0],anchor[2]);
  V.push(anchor[0]+(p[i*3]-anchor[0])*scale,(Y-SEA)*VE+(p[i*3+1]-anchor[1])*scale,anchor[2]+(p[i*3+2]-anchor[2])*scale);K.push(...[0,1,2].map(e=>Math.round(cc[i*3+e]*255)),255)}I.push(q)}
 console.log(n,idx.length/3,'→',ix.length/3,used.size,'err',err,'ground',y0.toFixed(2))}
// ——— one file: heights above the sea, things, trees
const M=257,hh=new Int16Array(M*M);for(let j=0;j<M;j++)for(let i=0;i<M;i++){const x=C.x+(i/(M-1)-.5)*Z,z=C.z+(j/(M-1)-.5)*Z;hh[j*M+i]=Math.round((high(x,z)-SEA)*VE*200)}
const pv=new Int16Array(V.map((v,i)=>Math.round((i%3===0?v+100:v)*100)));const tr=new Int16Array(trees.flatMap(t=>[Math.round((t[0]+100)*100),Math.round((base(t[0],t[1])-SEA)*VE*100),Math.round(t[1]*100),Math.round(t[2]*TREE*1000)]));
const wide16=V.length/3>65535;if(wide16)throw 'too many';const ib=new Uint16Array(I),kb=Uint8Array.from(K);
const eb=new Int16Array(edge.map(v=>Math.round(v*100)));const head=new Uint32Array([M,V.length/3,I.length,trees.length]);const parts=[head,eb,hh,pv,tr,ib,kb];const pad=[];for(const a of parts){const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);pad.push(b,Buffer.alloc((4-b.length%4)%4))}
fs.writeFileSync(OUT,Buffer.concat(pad));console.log('bin',fs.statSync(OUT).size,'trees',trees.length,'verts',V.length/3);

// ——— the sky all around the room
{const w=1536,ht=768,o=Buffer.alloc(w*ht*3);const n3=(x,y,z)=>{const k=Math.floor(z),f=sm(z-k);return mix(noise(x+k*37.7,y+k*17.3),noise(x+k*37.7+37.7,y+k*17.3+17.3),f)};
const f3=(x,y,z,o)=>{let t=0,a=.5;for(let i=0;i<o;i++){t+=n3(x,y,z)*a;x=x*2.03+7;y=y*2.03+3;z=z*2.03+5;a*=.5}return t};
const top=[0x4f,0x9f,0xdb],mid=[0x9c,0xd2,0xee],low=[0xe9,0xf4,0xee];
const dens=(X,Y,Z)=>f3(X*2.1+4,Y*4.6+1,Z*2.1+9,5);
for(let j=0;j<ht;j++){const e=(.5-(j+.5)/ht)*Math.PI,Y=Math.sin(e),c=Math.cos(e);for(let i=0;i<w;i++){const a=(i+.5)/w*Math.PI*2,X=Math.cos(a)*c,ZZ=Math.sin(a)*c;const t=step(Y,-.02,.34),u=step(Y,.2,.95);const cover=mix(.585,.475,Math.exp(-(((Y-.24)/.17)**2)));const d=dens(X,Y,ZZ),cl=step(d,cover,cover+.075)*step(Y,-.02,.1);const sh=step(dens(X+.03,Y+.045,ZZ+.03)-d,-.09,.09);for(let q=0;q<3;q++){let v=mix(mix(low[q],mid[q],t),top[q],u);const cc=mix([255,253,247][q],[196,214,230][q],sh);v=mix(v,cc,cl*.94);o[(j*w+i)*3+q]=Math.round(v)}}}
png(w,ht,o,D+'/sky.png');}
