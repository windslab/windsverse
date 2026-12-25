import * as THREE from 'three';
import { STORY } from './story';

const CLOTH = '#2d2d30',
  THREAD = '#efe8d8',
  GOLD = '#d2a656';
/** The drawings are made on a sheet a thousand units wide. */
const UNIT = 1000,
  /** Where the title starts, under the drawing. */
  TITLE = 1440;

type Pen = CanvasRenderingContext2D;
const path = (x: Pen, ...lines: string[]) => lines.forEach((d) => x.stroke(new Path2D(d)));
const ring = (x: Pen, cx: number, cy: number, r: number) => {
  x.beginPath();
  x.arc(cx, cy, r, 0, 7);
  x.stroke();
};
const star = (x: Pen, cx: number, cy: number, r: number) => {
  x.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2,
      l = i % 2 ? r * 0.28 : r;
    x.lineTo(cx + Math.sin(a) * l, cy + Math.cos(a) * l);
  }
  x.fill();
};

/** Lines and beads around the cloth, with scrolls in the corners. */
function border(x: Pen, high: number) {
  const gold = x.createLinearGradient(0, 0, UNIT, high);
  for (let i = 0; i <= 12; i++) gold.addColorStop(i / 12, i % 2 ? '#f0d08c' : '#b98a3c');
  x.strokeStyle = x.fillStyle = gold;
  x.lineCap = x.lineJoin = 'round';
  const frame = (d: number, notch: number) => {
    const r = UNIT - d,
      b = high - d;
    x.beginPath();
    x.moveTo(d + notch, d);
    x.lineTo(r - notch, d);
    x.arc(r, d, notch, Math.PI, Math.PI / 2, true);
    x.lineTo(r, b - notch);
    x.arc(r, b, notch, -Math.PI / 2, -Math.PI, true);
    x.lineTo(d + notch, b);
    x.arc(d, b, notch, 0, -Math.PI / 2, true);
    x.lineTo(d, d + notch);
    x.arc(d, d, notch, Math.PI / 2, 0, true);
    x.closePath();
    x.stroke();
  };
  x.lineWidth = 6;
  frame(26, 0);
  x.lineWidth = 2.6;
  frame(37, 0);
  x.lineWidth = 3.4;
  frame(66, 34);
  // A chain of beads and lozenges between them.
  const bead = (cx: number, cy: number, i: number) => {
    x.beginPath();
    if (i % 3) x.arc(cx, cy, 2.6, 0, 7);
    else
      for (const [a, b] of [
        [0, -7],
        [5.5, 0],
        [0, 7],
        [-5.5, 0],
      ])
        x.lineTo(cx + a, cy + b);
    x.fill();
  };
  const across = Math.round((UNIT - 230) / 48) * 3,
    down = Math.round((high - 230) / 48) * 3;
  for (let i = 0; i <= across; i++)
    for (const y of [51.5, high - 51.5]) bead(115 + ((UNIT - 230) * i) / across, y, i);
  for (let i = 0; i <= down; i++)
    for (const at of [51.5, UNIT - 51.5]) bead(at, 115 + ((high - 230) * i) / down, i);
  for (const [sx, sy] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    x.save();
    x.translate(sx > 0 ? 0 : UNIT, sy > 0 ? 0 : high);
    x.scale(sx, sy);
    star(x, 74, 74, 20);
    for (const turned of [false, true]) {
      x.save();
      // The second half of the corner is the first one mirrored over the diagonal.
      if (turned) x.transform(0, 1, 1, 0, 0, 0);
      x.lineWidth = 4;
      path(
        x,
        'M104 104 C150 92 176 112 172 142 C169 166 138 168 134 148 C132 136 146 130 152 140',
        'M150 97 C196 78 236 84 250 108 C262 130 236 146 224 130 C217 119 230 110 238 118',
        'M212 82 C258 70 300 74 340 84',
      );
      x.fill(new Path2D('M172 108 C186 116 192 130 190 146 C176 140 168 126 172 108Z'));
      x.fill(new Path2D('M254 100 C272 98 288 104 298 116 C280 120 262 114 254 100Z'));
      x.fill(new Path2D('M196 80 C204 92 216 96 230 92 C224 80 210 74 196 80Z'));
      bead(352, 85, 0);
      bead(366, 86, 1);
      x.restore();
    }
    x.restore();
  }
  // Between the drawing and the words.
  for (const side of [-1, 1]) {
    x.save();
    x.translate(UNIT / 2, TITLE - 18);
    x.scale(side, 1);
    x.lineWidth = 3.4;
    path(
      x,
      'M26 0 C60 -26 96 -22 104 0 C109 16 88 24 82 10 C79 1 90 -2 92 5',
      'M104 0 C150 14 200 2 330 0',
    );
    bead(344, 0, 0);
    x.restore();
  }
  star(x, UNIT / 2, TITLE - 18, 20);
}

