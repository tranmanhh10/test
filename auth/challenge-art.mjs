import { randomInt } from 'node:crypto';
import { crc32,deflateSync } from 'node:zlib';

const width=192,height=128,stride=width*3+1;
const coats=[[167,89,52],[100,120,158],[143,87,132],[65,126,125],[165,114,51]];
const fur=[248,230,198],dark=[38,40,43],pink=[224,140,135];

function pngChunk(name,data) {
  const part=Buffer.alloc(data.length+12);
  part.writeUInt32BE(data.length);
  part.write(name,4,4,'ascii');
  data.copy(part,8);
  part.writeUInt32BE(crc32(part.subarray(4,-4)),part.length-4);
  return part;
}

function canvas() {
  const buffer=Buffer.alloc(height*stride);
  const tint=randomInt(14), lightX=randomInt(40,148), grain=randomInt(256);
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const offset=y*stride+1+x*3;
    const shading=Math.hypot(x-lightX,y-42)*.13;
    const texture=((x*13+y*7+grain)%9)*.33;
    buffer[offset]=244-shading+texture;
    buffer[offset+1]=239-shading-tint*.39+texture;
    buffer[offset+2]=220-shading+tint*.74+texture;
  }
  function pixel(x,y,color,light=0,opacity=1) {
    if(x<0||x>=width||y<0||y>=height) return;
    const i=y*stride+1+x*3;
    for(let c=0;c<3;c++) buffer[i+c]=(1-opacity)*buffer[i+c]+opacity*Math.max(0,Math.min(255,color[c]+light));
  }
  function oval(cx,cy,rx,ry,color,shaded=false,opacity=1) {
    for(let y=Math.ceil(cy-ry);y<cy+ry;y++) for(let x=Math.ceil(cx-rx);x<cx+rx;x++) {
      const u=(x-cx)/rx,v=(y-cy)/ry,depth=1-u*u-v*v;
      if(depth>0) pixel(x,y,color,shaded?Math.sqrt(depth)*37-19*u-24*v-13:0,Math.min(1,depth*Math.min(rx,ry))*opacity);
    }
  }
  function polygon(points,color) {
    const top=Math.floor(Math.min(...points.map(point=>point[1])));
    const bottom=Math.ceil(Math.max(...points.map(point=>point[1])));
    for(let y=top;y<bottom;y++) {
      const sides=[];
      for(let i=0;i<points.length;i++) {
        const [x0,y0]=points[i],[x1,y1]=points[(i+1)%points.length];
        if((y0<=y&&y<y1)||(y1<=y&&y<y0)) sides.push(x0+(x1-x0)*(y-y0)/(y1-y0));
      }
      sides.sort((a,b)=>a-b);
      for(let j=0;j+1<sides.length;j+=2) for(let x=Math.ceil(sides[j]);x<=sides[j+1];x++) pixel(x,y,color);
    }
  }
  function finish() {
    const header=Buffer.alloc(13);
    header.writeUInt32BE(width);
    header.writeUInt32BE(height,4);
    header[8]=8;
    header[9]=2;
    return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pngChunk('IHDR',header),
      pngChunk('IDAT',deflateSync(buffer,{level:1})),pngChunk('IEND',Buffer.alloc(0))]);
  }
  return {oval,polygon,finish};
}

function animal(board,kind,x,y,scale) {
  const coat=coats[randomInt(coats.length)], turn=randomInt(2)?1:-1;
  const translate=([a,b])=>[x+a*scale*turn,y+b*scale];
  function oval(a,b,rx,ry,color,shaded=false,opacity=1) {
    const [cx,cy]=translate([a,b]);
    board.oval(cx,cy,rx*scale,ry*scale,color,shaded,opacity);
  }
  const polygon=(points,color)=>board.polygon(points.map(translate),color);
  oval(2,35,34,6,[73,63,48],false,.25);
  if(kind==='bird') {
    polygon([[-15,0],[-41,12],[-33,21],[-9,17]],coat);
    oval(-7,11,29,21,coat,true);
    oval(10,-11,17,18,coat,true);
    polygon([[23,-14],[40,-8],[24,-3]],[214,144,60]);
    oval(-11,12,17,10,[228,208,174],true);
    oval(16,-15,3.5,3.6,dark);
    polygon([[-4,27],[-3,37],[0,37],[0,27]],[139,96,54]);
    return;
  }
  if(kind==='dog') {
    const ears=coat.map(channel=>Math.round(channel*.74));
    oval(-24,11,11,24,ears,true);
    oval(24,11,11,24,ears,true);
  } else if(kind==='rabbit') {
    oval(-11,-29,7,22,coat,true);
    oval(11,-29,7,22,coat,true);
    oval(-11,-33,4,14,pink);
    oval(11,-33,4,14,pink);
  } else {
    polygon([[-26,2],[-27,-35],[-10,-13]],coat);
    polygon([[26,2],[27,-35],[10,-13]],coat);
    polygon([[-23,-9],[-23,-27],[-14,-14]],pink);
    polygon([[23,-9],[23,-27],[14,-14]],pink);
  }
  oval(0,11,26,22,coat,true);
  oval(-9,8,3.4,4.5,dark);
  oval(9,8,3.4,4.5,dark);
  oval(-6,22,9,6,fur,true);
  oval(6,22,9,6,fur,true);
  oval(0,17,kind==='dog'?6:3.8,kind==='dog'?4:2.6,kind==='dog'?dark:pink);
  if(kind==='cat') {
    polygon([[-13,18],[-34,13],[-34,15],[-13,20]],dark);
    polygon([[-14,23],[-34,26],[-34,28],[-14,25]],dark);
    polygon([[13,18],[34,13],[34,15],[13,20]],dark);
    polygon([[14,23],[34,26],[34,28],[14,25]],dark);
  } else if(kind==='rabbit') oval(0,28,3.5,4,fur);
}

export function drawAnimals(kinds) {
  const board=canvas();
  for(let i=0;i<kinds.length;i++) {
    const x=kinds.length===1?randomInt(71,122):59+74*i+randomInt(-7,8);
    animal(board,kinds[i],x,randomInt(63,77),kinds.length===1?randomInt(92,119)/100:randomInt(63,78)/100);
  }
  return board.finish();
}
