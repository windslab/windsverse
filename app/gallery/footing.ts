import * as THREE from 'three';

// Where Luna can walk, and where the eye behind her can be, in every room of the gallery. Measured once
// from the rooms themselves: a plan of cells of 10 cm, one bit each, row by row from (x, z), the nearest
// corner at the back left. Seen from its doorway (z = 0) a room lies along -z. When furniture moves, the
// plan has to be measured again. The meadow of Windstopia has no plan: there she walks on hills.

export type Plan = { x: number; z: number; w: number; h: number; walk: string; see: string };
export const CELL = 0.1;
export const PLANS: Record<string, Plan> = {
  menu: {
    x: -2.5,
    z: -5.8,
    w: 50,
    h: 65,
    walk: 'AAAAAMAAAP////8/AP//////A/7/////H/z///////D//////+P//////5///////3/+///////5///////n//////+f//////9//v//////+f//8///5///Af7/n///A/D/f/7/D8D///n/HwD+/+f/fwD4/5///wHg/3/+/weA///5/x8A/v/n/38A+P+f//8B4P9//v8HgP//+f9/gP//5///////3///////f/////////3///////f//////9///////3/////////9///////n//////+f//////9//v8PwP//+f8/AP//5///APz/v///A/D///7/D8D///v/PwD//+f//////5///////3/+///////5///////n//////+f//////9//v//////+f//////5///////n///////f/7///////n//////wcA/v//AQAA+P//BwAA4P//HwAAgP//fwAAAP7//wEAAPj//wcAAOD//x8AAID//38AAAD+//8BAAD4//8HAADg//8fAAA=',
    see: 'AAAAAAAAABAAAAAAAPz/////APz/////D/j/////f+D//////8H//////w///////z/8///////w///////j//////8P//////8//P//////8P9/8v//w///gP//D///AfD/P/z/B4D///D/DwD+/8P/PwD4/w///4Dw/z/8/wf////w///////D//////8P//////9//P//////8f//////x///////H///////f/z///////H//////8f//////x///////3/8///////x///////n//////+f//////9//v//////+f//////5///////j///////P/7///////j//////+P//////4///////z/+///////w///////D//////8P//////8//P//////8P//////w///////D///////P/z//////wCA//9/AAAA/P//AAAA8P//AwAAwP//DwAAAP//PwAAAPz//wAAAPD//wMAAMD//w8AAAD//z8AAAD8//8AAADw//8DAADA//8PAAA=',
  },
  library: {
    x: -4,
    z: -7.6,
    w: 83,
    h: 83,
    walk: 'AAAAAOD/AAAAAAAAAAD3/38AAAAAAACA////DwAAAAAAAP7///8AAAAAAAD8////DwAAAAAA+P////8FAAAAAPD//////wAAAADg/x8A4P8PAAAAAP8fAAD4/wAAAAD8H+D/Af4PAAAA8D/w///A/wEAAOB/4P//H/gfAACA/+H///+D/wEAAP6H////f/AfAAD4D/////8H/wEA4B/8//////AfAAD/+P////8P/wEA/Of///////AHAPCf//////8PfwCAf/7///////gDAP7z//////+PPwD4z/////////gBwD/////////HPwD++f//////Z/wD+Of//////w+AH8Cf//////9/APgA//z//////wPAD/jn//////8HAH7An///////PwDgA/78//////8BAD/48///////AwD8wZ///////x8AwA/+/P//////AQB+8Of//////x8A4Icf////////B4A//vj//w/g/z+A+Pfn//9/APz/A8T/P////wPg/x84/v/5//8fAP//zP//z////wAI/v///3/+//8DYPD/////8///HwCD/////5////8AGPz//////P//B8Dx/////+f///8H/v///78//////////////fP//////////8+f//////////9//vz///////////Hn//////////+Pf/7/////////P/jz///////////BP///////////B/z5/////////z/gz///////////Af/8/////////wfwz/////////8/gH/+/////////wH45/////////8HwB/+////////PwB8+P////////8B4OH////////HBwDC////////Hz4AAP///////3/gAAD8////////hwcA8P///////z8cAOD/////////fwAA/v////////8BAPD/////////DwAA/////////z8AAPD/////////AAAAAAD8//8AAAAAAAAA8P//DwAAAAAAAID//38AAAAAAAAA/P//AwAAAAAAAOD//x8AAAAAAAAA////AAAAAAAAAPj//wcAAAAAAADA//8/AAAAAAAAAP7//wEAAAAAAADw//8PAAAAAAAAgP//fwAAAAAAAAD8//8DAAAAAA==',
    see: 'AAAAAAABAAAAAAAAAAAA/wcAAAAAAAAAuP//AwAAAAAAAPz//z8AAAAAAADw////BwAAAACA8f///38AAAAAAPz/////LwAAAADg/38A+P/HAAAAAP8/AAD8/wcAAAD8fwAAgP8fAAAA8H+A/wfg/w0AAMD/gf//A/7/AAAA/4P////A/wMAAPwP////H/wPAADwP/7///+D/wAAwP/7////P/gPAAD+//////+HfwAA+P////////gDAOD///////+PPwAA//////////gBAPz////////PHwDw////////f/wAgP/////////HDwD8////////f/4A8P/////////jD4D/////////P34A/v/////////xB/D////////Pnz+A////////P/z4Af7////////g7x/w////////h///gf///////3/8/z/8////////9///8ef//////////4cf/v////////8f/PD//////////+GH//////////8/P/7///////////n7/////8H////P//////8H/P//f/7/////P+D////z//////8B////n///////D/j////8///////g////5///////j////x//////////////+P///////////4f///////////8//P///////////+D///////////8H////////////H/D///////////+A////////////A/z//////////x/A////////////AP7//////////wPg//////////8fAP/5/////////wDwh/////////8DgH/+////////HwD4//////////8AwP//////////AwD8/////////x8A4P//////////AAD+/////////wMA8P////////8PAMD/////////PwAA/P////////8AAOD/////////BwAA/v///////x8AAAAAgP//HwAAAAAAAAD4/38AAAAAAAAA4P//BwAAAAAAAAD//z8AAAAAAAAA+P//AQAAAAAAAMD//w8AAAAAAAAA/v9/AAAAAAAAAPD//wMAAAAAAACA//8fAAAAAAAAAPz//wAAAAAAAADg//8HAAAAAAAAAP//PwAAAAAAAAD4//8BAAAAAA==',
  },
  memoirs: {
    x: -3.5,
    z: -7,
    w: 67,
    h: 77,
    walk: '8ADw////AeCB/////////w/8////////f+D/////////A/////////8f+P/////////A/////////wf+////////P/D/////////Af7///////8P8P///////3+A/////////wP8////////H+D/////////AP////////8H+P///////x/A/////////wD+n///////B/D//A/A//8/gP//HwD4//8B/P9/AID//w/w//8BAPj/f8D//wcAgP//A/7/HwAA+P9/8P//AADA//+D//8DAAD8/x/8/x8AAOD//+D//wAAAP//B///AwAA8P8/+P8fAACA///B//8AAAD8/w/8/wcAAOD/f8D/PwAAAP//Af7/AwAA/P8P+P8fAADg/3/A//8AAAD//wP+/w8AAPz/H/D/fwAA4P//gP//BwCA//8H/P9/AAD+/z/A//8HAPj//wH+//8A8P//D/j//x/g//9/gP////n///8D/P///////x/w/////////4D/////////B/j///////8/wP////////8B/v///////w/w////////f4D/////////A/z///////8f4P/////////8/////////wf8/////////+D/////////Af////////8P+P///////3/A/////////wP+////////HwAA8P////y8AACA////BwAAAAD8//8/AAAAAOD///8BAAAAAP///w8AAAAA4P//HwAAAAAA////AAAAAAD4//8HAAAAAMD//z8AAAAAAP7//wEAAAAA8P//DwAAAACA//9/AAAAAAD8//8DAAAAAOD//x8AAAAAAP///wAAAAAA+P//BwAA',
    see: 'AAAAAAAAAAAAB4D///8HAAf4////////P8D/////////Af7///////8P8P///////3+A/////////wP8////////H+D/////////AP////////8H8P///////z+A/////////wH8////////B+D///////8/AP////////8D+P///////x/A/////////wD+////////B/D///////8/gP////////8A/P///////wfg////////fwD/////////A/j///////8/4P////////8B/////////w/4////////f8D////n////A/7//x/+//8f8P///+D///+A//8/B////wf4//9w+P//P8D//8/n////AP7///////8H8P///////z+A/////////wH8/////P//D+D////D//9/AP///z////8D+P///////x/A/////////wD+////////B/D///////8/AP////////8B+P///////w/g////////fwD/////////A/j///////8fwP////////8A/v///////wfw////////P4D/////////Afz///////8P4P///////38A/////////wP4////////P8D/////////AP7///////8H8P///////z+A/////////wEAAP7//x/gDwAA4P//fwAAAAAA////AwAAAAD4//8fAAAAAMD///8AAAAAAPz//wMAAAAAwP//DwAAAAAA/v9/AAAAAADw//8DAAAAAID//x8AAAAAAPz//wAAAAAA4P//BwAAAAAA//8/AAAAAAD4//8BAAAAAMD//w8AAAAAAP7/fwAAAAAA8P//AwAA',
  },
  camera: {
    x: -3.2,
    z: -6.4,
    w: 64,
    h: 71,
    walk: '/////////z//////////P/////////8//////////z//////////P/////////8///////8f/j///////x/+P///////H/4///////8f/j//////////P/////////8//////////z//////////P/////////8//////////z//////////P/////////8+/////////zz/////////PP////////84////////fyD8//////8/P/z///////8//P//P/z//z/8//8P8P//P/z//wfg//8//P//B+D//z/8//8H4P//P/z//wPA//8//P//A8D//z/8//8H4P//P/z//wfg//8//P//D/D//z/8//8f+P//H/z///////8//P///////z/8////////P/z///////8//P///////z/8////////P/z///////8//P///////z/8////////P/j///////8//P///////z/8////////P/z///////8/+P///////zn8//////8fOPz//////w8c/P//////Azj4//////8HOPj//////z84/P//////fzj8//////9/PPz///////88AAD+//////8AAP7//////wAA/v//fxCAAADw//8PAAAAAPD//w8AAAAA8P//DwAAAADw//8PAAAAAPD//w8AAAAA8P//DwAAAADw//8PAAAAAPD//w8AAAAA8P//DwAAAADw//8PAAAAAPD//w8AAA==',
    see: 'AAAAAAAAAAD+////////f/7///////9//v///////3/+////////f/7///////9//v///////3/+////////f/7///////9//v///////3/+////////f/7///////9//v///////3/+////////f/7///////9//v///////3/+////////eP7//////z8w/v//////HxD+//////8fEP7//////w8A/P//////HwD4//////8/EPj///////8Y+P///////x/4////////H/j///////8f+P///////x/4////////H/j///////8f+P///////x/4////////D/j///////8P+P///////x/4////////H/j///////8f+P///////x/4////////H/j///////8f+P///////x/4////////H/j///////8f+P///////x/4////////H/j///////8P+P///////w/4////////H/D///////8f8P//////3x/4//////8PH/j//////wcc+P//////Dxj4//////8PEPj//////x8Q+P//////Pxj4//////8/GAAA/v///38cAAD8/////z8AAPz//z8AYAAA8P//DwAAAADg//8HAAAAAOD//wcAAAAA4P//BwAAAADg//8HAAAAAOD//wcAAAAA4P//BwAAAADg//8HAAAAAOD//wcAAAAA4P//BwAAAADg//8HAAAAAOD//wcAAA==',
  },
  radio: {
    x: -2.1,
    z: -5.1,
    w: 42,
    h: 58,
    walk: 'QAAAgA+AHwAAHgB+AAD4APwBAOAD+QcAgD/8HwAAPnB+MGD5wDDw4f8DAQAD/R8E4AfgfzCAH4A/wBl/gP8A//8D/wP8/w/8H/D///9/wP////8B/////y/8//////D/////w/////8D/////w/8////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////P4D//38AAP7//wEA+P//BwDg//8fAID//38AAP7//wEA+P//BwDg//8fAID//38AAP7//wEA+P//BwA=',
    see: 'AAAAAAAA8///PwT+////EPj///9n8P/////5/////+f/////n/////9//v/////5/////+f/////n/////9//v/////5////f+T/////gP////8B/v///wP4////H+D/////gP////8H/v/////5/////+f/////n/////9//v/////5/////+f/////n/////9//v/////5/////+f/////n/////9//v/////5/////+f/////n/////9//v/////5/////+f/////n/////9//v/////5/////+f/////n/////9//v/////5/////wfg//8fAAD//z8AAPz//wAA8P//AwDA//8PAAD//z8AAPz//wAA8P//AwDA//8PAAD//z8AAPz//wAA8P//AwA=',
  },
  member: {
    x: -3.2,
    z: -7.5,
    w: 64,
    h: 82,
    walk: 'AAAA+P//AAAAAAD4//8AAAAAAPgHwAAAAAAA+AeAHwDA////AAAfAMD///cAAP7/wP//BwAA/v/g////IAD8//D///9/APz/8P////89///g/////8f//+D/////g///4P////8B/v/g/////wH8/+D///9/APj/4P///z8A8P/g////PwDg//////8/AOD//////38A8P8A/v///wDw/wD/////Afj/AP////8D/P8A/////wf+/wD/////H///AP////+f//8A/////////wD/////////AP////////8A/////////wD/fwDw////AP9/APD///8A/38A8P///wD/fwDw////AP9/APD///8A/38A8P///wD/fwDw////AP9/APD//38A/38A8P//fwD/////////AP////////8A////////DwD///////8PAP///////w8A////////BwD///////8HAP///////w8A/v//////D/////////8P/////////w//////////D/////////8P/////////wf/////////D/////////8P/////////w//////////D3/+////////Hvz//////38O/P3/////fx94/P//////Hxj4/////wc/CPD/////B38I8P////8H/wH4/////we/Af7/////Bw/g//////8HA8Dv/////wcDgP//////fwMA////////BwD///////8HAP7//////wAA8P//DwAAAADw//8PAAAAAPD//w8AAAAA8P//DwAAAADw//8PAAAAAPD//w8AAAAA8P//DwAAAADw//8PAAAAAPD//w8AAAAA8P//DwAAAADw//8PAAA=',
    see: 'AAAAAAAAAAA+AAAEAAAAAP7///8DAAAA/v///wMAAAD+//8HAAD+f/7//wMAAPx//v//BwAA/H/8//8PAAD4f/z///8wAPh//P///39A/H/8////////f/z///////9//P///////3/8////////f/z///////9//P///////3/8////////f/7///////9//v///////3/+////////f/7///////9//v///////3/+////////f/7///////9//v///////3/+////////f/7///////9//v///////3/+////////f/7///////9//v///////3/+////////f/7///////9//v///////3/+////////f/7///////9//v///////3/+////////f/7///////9//v///////w/+////////B/7///////8H/v///////wf+////////B/7///////8H/v///////wf+////////B/7///////8H/v///////wf+////////B/7///////8H/v///////wf+////////B/7///////8H/v///////wf+////////B/7///////8P/P///////z/8////////P/7///////9//v///////z/+////////P/7///////8//v///////z/+////////P/7///////8//v///////z/+////////P/7///////9//v///////38AAPD//w8AAAAA4P//BwAAAADg//8HAAAAAOD//wcAAAAA4P//BwAAAADg//8HAAAAAOD//wcAAAAA4P//BwAAAADg//8HAAAAAOD//wcAAAAA4P//BwAAAADg//8HAAA=',
  },
  telescope: {
    x: -5.8,
    z: -12.1,
    w: 116,
    h: 128,
    walk: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8PAAAAAAAAAAAAAAD///8PAAAAAAAAAAAAAP////8PAAAAAAAAAAAA/P////8DAAAAAAAAAADw//////8AAAAAAAAAAMD//////z8AAAAAAAAAAP///////w8AAAAAAAAA/P//A/z//wMAAAAAAADw//8AAPD//wAAAAAAAID//wD4AfD/HwAAAAAAAPz/Af//D/j/AwAAAAAA8P8H////D/7/AAAAAACA/x/8////g/8fAAAAAAD8f/AfAID/4P8DAAAAAOD/wz8AAMA//H8AAAAAAP8ff+D/f+CP/w8AAAAA+H/4wf//P/jh/wEAAADA/+OH////H378PwAAAAD8Dz/+////xw//AwAAAOB/+Pj/////8eF/AAAAAP/Dx/////8/PvwPAAAA+B8e//////+Ph/8BAACA//n4///////x+R8AAAD8z+f//wf+/38+/wMAAOB/PP//AwD8/8/jfwAAAP7j+f8H+AH+/3n8BwAA8D/P/x/8/4P/P8//AAAA//n8f/D//+D/8/kPAAD4j+f/w///P/x/Hv8BAID/PP8PfwDgD//P8x8AAPzH+X/8AQD44/85/gMAwH+e/+OH/x9+/J/nPwAA/PP8Hx/+/4eP//P8AwDgP8//+Pj///HxP89/AAD+ef7P5///fz7/5/kHAPCf538+////z+d/nv8AAP85/+P5////efzP+Q8A8M/zH8////8/j/88/wAA/5z/ef7////n+Z/zDwD4x/mP5////38e/zn+AYB/nv88/////8/zn+cfAPjn/M/5/////zn/c/4BgH/Of57/f+D/n+c/5x8A+Of85/n/Afj/ef5z/gHAP89/zv8PAP8/5z/PPwD8c/7j/H8A4P9z/Of8A8A/5z/P/wMA/D/Pf84/AP7/////HwCA//////8H/P//////AQD4///////D//////8fAID//////z/8//////8BAPj//////8P//////w8AgP//////P/z//////wEA+P//////w///////HwCA//////8//P//////AQD4//////8D/v////8fAID//////wfAP+c/z/8DAPw/z3/OPwD8c/7j/H8A4P9z/Of8A8A/z3/O/w8A/z/nP88/APjn/Of5/wH4/3n+c/4BgH/Of5z/f+D/n+M/5x8A+Of8z/n/////Of9z/gGAf57/PP/////P85/nHwD4x/mP5////38e/zn+AQD/nP95/v///+f5n/MPAPDP8x/P////P4//PP8AAP84/+P5////efzP8Q8A8J/nfz7////P53+e/wAA/nn+x+f//38+/uf5BwDgP8//+Pz///PxP89/AAD84/wfz///n4//c/wDAMB/nv/j/P//efyf5z8AAPzH+X/M//+f4f85/gMAgP88/w/8//8J/8/zHwAA+I/n/8P//x/8fx7/AQAA//n8f/z//+H/8/kPAADwH8//z///H/8/j/8AAAD+4/n//P//8f95/AcAAOB/PP/P//8f/8/jfwAAAPyP5//8///xfx7/AwAAgP/5+M///x//8fkfAAAA+B8f//z///GPj/8BAAAA/8PHz///Hz8+/A8AAADg//j4/P//8fHxfwAAAAD8Dz/O//8fxw//AwAAAAD444f8//8RfvwBAAAAAAB/+MH//x/44Q8AAAAAAOAPf/z//+EPfwAAAAAAAPzDz///nz/8AwAAAAAAgH/w/P//+eAfAAAAAAAA8B/M//+fg/8AAAAAAAAA/Af8//8B/gMAAAAAAACA/8H//x/4HwAAAAAAAADg//z///F/AAAAAAAAAAD4z///H/8BAAAAAAAAAAD//P//8Q8AAAAAAAAAAIDP//8fHwAAAAAAAAAAAOD8//9xAAAAAAAAAAAAAMD//x8AAAAAAAAAAAAAAPj//wEAAAAAAAAAAAAAgP//HwAAAAAAAAAAAAAA+P//AQAAAAAAAAAAAACA//8fAAAAAAAAAAAAAAD4//8BAAAAAAAAAAAAAID//x8AAAAAAAAAAAAAAPj//wEAAAAAAAAAAAAAgP//HwAAAAAAAAAAAAAA+P//AQAAAAAAAAAAAACA//8fAAAAAAAAAAAAAAD4//8BAAAAAAAAAAAAAAD4/wEAAAAAAAAAAAAAAP7//wMAAAAAAAAAAAAA4P//fwAAAAAAAAAAAAAA/v//BwAAAAAAAAAAAADg//9/AAAAAAAAAAAAAAD+//8HAAAAAAAAAAAAAOD//38AAAAAAAAAAAAAAP7//wcAAAAAAAAAAAAA4P//fwAAAAAAAAAAAAAA/v//BwAAAAAAAAAAAADg//9/AAAAAAAAAAAAAAD+//8HAAAAAAA=',
    see: 'AAAAAAAAAAYAAAAAAAAAAAAAAADw//8AAAAAAAAAAAAAAPj///8BAAAAAAAAAAAA8P////8AAAAAAAAAAADg/////38AAAAAAAAAAID//////x8AAAAAAAAAAP7//////wcAAAAAAAAA/P///////wMAAAAAAADg////////fwAAAAAAAID/////////HwAAAAAAAPz/////////AwAAAAAA8P//////////AAAAAACA//////////8fAAAAAAD+//////////8HAAAAAPD///////////8AAAAAgP///////////x8AAAAA/P///////////wMAAADg////////////fwAAAAD/////////////DwAAAPj/////////////AQAAgP////////////8fAAAA/P////////////8DAADg/////////////38AAAD//////////////w8AAPj//////////////wEAgP//////////////HwAA/P//////////////AwDA//////////////8/AAD+//////////////8HAPD///////////////8AAP///////////////w8A+P///////////////wGA////////////////HwD8////////////////A8D///////////////8/AP7///////////////8H4P///////////////38A/v///////////////wfw/////////////////wD/////////////////D/D/////////////////gP////////////////8f+P////////////////+B/////////////////x/4/////////////////8H/////////////////P/z/////////////////w/////////////////8//P/////////////////D/////////////////z/+/////////////////+f/////////////////f/7/////////////////9///////////////////////////////////////////////////////////////////+f////////////////8P/////////////////3/g/////////////////wP8////////////////H4D/////////////////A/j////////+//////8/gP///////+f///////8D/P//////f/7//////3/g////////x////////4////////8//P/////////////////D/////////////////z/8/////////////////8P/////////////////P/j/////////////////gf////////////////8f+P////////////////+B/////////////////x/w/////////////////wD/////////////////D/D/////////////////AP7///////////////8H4P///////////////38A/v///////////////wfA////////////////PwD8////////////////A4D///////////////8fAPj///////////////8BAP///////////////w8A8P///////////////wAA/v//////////////BwDA//////////////8/AAD8//////////////8DAID//////////////x8AAPj//////////////wEAAP//////////////DwAA4P////////////9/AAAA/P////////////8DAACA/////////////x8AAAD4/////////////wEAAAD////f////////DwAAAOD////4//////9/AAAAAPz//4////////8DAAAAgP////j//////x8AAAAA8P//j////////wAAAAAA/v//+P//////BwAAAACA//+P//////8fAAAAAADw///4//////8AAAAAAAD8/4///////wMAAAAAAID///j/////HwAAAAAAAOD/j/////9/AAAAAAAAAPz/+P////8DAAAAAAAAAP6P/////wcAAAAAAAAAgP/4////HwAAAAAAAAAA4I////9/AAAAAAAAAAAA8Pj///8AAAAAAAAAAAAAiP///wEAAAAAAAAAAAAA+P//AwAAAAAAAAAAAACA//8fAAAAAAAAAAAAAACA/x8AAAAAAAAAAAAAAADw/wAAAAAAAAAAAAAAAID/HwAAAAAAAAAAAAAAwP//PwAAAAAAAAAAAAAA/P//AwAAAAAAAAAAAADA//8/AAAAAAAAAAAAAAD8//8DAAAAAAAAAAAAAMD//z8AAAAAAAAAAAAAAPz//wMAAAAAAAAAAAAAwP//PwAAAAAAAAAAAAAA/P//AwAAAAAAAAAAAADA//8/AAAAAAAAAAAAAAD8//8DAAAAAAA=',
  },
};