/** The story in one line's thickness: from the friends at the bottom up to the stars. */
function drawing(x: Pen) {
  x.strokeStyle = THREAD;
  x.fillStyle = THREAD;
  x.lineWidth = 4;
  x.lineCap = x.lineJoin = 'round';

  // Old school friends on a hill under a tree, their bags beside them.
  path(
    x,
    'M120 1392 C250 1352 360 1346 500 1348 C650 1350 760 1358 880 1392',
    'M196 1370 C206 1320 204 1282 190 1240 M226 1364 C224 1320 226 1282 240 1240 M208 1290 C196 1270 180 1262 164 1258',
    'M160 1262 C118 1262 104 1218 136 1200 C122 1160 164 1130 196 1148 C214 1112 270 1116 280 1154 C318 1152 332 1198 304 1218 C316 1250 280 1272 250 1256 C226 1272 180 1276 160 1262Z',
    'M160 1204 C170 1196 182 1198 188 1206 M232 1180 C242 1172 256 1174 262 1184',
  );
  const friend = (at: number, foot: number, k: number, hair: string) => {
    x.save();
    x.translate(at, foot);
    x.scale(k, k);
    x.lineWidth = 4 / k;
    path(
      x,
      'M-36 0 C-40 -46 -34 -74 -13 -80 C-5 -82 5 -82 13 -80 C34 -74 40 -46 36 0',
      'M-20 0 C-22 -22 -22 -36 -19 -50 M20 0 C22 -22 22 -36 19 -50',
      hair,
    );
    ring(x, 0, -102, 18);
    x.restore();
  };
  const short = 'M-17 -108 C-8 -98 8 -98 17 -108',
    long = 'M-17 -110 C-24 -92 -22 -78 -16 -70 M17 -110 C24 -92 22 -78 16 -70',
    cap = 'M-18 -106 L18 -106 M-18 -104 C-26 -102 -30 -100 -32 -96';
  friend(400, 1350, 0.92, short);
  friend(476, 1349, 1, long);
  friend(554, 1349, 0.95, cap);
  friend(630, 1351, 1, short);
  friend(704, 1355, 0.88, long);
  path(
    x,
    // An arm around a shoulder, twice; and the school bags.
    'M508 1292 C526 1282 542 1282 556 1290',
    'M660 1290 C676 1282 690 1284 702 1292',
    'M762 1368 L762 1330 C762 1318 806 1318 806 1330 L806 1376 M762 1344 C776 1352 792 1352 806 1344 M774 1322 C774 1306 794 1306 794 1322',
    'M822 1382 L826 1350 L858 1354 L856 1388 M834 1350 C834 1338 850 1340 850 1353',
  );

  // The limestone hills of Pangkep, and the café going up in front of them.
  path(
    x,
    'M112 1060 C130 1000 128 930 160 900 C186 876 208 900 214 936 C224 890 244 836 280 838 C310 840 318 878 322 902',
    'M160 940 C166 960 164 980 170 1000',
    'M682 912 C694 866 716 826 748 832 C784 838 786 890 796 926 C808 896 836 890 852 920 C874 960 872 1010 888 1060',
    'M838 950 C834 970 842 990 838 1006',
    'M96 1060 L904 1060',
    // Walls, roof, awning.
    'M330 1060 L330 906 M670 1060 L670 906 M306 906 L694 906 L664 862 L336 862 Z',
    'M330 940 L670 940 M330 940 C330 962 364 962 364 940 C364 962 398 962 398 940 C398 962 432 962 432 940 C432 962 466 962 466 940 C466 962 500 962 500 940 C500 962 534 962 534 940 C534 962 568 962 568 940 C568 962 602 962 602 940 C602 962 636 962 636 940 C636 962 670 962 670 940',
    // Window with a lamp, a table and two cups; the door.
    'M356 1036 L356 976 L500 976 L500 1036 Z M428 976 L428 990 M414 1002 C414 986 442 986 442 1002 Z M380 1036 L380 1022 L398 1022 L398 1036 M458 1036 L458 1022 L476 1022 L476 1036',
    'M534 1060 L534 976 L604 976 L604 1060 M546 1016 L546 988 L592 988 L592 1016 Z M592 1030 L592 1036',
    // A ladder against the wall, someone on it with a brush, someone handing up a plank.
    'M700 1060 L650 900 M728 1060 L678 900 M694 1040 L721 1040 M687 1016 L714 1016 M679 992 L706 992 M672 968 L699 968 M665 944 L691 944',
    'M700 966 C712 940 716 926 712 906 C726 900 738 906 742 920 C742 940 736 956 730 966 L728 990 M712 966 L710 992 M714 912 C700 904 690 896 680 884 M680 884 L672 872',
    'M250 1060 L254 1010 M274 1060 L268 1010 M248 1010 C244 984 250 962 262 962 C274 962 280 984 274 1010 Z M270 972 C286 968 298 960 306 950 M214 990 L330 926 M210 982 L326 918',
  );
  ring(x, 728, 886, 13);
  ring(x, 262, 944, 13);
  // The sign on the roof: a cup, and its steam becomes the sea around an island.
  path(
    x,
    'M452 862 L452 850 L548 850 L548 862 M440 790 L560 790 C560 826 540 846 516 848 L484 848 C460 846 440 826 440 790 Z M558 800 C586 796 588 828 550 828',
    'M470 772 C452 744 488 726 470 696 C456 672 476 652 500 646',
    'M500 774 C484 748 518 728 502 700 C492 682 506 666 522 660',
    'M530 772 C516 748 550 730 534 704 C526 690 538 680 552 676',
  );
  x.font = "400 44px 'Crimson Upright', Georgia, serif";
  x.textAlign = 'center';
  x.fillText('W', 500, 830);
  path(
    x,
    'M190 646 C220 628 244 664 274 646 C304 628 328 664 358 646 C388 628 412 664 442 646 C472 628 496 664 526 646 C556 628 580 664 610 646 C640 628 664 664 694 646 C724 628 748 664 778 646 C794 638 804 640 816 646',
    'M250 676 C276 662 296 690 322 676 C348 662 368 690 394 676 M590 676 C616 662 636 690 662 676 C688 662 708 690 734 676',
    // The island, its lighthouse, a palm and a small house.
    'M288 622 C340 584 400 574 440 566 C500 548 580 550 622 572 C660 580 700 598 726 622',
    'M478 556 L490 420 L530 420 L542 556 M484 490 L536 490 M481 522 L539 522 M487 454 L533 454 M482 420 L538 420 M492 420 L492 392 L528 392 L528 420 M486 392 L510 368 L534 392 Z',
    'M536 398 L650 366 M536 412 L650 430 M484 398 L380 372 M484 412 L380 430',
    'M640 578 C648 548 646 526 636 502 M636 502 C616 490 600 494 590 508 M636 502 C630 482 614 474 598 478 M636 502 C644 482 662 478 676 488 M636 502 C656 498 670 506 676 520',
    'M366 588 L366 556 L386 538 L406 556 L406 578 M380 584 L380 566 L392 566 L392 581',
  );
  // And above it the sky: a ringed planet, the moon, Scorpius, a shooting star.
  ring(x, 250, 292, 42);
  path(
    x,
    'M210 306 C176 326 166 340 178 346 C200 356 300 312 326 280 C336 266 320 262 290 276',
    'M758 214 C716 214 694 254 712 288 C728 320 772 322 792 294 C756 300 732 262 758 214Z',
    'M330 190 L428 150 M352 200 L404 178',
    'M456 236 L478 262 L470 296 M478 262 L520 272 L546 278 L566 296 L588 336 M588 336 L594 362',
  );
  x.fillStyle = GOLD;
  for (const [cx, cy, r] of [
    [456, 236, 12],
    [478, 262, 12],
    [470, 296, 12],
    [520, 272, 12],
    [546, 278, 22],
    [566, 296, 11],
    [588, 336, 12],
    [594, 362, 12],
    [440, 145, 20],
    [600, 168, 15],
    [668, 236, 11],
    [360, 262, 13],
    [836, 372, 15],
    [170, 430, 14],
    [300, 480, 9],
    [742, 470, 12],
    [826, 240, 9],
    [182, 210, 11],
    [560, 220, 8],
    [380, 330, 8],
    [690, 160, 8],
    [812, 540, 9],
    [208, 560, 9],
  ])
    star(x, cx, cy, r);
}

