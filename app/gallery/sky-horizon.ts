import * as THREE from 'three';

// The edge of the sky over Pangkep: the karst hills around, dark before the last glow of the air.
// Taken from the outline of the owner's own picture of the mountains; the directions are not measured.

/** How high the hills stand, all around in half degrees, from "(" for the lowest to "x" for the highest. */
const HILLS =
  '())*,58;<=?BDGHHHG>8.+-,++,,--...///000013578:;=?@AB@ABDDFGHIJKKKJIFB@@@@@@@??@@>=======<;:9<?BEGJLNPRTVX[]___ababdhjnqurrljhgebaa_]]ZZYXXWWTSONLJHIIJJH@@?@@@@?>>>?@BBBBA@?@@CEEEEDDB@765433100/./001233456778889:::;;;;;;;;<<<>>?@@@@@@@???@@@@ABCCDEFFGEEEFFFFGGHHHIIIIIHGFEDDCCBBBAAA@@?>;8888888999989<?@>::<=>>>>>=>>>>>=;:<>>??@?>??@@AAACCCDDEEEEEEEEEEEEEEEEEDDDEEDDCCCA?@BCDEFEDB=:;<==>?????ABBBBBBBBAAAAAAABAEEGEECBCDFFGHGA>=;788899:::::;;853245689:;<=??@ABBCCCHJOTZaccddeecaKHCKNOOOOOOOOOOOONNMMLLKLKKKKKKIIHJLNPPPOKKJKKLMNNNNNMLJHGJIHDBA>==<<=>CNQRRSSTW[XYRNKHIKKJKJKJKJJJJJKMNOPQPPPPPPPPQQSSSTSSRRRQQPPPPPPPQQSTUWY]]_aaabcdddeeffgiknprtvxxwurqpponlkklmhgcbaa^[ZXUTRPOMKIIIIHHHHHHHHHHIHHIIHHIHGGFEEDCDDEEEEFEFFFFEFFFF';

export function horizon({
  radius: R,
  centre,
  show,
  home,
}: {
  radius: number;
  centre: THREE.Vector3;
  show: { value: number };
  home: { value: number };
}) {
  const at: number[] = [],
    edge: number[] = [],
    index: number[] = [],
    MANY = HILLS.length,
    // Where the picture ends it runs softly into its beginning.
    hill = (i: number) =>
      THREE.MathUtils.lerp(
        HILLS.charCodeAt(i % MANY),
        HILLS.charCodeAt((2 * MANY - 1 - (i % MANY)) % MANY),
        0.5 * THREE.MathUtils.smoothstep(Math.abs((i % MANY) - MANY / 2), MANY / 2 - 40, MANY / 2),
      );
  for (let i = 0; i <= MANY; i++) {
    const a = (i / MANY) * Math.PI * 2,
      high = 0.022 + ((hill(i) - 40) / 80) * 0.062;
    for (const top of [0, 1, 2]) {
      at.push(a, top === 2 ? 0.42 : high, 0);
      edge.push(top);
    }
    if (i < MANY)
      for (const k of [0, 1])
        index.push(
          i * 3 + k,
          i * 3 + k + 1,
          i * 3 + k + 3,
          i * 3 + k + 3,
          i * 3 + k + 1,
          i * 3 + k + 4,
        );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(index);
  const mesh = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { show, home },
      // The hills sink away as one takes off.
      vertexShader: `attribute float edge; uniform float home; varying float vEdge, vHigh; varying float vRound;
        void main(){ float up = edge < .5 ? -.03 : edge < 1.5 ? position.y * home - .03 * (1. - home) : position.y; vEdge = edge; vHigh = up; vRound = position.x;
          vec3 d = vec3(sin(position.x) * cos(up), sin(up), -cos(position.x) * cos(up)); gl_Position = projectionMatrix * modelViewMatrix * vec4(d * ${(R - 0.08).toFixed(3)} + vec3(${centre.x.toFixed(4)}, ${centre.y.toFixed(4)}, ${centre.z.toFixed(4)}), 1.); }`,
      fragmentShader: `uniform float show, home; varying float vEdge, vHigh, vRound;
        void main(){ float hill = 1. - step(1.0001, vEdge); vec3 air = mix(vec3(.075, .088, .125), vec3(.13, .1, .075), .5 + .5 * cos(vRound - 3.9)) * exp(-max(vHigh, 0.) * 9.) * smoothstep(.42, .2, vHigh);
          gl_FragColor = vec4(mix(air, vec3(.006, .008, .013), hill), hill) * show * home; }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 2.6;
  return mesh;
}
