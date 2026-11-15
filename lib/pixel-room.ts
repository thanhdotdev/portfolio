import { activityAt, roomPeriod, type Activity } from "./room-schedule";

export const ROOM_WIDTH = 320;
export const ROOM_HEIGHT = 288;
export const ROOM_RENDER_SCALE = 2;
const color = {
  ink: "#3c3438", wall: "#ead6b2", wallShade: "#d5ba91", trim: "#795c47",
  wood: "#aa7951", woodLight: "#d4a875", woodDark: "#7b573e", cream: "#f9e6bc",
  blue: "#426b7f", blueLight: "#6f98a3", blueDark: "#294554",
  leaf: "#55704b", leafLight: "#8ca363", pot: "#b87559", hair: "#292932", skin: "#e5ae79",
};

// All artwork is snapped to a logical pixel grid, then rendered at an integer 2x.
// Avoid fractional plant sizes, vector strokes, font glyphs and blurred light gradients.
export function drawPixelRoom(ctx: CanvasRenderingContext2D, minute: number, seconds: number) {
  const c = color;
  ctx.setTransform(ROOM_RENDER_SCALE, 0, 0, ROOM_RENDER_SCALE, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
  const rect = (x: number, y: number, w: number, h: number, fill: string) => {
    const left = Math.round(x), top = Math.round(y);
    ctx.fillStyle = fill;
    ctx.fillRect(left, top, Math.max(1, Math.round(x + w) - left), Math.max(1, Math.round(y + h) - top));
  };
  const pixelLine = (x: number, y: number, x2: number, y2: number, fill: string) => {
    const steps = Math.max(Math.abs(x2 - x), Math.abs(y2 - y));
    for (let i = 0; i <= steps; i++) rect(x + (x2-x)*i/Math.max(steps,1), y + (y2-y)*i/Math.max(steps,1), 1, 1, fill);
  };
  const plant = (x: number, y: number, flowers = false) => {
    rect(x-6,y,12,9,c.pot); rect(x-7,y,14,3,"#d59a73"); rect(x-4,y+8,8,2,"#8c5d49");
    rect(x-1,y-18,2,18,c.leaf);
    for (const [dx,dy] of [[-8,-9],[2,-13],[-6,-18],[1,-23]]) {
      rect(x+dx,y+dy,6,4,c.leaf); rect(x+dx+1,y+dy,3,2,c.leafLight);
      if (flowers) {
        rect(x+dx+1,y+dy-5,5,5,"#d58999"); rect(x+dx,y+dy-4,7,3,"#efb2b5");
        rect(x+dx+3,y+dy-3,1,1,"#ffe4a0");
      }
    }
  };
  const period = roomPeriod(minute), night = period === "night";
  const activity = activityAt(minute).activity, sleep = activity === "sleep";

  // Narrow Japanese room: plaster, exposed timber, and a wooden entrance strip.
  rect(0,0,320,288,night ? "#252735" : "#ece4d8");
  rect(10,14,302,263,"#3b3235"); rect(12,12,296,260,c.wall);
  rect(18,116,284,152,"#b1865c");
  for (let y=121;y<268;y+=15) {
    rect(18,y,284,1,"#8f6b4d");
    for (let x=24+(y%2)*23;x<285;x+=54) {
      rect(x,y-13,1,13,"#9a7450"); rect(x+5,y-8,14,1,"#c19669");
    }
  }
  rect(12,12,296,5,c.trim); rect(12,17,6,255,c.trim); rect(302,17,6,255,c.trim);
  rect(18,110,284,7,c.woodDark); rect(18,110,284,2,c.woodLight);
  rect(18,267,284,5,c.trim); rect(18,17,3,93,c.wallShade);
  for (let i=0;i<28;i++) rect(26+(i*47)%267,25+(i*29)%75,1,1,"#d2b993");
  // Shoji-style balcony doors, garden planters and distant rooftops.
  const sky = night ? "#202d49" : period === "sunset" ? "#d29491" : period === "dawn" ? "#dbb0a0" : "#a4cdd0";
  rect(103,20,110,98,c.woodDark); rect(107,24,102,89,c.cream); rect(111,28,94,80,sky);
  if (night) {
    rect(183,36,9,9,"#f6e8b9"); rect(186,34,7,9,sky);
    for (const [x,y] of [[120,37],[142,48],[163,32],[195,57]]) rect(x,y,1,1,"#fae5c0");
  } else {
    rect(180,38,12,12,"#ffe9ac"); rect(115,44,19,2,"#f0e6cb"); rect(124,41,15,3,"#f0e6cb");
  }
  for (let i=0;i<6;i++) {
    const height=14+(i*7)%19;
    rect(111+i*16,91-height,14,height,night ? "#1b2639" : "#8ca7a4");
    rect(109+i*16,90-height,18,2,night ? "#33384b" : "#6f8d8c");
    for (let j=0;j<2;j++) rect(115+i*16,85-j*7,2,3,night ? "#d2af71" : "#b7c5b5");
  }
  rect(111,95,94,13,"#9d8b78");
  for (let x=112;x<205;x+=10) rect(x,83,2,24,"#58605d");
  rect(111,82,94,3,"#52564f");
  // Flower boxes sit in front of the railing, with leaves and warm pink blooms.
  rect(126,98,58,9,c.woodDark); rect(125,97,60,3,c.woodLight);
  for (let i=0;i<8;i++) {
    const x=128+i*7, y=91-(i%3)*3;
    rect(x,y,2,8,c.leaf); rect(x-2,y-1,6,3,c.leafLight);
    rect(x-1,y-5,4,5,i%2 ? "#d78b9d" : "#edbaad");
    rect(x-2,y-4,6,2,i%2 ? "#f1bdc8" : "#f9d39f"); rect(x+1,y-3,1,1,"#fff1c4");
  }
  plant(198,103,true);
  // The sliding door's wooden lattice gives the room a Japanese silhouette.
  rect(154,27,3,81,c.cream); rect(111,64,94,2,"#dcc69f");
  rect(110,27,2,82,c.woodLight); rect(204,27,2,82,c.woodLight);
  rect(108,109,100,5,c.cream); rect(102,116,112,4,c.woodDark);
  rect(101,18,114,3,c.trim);
  // Partially folded paper panels at either edge of the open balcony.
  for (const x of [97,211]) {
    rect(x,24,7,88,"#ecd9b6"); rect(x,24,1,88,c.wood);
    for (let y=29;y<110;y+=12) rect(x,y,7,1,"#b79570");
  }

  // A small shelf, bonsai, clock and a framed mountain print.
  rect(28,44,52,4,c.trim); rect(32,48,3,5,c.wood); rect(73,48,3,5,c.wood);
  for (const [x,h,fill] of [[32,16,c.blue],[39,20,"#ad785f"],[46,18,"#839173"],[53,17,c.cream]] as const) {
    rect(x,44-h,5,h,fill); rect(x+1,46-h,1,h-4,"#ffffff35");
  }
  rect(65,36,10,7,c.pot); rect(69,25,2,12,c.woodDark); rect(63,25,15,4,c.leaf); rect(66,21,9,4,c.leafLight);
  rect(77,66,18,21,c.trim); rect(79,68,14,17,c.cream);
  const angle=(minute%60)/60*Math.PI*2-Math.PI/2;
  const hourAngle=minute/60/12*Math.PI*2-Math.PI/2;
  pixelLine(86,76,86+Math.round(Math.cos(angle)*5),76+Math.round(Math.sin(angle)*5),c.ink);
  pixelLine(86,76,86+Math.round(Math.cos(hourAngle)*3),76+Math.round(Math.sin(hourAngle)*3),c.ink);
  rect(251,42,36,39,c.trim); rect(254,45,30,33,c.cream);
  for (let i=0;i<13;i++) rect(256+i,70-i,27-i*2,1,i<8 ? "#8b9c8b" : "#d3c9b1");
  rect(276,51,4,4,"#c68e75");

  // A pinboard and a few everyday details make the upper work corner personal.
  rect(27,67,43,28,c.woodDark); rect(29,69,39,24,"#b89a6a");
  rect(32,72,12,15,"#efe1b7"); rect(48,73,15,10,"#9bb7ac");
  rect(35,71,2,2,"#b26758"); rect(53,72,2,2,"#6e8060");
  for(let i=0;i<3;i++) rect(34,77+i*3,7,1,"#b4a181");
  rect(51,84,11,6,"#f1d995"); rect(55,84,2,1,"#ab7b55");

  // Desk is tucked into the upper-left corner, facing the left wall.
  ctx.save(); ctx.translate(0,-26);
  rect(20,131,40,91,"#71523f"); rect(20,127,40,89,c.woodLight);
  rect(20,127,3,89,c.wood); rect(23,129,34,1,"#e3bd8b");
  rect(24,217,5,13,c.trim); rect(51,217,5,13,c.trim);
  rect(26,145,9,42,c.ink); rect(34,147,3,38,"#376072");
  rect(36,150,2,32,"#74b1bd"); rect(37,157,3,18,c.trim);
  rect(39,164,6,3,c.woodDark); rect(43,150,8,29,"#ead8b4");
  for (let y=153;y<178;y+=4) rect(44,y,5,1,"#ac997d");
  rect(34,194,18,10,"#f0dfbc"); rect(42,194,1,10,"#a48663");
  rect(27,133,7,8,c.cream); rect(28,133,5,2,"#705141"); rect(34,135,2,4,c.cream);
  rect(50,186,5,7,"#384c5b");
  // Desk chair is on the room-facing edge, aligned with the keyboard.
  rect(65,162,19,21,c.blueDark); rect(68,162,16,16,c.blue);
  rect(82,156,5,27,c.blueDark); rect(83,158,3,20,c.blueLight);
  rect(71,183,3,9,c.trim); rect(65,191,18,2,c.ink);

  ctx.restore();

  // Tatami mats with stitched borders, rather than a decorative western rug.
  rect(91,147,91,112,"#72745d"); rect(94,150,85,106,"#c5bc87");
  for (let y=152;y<256;y+=3) rect(96,y,81,1,"#b8b27d");
  rect(136,150,3,106,"#85896b"); rect(94,202,85,3,"#85896b");
  rect(95,151,1,104,"#e0ce9f"); rect(177,151,1,104,"#9a9c72");
  // Low chabudai table and a zabuton cushion for reading.
  rect(126,211,47,6,c.woodDark); rect(122,205,55,8,c.wood); rect(126,201,47,5,c.woodLight);
  rect(127,216,4,9,c.trim); rect(168,216,4,9,c.trim);
  rect(135,202,9,7,c.cream); rect(137,202,5,1,"#70865c");
  rect(151,202,16,3,"#d9c398"); rect(151,205,16,1,"#a37854");
  rect(137,239,28,15,c.blueDark); rect(138,237,27,13,c.blueLight); rect(141,239,20,1,"#95b5b8");

  // Cabinet sits below the bed, flush against the lower-right wall.
  ctx.save(); ctx.translate(5,121);
  rect(245,104,52,41,c.woodDark); rect(248,107,46,35,c.wood);
  rect(249,109,44,25,"#705741"); rect(248,134,46,3,c.woodLight);
  for(let i=0;i<6;i++) { const x=252+i*6; rect(x,112+(i%2)*3,4,19-(i%2)*3,[c.blue,"#b57560","#9a9e72",c.cream][i%4]); rect(x+1,115+(i%2)*3,2,1,"#e8d1a8"); }
  rect(250,138,20,8,"#b98d62"); rect(273,138,19,8,"#b98d62");
  for(let x=253;x<292;x+=5) rect(x,140,1,5,"#9c714f");
  rect(266,140,2,3,c.woodDark); rect(275,140,2,3,c.woodDark);
  rect(246,99,50,6,c.woodLight); rect(251,91,26,8,"#5a514c");
  rect(254,93,14,4,"#292e36"); rect(258,92,7,6,"#292e36"); rect(260,94,2,2,"#d8be8e");
  rect(272,91,1,6,"#d4c3a2");
  rect(283,96,10,4,c.pot); rect(286,92,2,4,c.woodDark); rect(281,91,13,3,c.leaf);
  ctx.restore();
  // Wall hook stays above the sleeping area.
  rect(229,68,3,20,c.woodDark); rect(224,72,13,2,c.woodDark);
  rect(224,76,7,22,"#7d8e86"); rect(230,79,7,18,"#7d8e86"); rect(225,77,1,17,"#a8b4a1");
  // Basket beside the cabinet, clear of the vertical bed.
  ctx.save(); ctx.translate(-61,52);
  rect(272,185,23,14,"#a78056"); rect(270,183,27,3,"#d2ad77");
  for(let x=274;x<294;x+=4) rect(x,187,1,10,"#ceaa76");
  rect(276,178,17,5,"#dfd6b4"); rect(278,174,13,4,"#aab4aa");

  ctx.restore();

  // Vertical bed in the upper-right corner: head at the top, feet pointing down.
  ctx.save(); ctx.translate(2,-20);
  rect(238,137,59,92,c.woodDark); rect(235,131,65,9,c.wood); rect(239,133,57,2,c.woodLight);
  rect(241,141,53,80,"#efe0bd"); rect(245,145,45,18,"#fff0ce"); rect(248,146,39,1,"#e2cea8");
  if (sleep) {
    rect(260,145,16,12,c.hair); rect(262,153,13,10,c.skin); rect(264,158,4,1,"#8a6052");
    rect(259,147,3,10,c.hair); rect(264,144,6,3,c.hair);
  }
  rect(241,166,53,55,c.blue); rect(241,166,53,5,c.blueLight);
  for (let y=177;y<220;y+=11) for (let x=246;x<293;x+=10) {
    rect(x,y,3,1,"#86a8b0"); rect(x+1,y-1,1,3,"#86a8b0");
  }
  rect(240,222,55,4,c.woodLight); rect(239,228,5,3,c.trim); rect(291,228,5,3,c.trim);
  ctx.restore();
  ctx.save(); ctx.translate(0,-14);
  rect(215,151,20,20,c.wood); rect(214,148,22,4,c.woodLight); rect(217,156,16,10,c.woodDark); rect(223,159,3,1,c.cream);
  rect(223,132,2,15,c.trim); rect(218,146,12,2,c.trim);
  rect(217,126,14,12,"#ffe6a9"); rect(220,123,8,3,"#ffe6a9"); rect(220,138,8,2,"#edc78e");
  for (let y=129;y<137;y+=3) rect(217,y,14,1,"#d7b583");
  ctx.restore();

  // Hanging washi paper lamp and a tiny vase by the room entrance.
  rect(276,17,1,10,c.trim); rect(269,27,15,15,"#f3dbac"); rect(272,24,9,3,"#f3dbac");
  rect(272,42,9,2,"#d1ae7e"); for (let y=30;y<42;y+=3) rect(269,y,15,1,"#d6bd93");
  // Low bookcase, basket, slippers and a backpack near the entrance.
  rect(22,213,45,48,c.woodDark); rect(24,215,41,44,c.wood);
  rect(26,218,37,17,"#765c46"); rect(25,235,39,3,c.woodLight);
  for(let i=0;i<6;i++) { rect(28+i*5,220+(i%2)*2,4,14-(i%2)*2,["#ad7561",c.blueLight,c.cream,"#9d9c73"][i%4]); }
  rect(28,242,31,13,"#b28d61"); rect(27,240,33,3,"#d1ae77");
  for(let x=31;x<58;x+=5) rect(x,244,1,8,"#d2b582");
  rect(31,207,25,6,"#c6b594"); rect(34,203,19,4,"#acb4a1"); plant(36,201);
  rect(75,249,5,11,"#647583"); rect(83,249,5,11,"#647583");
  rect(75,249,5,3,"#aab8b6"); rect(83,249,5,3,"#aab8b6");
  rect(73,211,12,18,"#4d5967"); rect(75,208,8,4,"#4d5967");
  rect(76,207,6,1,"#2c3948"); rect(75,221,8,6,"#667782");
  rect(69,186,10,14,"#8d8a7d"); rect(68,184,12,3,"#b6b19d");
  for(let y=188;y<199;y+=3) rect(71,y,6,1,"#b6b19d");

  if (!sleep) {
    const p=characterPosition(activity,seconds);
    drawCharacter(ctx,p.x,p.y,activity,seconds,p.walking);
  }
  // Small stepped light pools preserve crisp edges even at night.
  const tint=night ? "#23233e25" : period === "sunset" ? "#bb765410" : period === "dawn" ? "#efba8c0c" : "#ffffff00";
  rect(18,17,284,250,tint);
  if (night || period === "sunset") {
    rect(205,105,38,39,"#ffd48610"); rect(212,109,26,27,"#ffd48616");
    rect(217,112,14,12,"#ffe0a0");
    for (let y=115;y<123;y+=3) rect(217,y,14,1,"#d7b583");
  }
  if (sleep) {
    const dy=Math.floor(seconds%3);
    // Pixel Zs: no browser-font anti-aliasing.
    for (const [x,y] of [[282,124-dy],[289,116-dy]]) {
      rect(x,y,5,1,"#e8dcc1"); rect(x+3,y+1,1,1,"#e8dcc1"); rect(x+2,y+2,1,1,"#e8dcc1"); rect(x+1,y+3,1,1,"#e8dcc1"); rect(x,y+4,5,1,"#e8dcc1");
    }
  }
}

function characterPosition(activity: Activity, seconds: number) {
  const target={work:[77,151],balcony:[160,130],coffee:[151,195],read:[152,250],sleep:[270,136]}[activity];
  const phase=seconds%60;
  if (phase<44) return {x:target[0],y:target[1],walking:false};
  const progress=phase<52 ? (phase-44)/8 : (60-phase)/8;
  const aisle=activity === "work" ? [103,154] : activity === "balcony" ? [160,166] : activity === "coffee" ? [184,191] : [174,238];
  return {x:target[0]+(aisle[0]-target[0])*progress,y:target[1]+(aisle[1]-target[1])*progress,walking:true};
}

function drawCharacter(ctx: CanvasRenderingContext2D,x: number,y: number,activity: Activity,seconds: number,walking: boolean) {
  x=Math.round(x); y=Math.round(y);
  const r=(dx:number,dy:number,w:number,h:number,fill:string)=>{ctx.fillStyle=fill;ctx.fillRect(x+dx,y+dy,w,h);};
  const bob=walking ? Math.floor(seconds*5)%2 : 0;
  r(-9,0,20,3,"#43383d30");
  // Tousled black hair, glasses and a navy hoodie inspired by the supplied portrait.
  r(-7,-30-bob,13,5,color.hair); r(-9,-26-bob,18,12,color.hair);
  r(-5,-33-bob,7,4,color.hair); r(3,-29-bob,5,3,color.hair); r(-10,-26-bob,3,4,color.hair);
  r(-6,-24-bob,13,12,color.skin); r(-8,-21-bob,2,5,color.skin); r(7,-21-bob,2,5,color.skin);
  const back=!walking && activity === "balcony";
  const side=!walking && activity === "work";
  if (back) r(-8,-28-bob,16,14,color.hair);
  else if (side) {
    r(0,-27-bob,8,14,color.hair); r(-9,-21-bob,3,4,color.skin);
    r(-8,-22-bob,6,5,"#282c36"); r(-7,-21-bob,3,3,"#d3c6a1"); r(-2,-21-bob,3,1,"#282c36");
  } else {
    r(-7,-22-bob,6,5,"#282c36"); r(1,-22-bob,6,5,"#282c36"); r(-1,-21-bob,2,1,"#282c36");
    r(-6,-21-bob,4,3,"#e8d0a0"); r(2,-21-bob,4,3,"#e8d0a0");
    r(-4,-21-bob,2,3,"#282c36"); r(3,-21-bob,2,3,"#282c36"); r(-1,-14-bob,4,1,"#99654c");
  }
  r(-7,-12-bob,15,13,"#30485e"); r(-5,-12-bob,11,3,"#52627a"); r(-6,-7-bob,13,1,"#52627a");
  r(-1,-9-bob,1,10,"#202f43"); r(-9,-10-bob,3,11,"#30485e"); r(8,-10-bob,3,11,"#30485e");
  r(-8,0-bob,3,2,color.skin); r(8,0-bob,3,2,color.skin);
  r(-5,1-bob,5,5,"#343742"); r(2,1-bob,5,5,"#343742");
  const step=walking ? Math.floor(seconds*5)%2*2 : 0;
  r(-6,5-bob-step,6,2,"#302d33"); r(2,3-bob+step,6,2,"#302d33");
  if (!walking && activity === "read") {r(-9,-4,9,6,"#ecd9b1");r(0,-4,9,6,"#d6bc90");r(0,-4,1,6,"#927459");}
  if (!walking && activity === "coffee") {r(-12,-4,6,6,color.cream);r(-11,-5,4,1,"#738959");}
  if (side) {r(-12,-7,5,3,color.skin);r(-14,-6,3,2,color.skin);}
}