/** At the foot: somebody standing inside the frame of a painting that is not finished. */
function painting(x: Pen, y: number) {
  x.save();
  x.translate(UNIT / 2, y);
  x.strokeStyle = THREAD;
  x.lineWidth = 4;
  path(
    x,
    'M-110 0 L-110 -170 L110 -170 L110 -84',
    'M-96 0 L-96 -156 L96 -156 L96 -92',
    'M-190 0 L60 0 C100 0 118 -20 112 -44',
    'M-92 -40 C-60 -72 -44 -84 -26 -64 C-8 -100 22 -104 40 -72 C56 -88 76 -80 92 -62',
    'M-14 0 L-10 -40 M14 0 L10 -40 M-16 -40 C-20 -70 -12 -86 0 -86 C12 -86 20 -70 16 -40 Z',
    // The brush that still draws the frame.
    'M112 -44 C104 -62 112 -78 124 -86 C136 -76 134 -58 112 -44 M118 -88 L190 -190 M132 -80 L200 -182 M190 -190 C198 -198 208 -192 200 -182',
  );
  ring(x, 0, -102, 14);
  x.fillStyle = GOLD;
  star(x, -56, -122, 13);
  star(x, 54, -128, 9);
  star(x, -190, -70, 10);
  star(x, 250, -60, 12);
  x.restore();
}

