import {
  Box3, BufferGeometry, CanvasTexture, CatmullRomCurve3, CircleGeometry, DoubleSide,
  CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial,
  SphereGeometry, SRGBColorSpace, TubeGeometry, Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

function finish(color: string, metalness = 0.15, roughness = 0.34) {
  return new MeshStandardMaterial({ color, roughness, metalness });
}

function part(parent: Group, shape: BufferGeometry, material: MeshStandardMaterial, x = 0, y = 0, z = 0) {
  const mesh = new Mesh(shape, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function box(group: Group, mat: MeshStandardMaterial, x: number, y: number, z: number,
  width: number, height: number, depth: number, radius: number) {
  return part(group, new RoundedBoxGeometry(width, height, depth, 4, radius), mat, x, y, z);
}

function disc(group: Group, mat: MeshStandardMaterial, x: number, y: number, z: number, radius: number, depth: number) {
  const mesh = part(group, new CylinderGeometry(radius, radius, depth, 48), mat, x, y, z);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

function surface(paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  paint(canvas.getContext("2d")!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

// Sweep a rounded cross section over a curved band or ear pad.
function sweep(steps: number, sides: number, point: (t: number, angle: number) => Vector3) {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j < sides; j++) {
      positions.push(...point(i / steps, j / sides * 2 * Math.PI).toArray());
      if (i === steps) continue;
      const a = i * sides + j;
      const b = i * sides + (j + 1) % sides;
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function rounded(n: number, power = 0.6) {
  return Math.sign(n) * Math.abs(n) ** power;
}

function headphones() {
  const model = new Group();
  const aluminium = finish("#c3d4f2", .74, .29);
  const chrome = finish("#f3f9ff", .92, .16);
  const slate = finish("#24324e", .58, .3);
  const rubber = finish("#121a2b", .06, .61);
  const textile = finish("#36415d", .04, .8);
  const band = (arc: number, radius: number, thin: number, width: number) =>
    sweep(84, 24, (t, a) => {
      const phi = (t - .5) * arc;
      const r = radius + thin * rounded(Math.cos(a));
      return new Vector3(Math.sin(phi) * r, .16 + Math.cos(phi) * r * 1.17, width * rounded(Math.sin(a)));
    });
  part(model, band(3.18, 1.06, .055, .217), aluminium);
  part(model, band(2.55, 1.07, .072, .238), slate);
  part(model, band(2.35, .978, .076, .227), textile);

  for (const side of [-1, 1]) {
    const cup = new Group();
    model.add(cup);
    cup.position.set(side * .906, -.61, 0);
    cup.rotation.z = side * .17;
    cup.rotation.y = -side * .11;
    const ring = (x: number, height: number, width: number, depth: number, thickness: number, wrinkles = 0) =>
      sweep(112, 26, (t, a) => {
        const theta = t * Math.PI * 2;
        const seam = wrinkles * (.6 * Math.sin(53 * theta) + .4 * Math.sin(79 * theta)) * Math.sin(a) ** 2;
        const inset = (thickness + seam) * Math.cos(a);
        return new Vector3(x + depth * Math.sin(a), rounded(Math.cos(theta), .79) * (height + inset),
          rounded(Math.sin(theta), .79) * (width + inset));
      });
    const center = part(cup, new SphereGeometry(1, 32, 24), rubber, -side * .14);
    center.scale.set(.06, .54, .43);
    const pad = part(cup, ring(-side * .212, .552, .408, .18, .145, .009), textile);
    pad.material.side = DoubleSide;
    part(cup, ring(-side * .089, .538, .399, .12, .156), rubber).material.side = DoubleSide;
    part(cup, ring(side * .045, .64, .504, .056, .051), slate).material.side = DoubleSide;
    const shell = part(cup, new SphereGeometry(1, 72, 52), aluminium, side * .097);
    const pos = shell.geometry.getAttribute("position");
    for (let k = 0; k < pos.count; k++) {
      pos.setXYZ(k, rounded(pos.getX(k), .78) * .242,
        rounded(pos.getY(k), .77) * .696, rounded(pos.getZ(k), .77) * .554);
    }
    shell.geometry.computeVertexNormals();
    const hinge = new CatmullRomCurve3([
      new Vector3(side * 1.06, .26, 0),
      new Vector3(side * 1.055, .083, 0),
      new Vector3(side * .95, -.04, 0),
    ]);
    part(model, new TubeGeometry(hinge, 20, .048, 18), chrome);
    const face = part(cup, new CircleGeometry(.246, 64), finish("#eff6ff", .48), side * .344);
    face.rotation.y = side * Math.PI / 2;
    face.material.transparent = true;
    face.material.map = surface(ctx => {
      ctx.fillStyle = "#35405c";
      ctx.fill(new Path2D("M 440 84 L 184 84 L 55 213 L 204 362 L 269 297 L 183 211 L 224 170 L 354 170 Z M 72 428 L 328 428 L 457 299 L 308 150 L 243 215 L 329 301 L 288 342 L 158 342 Z"));
    });
    if (side > 0) {
      part(cup, new CylinderGeometry(.075, .075, .083, 40), chrome, .16, .652, .139);
      for (let i = -2; i <= 2; i++) {
        part(cup, new SphereGeometry(.014, 10, 8), rubber, .135, -.23 + i * .045, .54);
      }
    }
  }
  return model;
}

function phone() {
  const group = new Group();
  const metal = finish("#779fea", .8, .25);
  const glass = finish("#101727", .65, .12);
  box(group, metal, 0, 0, 0, 1.48, 2.94, .17, .084);
  box(group, finish("#7495d5", .32), 0, 0, .068, 1.448, 2.904, .056, .028);
  box(group, metal, -.308, .994, .13, .737, .78, .12, .06);
  for (const [x,y] of [[-.47,1.17],[-.47,.823],[-.15,.996]]) {
    disc(group, metal, x,y,.21,.17,.094);
    disc(group, glass,x,y,.26,.15,.023);
    disc(group, finish("#062054", .72, .08), x,y,.278,.092,.01);
    disc(group, finish("#6fa5ff"),x-.035,y+.04,.285,.021,.003);
  }
  disc(group, finish("#fff9da"), -.146, 1.249, .2, .055, .03);
  box(group, metal, .737,.3,0,.04,.45,.074,.02);
  box(group, glass, 0,0,-.09,1.454,2.92,.033,.016);
  const wallpaper = finish("#ffffff", .05);
  wallpaper.map = surface(ctx => {
    const gradient = ctx.createLinearGradient(0,0,512,512);
    ["#87e6ff", "#2456ff", "#070f48", "#7453ff", "#070f48"].forEach((v,i) => gradient.addColorStop(i/4,v));
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,512,512);
  });
  box(group, wallpaper, 0,0,-.11,1.37,2.84,.015,.007);
  box(group, glass, 0,1.317,-.124,.4,.078,.02,.01);
  return group;
}

function laptop() {
  const group = new Group();
  const alloy = finish("#aaaec8", .68);
  const keys = finish("#121828");
  box(group, alloy, 0,0,0,3,.109,2,.05);
  box(group, finish("#8897b1", .54), 0,.056,.596,1.03,.008,.62,.004);
  const key = new RoundedBoxGeometry(.177,.025,.144,1,.009);
  for (let row=0;row<5;row++) {
    for (let col=0;col<13;col++) part(group,key,keys,(col-6)*.2,.066,-.81+row*.183);
  }
  box(group, keys,0,.07,.105,1.19,.021,.135,.01);
  const lid = new Group();
  group.add(lid);
  lid.position.z = -.94;
  lid.rotation.x = -.27;
  box(lid,alloy,0,1,0,3,1.96,.088,.04);
  box(lid,keys,0,1,.045,2.984,1.947,.015,.007);
  const screen = finish("#ffffff",0,.44);
  screen.map = surface(ctx => {
    ctx.fillStyle = "#101c58";
    ctx.fillRect(0,0,512,512);
    for (let i=0;i<7;i++) {
      const gradient = ctx.createLinearGradient(0,0,420,420);
      gradient.addColorStop(0, i%2 ? "#8a84ff" : "#44ddff");
      gradient.addColorStop(.67, "#344aff");
      gradient.addColorStop(1,"#070e47");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.ellipse(76+i*55,520-i*31,170,378,-.7+i*.23,0,Math.PI*2);
      ctx.fill();
    }
  });
  box(lid,screen,0,1.015,.057,2.89,1.815,.01,.005);
  return group;
}

function controller() {
  const group = new Group();
  const polymer = finish("#e3ebff");
  const dark = finish("#12182b");
  box(group,dark,0,.14,0,2.82,1.15,.52,.25);
  box(group,polymer,0,.34,0,2.96,1.02,.547,.27);
  box(group, dark,0,.535,.245,1.21,.608,.11,.05);
  box(group,finish("#4b5771"),0,.56,.304,1.1,.51,.014,.007);
  for (const side of [-1,1]) {
    const grip = part(group,new SphereGeometry(1,48,40),polymer,side*1.22,-.095,0);
    grip.scale.set(.456,1.11,.371);
    grip.rotation.z = side*.33;
    box(group,dark,side*1.056,.823,-.105,.66,.225,.39,.099);
    disc(group,dark,side*.527,-.232,.27,.266,.12);
    disc(group,finish("#465269"),side*.527,-.232,.368,.192,.13);
    disc(group,dark,side*.527,-.232,.443,.18,.05);
    disc(group,polymer,side*1.14,.325,.225,.469,.22);
  }
  box(group,dark,-1.138,.32,.389,.637,.21,.11,.05);
  box(group,dark,-1.138,.32,.39,.21,.637,.11,.05);
  ["#4284ff","#ff7376","#5fe8ca","#db99ff"].forEach((color,i)=>{
    const x=1.147+.249*Math.cos(i*Math.PI/2);
    const y=.324+.249*Math.sin(i*Math.PI/2);
    disc(group,dark,x,y,.366,.113,.11);
    disc(group,finish(color),x,y,.422,.058,.01);
  });
  disc(group,dark,0,.039,.312,.105,.066);
  return group;
}

export const builders = { headphones, phone, laptop, controller };
export type Product = keyof typeof builders;

export function createProduct(kind: Product) {
  const model = builders[kind]();
  const bounds = new Box3().setFromObject(model);
  const center = bounds.getCenter(new Vector3());
  model.position.sub(center);
  const pivot = new Group();
  pivot.add(model);
  const size = bounds.getSize(new Vector3());
  pivot.scale.setScalar(3.12 / Math.max(size.x, size.y));
  const angles = {
    headphones: [.13, -.77, -.32],
    phone: [.18, -.52, -.27],
    laptop: [.324, -.57, -.12],
    controller: [.32, -.35, .27],
  };
  const [pitch, yaw, roll] = angles[kind];
  pivot.rotation.set(pitch, yaw, roll, "ZXY");
  return pivot;
}
