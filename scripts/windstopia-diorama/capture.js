// Step 1 of 2: reads the island out of the running game, for the diorama in the gallery.
// In app/scene-3d.tsx, just after `scene.add(world.group)`, put for a moment (and take out again):
//   (window as any).__w = { THREE, world, scene, model, site, level, renderer };
// Then run this in the console of the café page, with something on port 8931 that saves what is
// posted to it under the name in the address.
await (async()=>{
const {THREE,world,model,site,renderer,level,trafficModels}=__w;
const send=(n,b)=>fetch('http://127.0.0.1:8931/'+n,{method:'POST',body:b}).then(r=>r.text());
const C={x:-106,z:0.84,size:380}, g=world.group;
// 1. seen from above, evenly lit
const N=2048, keep=/^World_(Terrain|River|Road|Marble_Path|Mountain_Trail|Dandelions|Lavender|Sunflowers|Wildflowers|Mountain_Dandelions|Zebra)/;
const s2=new THREE.Scene(); s2.background=new THREE.Color('#3f8f9a');
s2.add(new THREE.AmbientLight('#ffffff',Math.PI));
const parent=g.parent, vis=new Map(); g.children.forEach(c=>{vis.set(c,c.visible);c.visible=keep.test(c.name)});
s2.add(g);
const cam=new THREE.OrthographicCamera(-C.size/2,C.size/2,C.size/2,-C.size/2,1,400); cam.up.set(0,0,-1);cam.position.set(C.x,200,C.z);cam.lookAt(C.x,0,C.z);cam.updateMatrixWorld();
const rt=new THREE.WebGLRenderTarget(N,N,{samples:4}); const tm=renderer.toneMapping; renderer.toneMapping=THREE.NoToneMapping;
renderer.setRenderTarget(rt);renderer.render(s2,cam);const px=new Uint8Array(N*N*4);renderer.readRenderTargetPixels(rt,0,0,N,N,px);renderer.setRenderTarget(null);renderer.toneMapping=tm;
parent.add(g);g.children.forEach(c=>c.visible=vis.get(c));rt.dispose();
await send('top.rgba',px);
// 2. heights
const H=257,h=new Float32Array(H*H);for(let j=0;j<H;j++)for(let i=0;i<H;i++)h[j*H+i]=world.heightAt(C.x+(i/(H-1)-.5)*C.size,C.z+(j/(H-1)-.5)*C.size);
await send('height.f32',h);
// 3. trees
const m=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),sc=new THREE.Vector3(),col=new THREE.Color(),T=[];
const can=g.getObjectByName('World_TreeCanopies');for(let i=0;i<can.count;i++){can.getMatrixAt(i,m);m.decompose(p,q,sc);if(can.instanceColor)can.getColorAt(i,col);T.push([+p.x.toFixed(2),+p.y.toFixed(2),+p.z.toFixed(2),+sc.x.toFixed(3),+sc.y.toFixed(3),col.getHexString()])}
// 4. solid things with the colour of every face
const cvs=new Map();const pix=t=>{const im=t.image;if(!im)return null;if(cvs.has(im))return cvs.get(im);let r=null;try{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,64,64);r=x.getImageData(0,0,64,64).data}catch(e){}cvs.set(im,r);return r};
const grab=(roots,skip)=>{const P=[],K=[];let missed=0;const v=new THREE.Vector3(),uv=new THREE.Vector2(),c=new THREE.Color(),t3=new THREE.Color(),im=new THREE.Matrix4();
for(const root of roots){root.updateMatrixWorld(true);root.traverse(o=>{if(!o.isMesh||skip?.(o))return;for(let u=o;u&&u!==root.parent;u=u.parent)if(!u.visible)return;
const geo=o.geometry,pos=geo.attributes.position,ix=geo.index,mats=[o.material].flat(),n=ix?ix.count:pos.count;
const groups=geo.groups.length&&Array.isArray(o.material)?geo.groups:[{start:0,count:n,materialIndex:0}];
for(const gr of groups){const mt=mats[gr.materialIndex]||mats[0];if(!mt.visible||(mt.transparent&&mt.opacity<.6)||(mt.transmission>0)||mt.isShaderMaterial||!mt.color)continue;
const tex=mt.map&&pix(mt.map);if(mt.map&&!tex)missed++;
for(let i=gr.start;i<Math.min(n,gr.start+gr.count);i+=3){const id=[0,1,2].map(k=>ix?ix.getX(i+k):i+k);c.copy(mt.color);
if(tex&&geo.attributes.uv){let u=0,w=0;id.forEach(k=>{uv.fromBufferAttribute(geo.attributes.uv,k);mt.map.transformUv(uv);u+=uv.x/3;w+=uv.y/3});const X=Math.min(63,Math.floor((u-Math.floor(u))*64)),Y=Math.min(63,Math.floor((w-Math.floor(w))*64)),z=(Y*64+X)*4;t3.setRGB(tex[z]/255,tex[z+1]/255,tex[z+2]/255,THREE.SRGBColorSpace);c.multiply(t3)}
if(mt.vertexColors&&geo.attributes.color){t3.setRGB(0,0,0);id.forEach(k=>{t3.r+=geo.attributes.color.getX(k)/3;t3.g+=geo.attributes.color.getY(k)/3;t3.b+=geo.attributes.color.getZ(k)/3});c.multiply(t3)}
if(mt.emissive&&mt.emissiveIntensity&&!mt.emissiveMap)c.add(t3.copy(mt.emissive).multiplyScalar(Math.min(.5,mt.emissiveIntensity)));
const o3=c.clone().convertLinearToSRGB();
for(const k of id){v.fromBufferAttribute(pos,k).applyMatrix4(o.matrixWorld);P.push(v.x,v.y,v.z);K.push(o3.r*255,o3.g*255,o3.b*255)}}}})}
return {P:new Float32Array(P),K:Uint8ClampedArray.from(K),missed}};
const road=[];model.traverse(o=>{if(/jalan|road|aspal/i.test(o.name))road.push(o.name)});
const pick=r=>g.children.filter(c=>r.test(c.name));const sets={tower:pick(/^World_(Observatory)/),cafe:[model],pier:pick(/^World_(Pier|Fishing)/),bits:pick(/^World_(Bridge|Marble_Rocks|Tower_Sign|Trail_Sign|Campfire|Trail_Wood|Camp$)/)};
const info={};for(const [k,r] of Object.entries(sets)){const d=grab(r);await send(k+'.pos',d.P);await send(k+'.col',d.K);const b=new THREE.Box3().setFromArray(d.P);info[k]=[d.P.length/9,d.missed,b.min.toArray().map(x=>+x.toFixed(1)),b.max.toArray().map(x=>+x.toFixed(1))]}
await send('meta.json',JSON.stringify({C,T,level,info,site,regions:world.regionAt?1:0}));
return JSON.stringify({info,trees:T.length,t0:T.slice(0,3),road:road.slice(0,12),kids:model.children.length})})()