/** A strip of lace that repeats: net, flowers, and scallops along the edge. */
function lace() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const x = c.getContext('2d')!;
  x.strokeStyle = x.fillStyle = '#4b4b50';
  x.lineCap = 'round';
  x.fillRect(0, 0, 256, 20);
  // The net only inside the scallop.
  x.save();
  x.beginPath();
  x.moveTo(0, 0);
  x.lineTo(256, 0);
  x.lineTo(256, 210);
  x.bezierCurveTo(240, 330, 180, 366, 128, 366);
  x.bezierCurveTo(76, 366, 16, 330, 0, 210);
  x.clip();
  x.lineWidth = 3;
  for (let i = -24; i < 40; i++) {
    x.beginPath();
    x.moveTo(i * 16, 0);
    x.lineTo(i * 16 + 384, 384);
    x.moveTo(i * 16, 0);
    x.lineTo(i * 16 - 384, 384);
    x.stroke();
  }
  x.restore();
  const flower = (cx: number, cy: number, r: number, n: number) => {
    for (let i = 0; i < n; i++) {
      x.save();
      x.translate(cx, cy);
      x.rotate((i / n) * Math.PI * 2);
      x.beginPath();
      x.ellipse(0, -r * 0.62, r * 0.24, r * 0.4, 0, 0, 7);
      x.fill();
      x.restore();
    }
    x.globalCompositeOperation = 'destination-out';
    x.beginPath();
    x.arc(cx, cy, r * 0.2, 0, 7);
    x.fill();
    x.globalCompositeOperation = 'source-over';
    x.lineWidth = 6;
    ring(x, cx, cy, r * 0.2);
  };
  flower(128, 196, 92, 8);
  for (const cx of [0, 256]) flower(cx, 76, 52, 6);
  x.lineWidth = 12;
  path(x, 'M0 210 C16 330 76 366 128 366 C180 366 240 330 256 210');
  for (let i = 1; i < 10; i++) {
    // Little loops along the scallop.
    const t = i / 10,
      u = 1 - t,
      px = 3 * u * u * t * 16 + 3 * u * t * t * 76 + t ** 3 * 128,
      py = u ** 3 * 210 + 3 * u * u * t * 330 + (3 * u * t * t + t ** 3) * 366;
    x.lineWidth = 5;
    ring(x, px - 5 * u, py + 7, 7);
    ring(x, 256 - px + 5 * u, py + 7, 7);
  }
  // A gold thread where it is sewn on.
  x.fillStyle = GOLD;
  for (let i = 0; i < 8; i++) x.fillRect(i * 32 + 4, 8, 20, 6);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

/** Threads over and under each other, as heights. */
function linen() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  let seed = 5;
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 16; j++) {
      seed = (seed * 16807) % 2147483647;
      const up = (i + j) % 2,
        tone = 120 + (seed % 90),
        g = up
          ? x.createLinearGradient(i * 8, 0, i * 8 + 8, 0)
          : x.createLinearGradient(0, j * 8, 0, j * 8 + 8);
      g.addColorStop(0, '#222');
      g.addColorStop(0.5, `rgb(${tone},${tone},${tone})`);
      g.addColorStop(1, '#222');
      x.fillStyle = g;
      x.fillRect(i * 8, j * 8, 8, 8);
    }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