const RAD = Math.PI / 180;
/** The library: the steps climb along the wall of the tower to a gallery (library.ts). */
const tower = (x: number, z: number, y = 0) => {
  const r = Math.hypot(x, z + 3.6);
  let a = Math.atan2(-(z + 3.6), x);
  if (a < -0.8) a += Math.PI * 2;
  const first = 8 * RAD,
    turn = (120 * RAD) / 18;
  if (r < 3.2 || a <= first || a > 218 * RAD) return 0.02;
  // Under the gallery stands the long bench.
  if (a > 128 * RAD && y < 1.5) return 0.02;
  return Math.min(18, Math.ceil((a - first) / turn - 1e-6)) * 0.17;
};
/** The planetarium: nine steps up, three levels of carpet, and steps between the rows (planetarium.ts). */
const dome = (x: number, z: number) => {
  const d = z + 6.35,
    r = Math.hypot(x, d),
    side = Math.abs(x),
    level = 1.37;
  if (z > -0.42) return 0;
  if (d > 0 && side < 1.25)
    return d > 3.32 ? Math.min(9, Math.floor((-0.42 - z) / 0.29) + 1) * 0.15 + 0.02 : level;
  if (Math.abs(d) < 0.45 && side > 1.9)
    return level + 0.12 * [1.95, 2.27, 2.62, 3.5, 3.92, 4.18].filter((from) => side > from).length;
  return level + (r < 2.2 ? 0 : r < 3.8 ? 0.36 : 0.72);
};
/** How high the floor of a room is at a place in it. */
export const FLOORS: Record<string, (x: number, z: number, y?: number) => number> = {
  library: tower,
  telescope: dome,
  radio: (_, z) => (z < -3.218 ? 0.26 : 0),
  camera: (_, z) => (z < -0.5 ? 0.026 : 0),
};

