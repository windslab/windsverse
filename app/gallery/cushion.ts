import * as THREE from 'three';

/** A round floor cushion of woven cloth, tufted in the middle; radius and height in metres. */
export function floorCushion(radius: number, height: number) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  // A plain weave: threads over and under each other, none quite like the next.
  for (let j = 0; j < 32; j++)
    for (let i = 0; i < 32; i++) {
      const v = 150 + ((i + j) % 2) * 60 + ((i * 37 + j * 91) % 40);
      x.fillStyle = `rgb(${v},${v},${v})`;
      x.fillRect(i * 4, j * 4, 4, 4);
    }
  const weave = new THREE.CanvasTexture(c);
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.repeat.set(26, 9);
  weave.anisotropy = 4;
  const cloth = new THREE.MeshStandardMaterial({
      color: 0x7fa886,
      map: weave,
      bumpMap: weave,
      bumpScale: 0.6,
      roughness: 0.96,
      dithering: true,
    }),
    welt = new THREE.MeshStandardMaterial({ color: 0x3f6b49, roughness: 0.9 }),
    group = new THREE.Group(),
    profile: THREE.Vector2[] = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48 - 0.5) * Math.PI,
      up = Math.sin(a);
    profile.push(
      new THREE.Vector2(
        radius * Math.cos(a) ** 0.42 || 0,
        (Math.sign(up) * Math.abs(up) ** 0.9 * height) / 2,
      ),
    );
  }
  const body = new THREE.LatheGeometry(profile, 96),
    p = body.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i),
      pz = p.getZ(i),
      y = p.getY(i),
      r = Math.hypot(px, pz) / radius,
      around = Math.atan2(pz, px),
      // Pulled in by the button, with folds running out from it.
      fold = Math.abs(Math.sin(around * 5 + 0.4)) ** 0.5,
      pull =
        Math.exp(-((r / 0.2) ** 2)) * 0.5 + (1 - fold) * 0.16 * Math.exp(-(((r - 0.3) / 0.3) ** 2));
    p.setY(i, y * (1 - pull) + height / 2 + Math.sin(around * 2 + 1) * height * 0.015 * r);
  }
  body.computeVertexNormals();
  group.add(new THREE.Mesh(body, cloth));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.007, 8, 96), welt);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = height / 2;
  const button = new THREE.Mesh(new THREE.SphereGeometry(0.022, 20, 10).scale(1, 0.45, 1), welt);
  button.position.y = height * 0.76;
  group.add(rim, button);
  group.traverse((o) => {
    o.castShadow = o.receiveShadow = true;
  });
  return group;
}
