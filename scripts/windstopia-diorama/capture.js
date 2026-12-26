// Step 1 of 2: reads the island out of the running game, for the diorama in the gallery.
// In app/scene-3d.tsx, just after `scene.add(world.group)`, put for a moment (and take out again):
//   (window as any).__w = { THREE, world, scene, model, site, level, renderer, trafficModels };
// Then run this in the console of the café page, with something on port 8931 that saves what is
// posted to it under the name in the address.
await (async()=>{
// 1. from above, trees, flowers, cars and heights
const {THREE,world,model,site,renderer,trafficModels,level}=__w,g=world.group,send=(n,b)=>fetch('http://127.0.0.1:8931/'+n,{method:'POST',body:b}).then(r=>r.text());
const top=async(name,cx,cz,size,N,keep)=>{const s2=new THREE.Scene();s2.background=new THREE.Color('#c4a566');s2.add(new THREE.AmbientLight('#ffffff',Math.PI));const parent=g.parent,vis=new Map();g.children.forEach(c=>{vis.set(c,c.visible);c.visible=keep.test(c.name)});s2.add(g);const cam=new THREE.OrthographicCamera(-size/2,size/2,size/2,-size/2,1,400);cam.up.set(0,0,-1);cam.position.set(cx,200,cz);cam.lookAt(cx,0,cz);cam.updateMatrixWorld();const rt=new THREE.WebGLRenderTarget(N,N,{samples:4}),tm=renderer.toneMapping;rt.texture.colorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.setRenderTarget(rt);renderer.render(s2,cam);const px=new Uint8Array(N*N*4);renderer.readRenderTargetPixels(rt,0,0,N,N,px);renderer.setRenderTarget(null);renderer.toneMapping=tm;parent.add(g);g.children.forEach(c=>c.visible=vis.get(c));rt.dispose();await send(name,px)};
const all=/^World_(Terrain|River|Road|Marble_Path|Mountain_Trail|Lavender|Sunflowers|Wildflowers|Mountain_Dandelions|Ilalang|Dandelion|Zebra)/;
await top('top2.rgba',-106,.84,380,2048,all);
await top('near.rgba',-14,2,96,1024,/^World_(Terrain|River|Road|Marble_Path|Mountain_Trail|Lavender|Sunflowers|Wildflowers|Zebra)/);
const out={trees:[],flora:[],cars:[]};const m=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),sc=new THREE.Vector3(),c=new THREE.Color();
const can=g.getObjectByName('World_TreeCanopies');for(let i=0;i<can.count;i++){can.getMatrixAt(i,m);m.decompose(p,q,sc);can.getColorAt(i,c);out.trees.push([p.x,p.y,p.z,sc.x,sc.y,c.getHex()])}
const tint=(o)=>{const mt=[o.material].flat()[0],c=mt.color.clone();return c};
const kinds={};g.children.forEach(o=>{if(!o.isInstancedMesh||!/^World_Dandelion(s|_Blooms)$/.test(o.name))return;const k=kinds[o.name]??=(()=>{const e=o.geometry.index?o.geometry.toNonIndexed():o.geometry,a=e.attributes.color,P=[...e.attributes.position.array].map(v=>+v.toFixed(4)),b=tint(o);const K=[];for(let i=0;i<e.attributes.position.count;i++){const z=b.clone();if(a&&[o.material].flat()[0].vertexColors){z.r*=a.getX(i);z.g*=a.getY(i);z.b*=a.getZ(i)}K.push(+z.r.toFixed(3),+z.g.toFixed(3),+z.b.toFixed(3))}const r={name:o.name,P,K,at:[]};out.flora.push(r);return r})();for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);p.setFromMatrixPosition(m);if(Math.hypot(p.x+8,p.z)<48)k.at.push([...m.elements].map(v=>+v.toFixed(4)))}});
for(const v of trafficModels.slice(0,6)){const pos=v.position.clone(),rot=v.rotation.y,par=v.parent,vs=v.visible;v.visible=true;v.position.set(0,0,0);v.rotation.y=0;v.updateMatrixWorld(true);const P=[],K=[];v.traverse(o=>{if(!o.isMesh)return;const e=o.geometry.index?o.geometry.toNonIndexed():o.geometry,mt=[o.material].flat()[0];if(!mt.color)return;const a=e.attributes.color;for(let i=0;i<e.attributes.position.count;i++){p.fromBufferAttribute(e.attributes.position,i).applyMatrix4(o.matrixWorld);P.push(+p.x.toFixed(3),+p.y.toFixed(3),+p.z.toFixed(3));c.copy(mt.color);if(a&&mt.vertexColors)c.multiply(new THREE.Color(a.getX(i),a.getY(i),a.getZ(i)));K.push(+c.r.toFixed(3),+c.g.toFixed(3),+c.b.toFixed(3))}});out.cars.push({P,K});v.position.copy(pos);v.rotation.y=rot;v.visible=vs}
await send('extra.json',JSON.stringify(out));
const H=769,h=new Float32Array(H*H);for(let j=0;j<H;j++)for(let i=0;i<H;i++)h[j*H+i]=world.heightAt(-106+(i/(H-1)-.5)*440,.84+(j/(H-1)-.5)*440);await send('height2.f32',h);
// 2. solid things with the colour of every face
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
await send('meta.json',JSON.stringify({level,info,site}));
return JSON.stringify({info,road:road.slice(0,12),kids:model.children.length})})()