const bits = (text: string, n: number) => {
  const raw = atob(text);
  return Uint8Array.from({ length: n }, (_, i) => (raw.charCodeAt(i >> 3) >> (i & 7)) & 1);
};
/** People who sit there since the plans were measured: where, and how much room they take. */
const SEATED: Record<string, [number, number, number][]> = {
  radio: [
    [-0.68, -4.78, 0.42],
    [0.22, -4.78, 0.42],
    [1.26, -3.75, 0.46],
    [0.47, -4.36, 0.2],
  ],
};
/** How far it is from any place in a room to what stands in the way; less than 0 inside of that. */
export function footing(plan: Plan, room = '') {
  const { w, h, x: x0, z: z0 } = plan,
    walk = bits(plan.walk, w * h),
    see = bits(plan.see, w * h),
    far = new Float32Array(w * h),
    REACH = 7;
  for (const [x, z, r] of SEATED[room] ?? [])
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++)
        if (Math.hypot(x0 + (i + 0.5) * CELL - x, z0 + (j + 0.5) * CELL - z) < r)
          walk[j * w + i] = 0;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const own = walk[j * w + i];
      let best = (REACH + 1) ** 2;
      for (let b = -REACH; b <= REACH; b++)
        for (let a = -REACH; a <= REACH; a++) {
          const d = a * a + b * b;
          if (d >= best) continue;
          const [k, l] = [i + a, j + b];
          if ((k < 0 || l < 0 || k >= w || l >= h ? 0 : walk[l * w + k]) !== own) best = d;
        }
      far[j * w + i] = (Math.sqrt(best) - 0.5) * CELL * (own ? 1 : -1);
    }
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= w || j >= h ? -0.8 : far[j * w + i]);
  return {
    clear(x: number, z: number) {
      const u = (x - x0) / CELL - 0.5,
        v = (z - z0) / CELL - 0.5,
        i = Math.floor(u),
        j = Math.floor(v);
      return THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(at(i, j), at(i + 1, j), u - i),
        THREE.MathUtils.lerp(at(i, j + 1), at(i + 1, j + 1), u - i),
        v - j,
      );
    },
    open(x: number, z: number) {
      const i = Math.floor((x - x0) / CELL),
        j = Math.floor((z - z0) / CELL);
      return i >= 0 && j >= 0 && i < w && j < h && !!see[j * w + i];
    },
  };
}