/** Dark cloth from under the ceiling, `w` wide, with lace along its lower edge. */
export function banner(w: number, low: number, high: number, coarse: boolean) {
  const group = new THREE.Group(),
    trim = 0.19,
    foot = low + trim,
    sheet = document.createElement('canvas');
  sheet.width = coarse ? 1000 : 1400;
  sheet.height = Math.round((sheet.width * (high - foot)) / w);
  const x = sheet.getContext('2d')!,
    tall = ((high - foot) / w) * UNIT,
    map = new THREE.CanvasTexture(sheet);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const write = () => {
    x.setTransform(sheet.width / UNIT, 0, 0, sheet.width / UNIT, 0, 0);
    x.fillStyle = CLOTH;
    x.fillRect(0, 0, UNIT, tall);
    // Threads a little thicker or thinner than the rest.
    for (let i = 0; i < 900; i++) {
      const a = (i * 0.618) % 1,
        b = (i * 0.7549) % 1,
        long = 60 + ((i * 37) % 240);
      x.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.12)';
      if (i % 3) x.fillRect(a * UNIT, b * tall, 1.6, long);
      else x.fillRect(a * UNIT, b * tall, long, 1.6);
    }
    border(x, tall);
    drawing(x);
    x.save();
    x.translate(0, TITLE);
    x.fillStyle = x.strokeStyle = THREAD;
    const font = (size: number) => (x.font = `400 ${size}px 'Crimson Upright', Georgia, serif`);
    x.textAlign = 'center';
    x.lineWidth = 4;
    ring(x, UNIT / 2, 120, 62);
    font(70);
    x.fillText('W', UNIT / 2, 143);
    font(30);
    x.fillText('T H E   S T O R Y   O F', UNIT / 2, 265);
    font(112);
    x.fillText('Winds Space', UNIT / 2, 370);
    x.fillStyle = GOLD;
    x.fillRect(420, 415, 160, 3);
    x.fillStyle = THREAD;
    const size = 45;
    x.textAlign = 'left';
    font(size);
    let y = 505;
    for (const part of STORY) {
      let line = '';
      const put = () => {
        x.fillText(line, 118, y);
        y += size * 1.3;
      };
      for (const word of part.split(' ')) {
        const next = line ? line + ' ' + word : word;
        if (x.measureText(next).width > 768) {
          put();
          line = word;
        } else line = next;
      }
      put();
      y += size * 0.62;
    }
    x.fillText('— Winds', 118, y + 4);
    x.restore();
    painting(x, tall - 118);
    map.needsUpdate = true;
  };
  write();
  void new FontFace('Crimson Upright', 'url(/gallery/fonts/CrimsonPro-Regular.ttf?v=1)')
    .load()
    .then(
      (face) => {
        document.fonts.add(face);
        write();
      },
      () => {},
    );
  const hang = (from: number, to: number, rows: number) => {
    const g = new THREE.PlaneGeometry(w, to - from, 64, rows).translate(0, (from + to) / 2, 0),
      p = g.attributes.position;
    // It hangs in soft folds, deeper towards the sides.
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / w,
        y = p.getY(i),
        deep = 0.012 + 0.05 * Math.abs(u) ** 1.5;
      p.setZ(i, Math.sin(u * 27 + Math.sin(y * 0.6) * 0.8) * deep);
    }
    g.computeVertexNormals();
    return g;
  };
  const weave = linen(),
    edge = lace();
  weave.repeat.set(w * 26, (high - foot) * 26);
  edge.repeat.set(11, 1);
  const fabric = new THREE.MeshStandardMaterial({
    map,
    bumpMap: weave,
    bumpScale: 1.4,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  // The lamps hardly reach the drawing under the ceiling: it is lifted out of the dark a little.
  fabric.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * 0.62 * smoothstep( 0.42, 0.95, vMapUv.y );`,
    );
  };
  const words = new THREE.Mesh(hang(foot, high, 48), fabric),
    hem = new THREE.Mesh(
      hang(low, foot + 0.008, 2),
      new THREE.MeshStandardMaterial({
        map: edge,
        roughness: 0.9,
        transparent: true,
        alphaTest: 0.08,
        side: THREE.DoubleSide,
      }),
    ),
    rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, w + 0.16, 14).rotateZ(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x8a6a3c, roughness: 0.4, metalness: 0.7 }),
    );
  hem.position.z = 0.002;
  rod.position.y = high;
  words.receiveShadow = hem.receiveShadow = true;
  group.add(words, hem, rod);
  return { group, words };
}
