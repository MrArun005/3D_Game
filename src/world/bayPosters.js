// Eight 512 × 256 illustrations sharing the animated street-screen atlas.
// All coordinates are local to one panel. No external fonts or image loads.
export function paintPoster(g, id) {
  const ink = '#10152b', ivory = '#fff1d2', coral = '#ff543c', gold = '#ffc14a';
  const rect = (c,x,y,w,h) => { g.fillStyle=c; g.fillRect(x,y,w,h); };
  const disc = (c,x,y,r) => {
    g.fillStyle=c; g.beginPath(); g.arc(x,y,r,0,2*Math.PI); g.fill();
  };
  const path = (c,d) => { g.fillStyle=c; g.fill(new Path2D(d)); };
  const label = (s,x,y,size,c=ivory,font='900',width=456) => {
    g.font=font+' '+size+'px Arial, sans-serif';
    g.textAlign='left'; g.textBaseline='alphabetic'; g.fillStyle=c;
    g.fillText(s,x,y,width);
  };
  const wash = (a,b) => {
    const fill=g.createLinearGradient(0,0,512,256);
    fill.addColorStop(0,a); fill.addColorStop(1,b); rect(fill,0,0,512,256);
  };
  const ring = (c,x,y,r,width) => {
    g.strokeStyle=c; g.lineWidth=width; g.beginPath(); g.arc(x,y,r,0,2*Math.PI); g.stroke();
  };
  const skyline = (c,base) => {
    for(let i=0;i<33;i++){
      const h=12+(i*37)%49;
      rect(c,i*16,base-h,17,h+1);
      if(i%3===0) rect(c,i*16+7,base-h-11,2,12);
      for(let k=0;k<h-10;k+=10) rect('#ffc18d88',i*16+4,base-h+5+k,6,2);
    }
  };
  switch(id) {
    case 0: { // Matcha bar, top-down ceramic cup with a steamed milk fern.
      wash('#083f38','#167656');
      for(let i=0;i<16;i++) ring('#b6ddab35',-5,260,70+i*13,2);
      disc('#082f2b88',138,145,105); disc('#e8dcba',128,128,105);
      ring('#b0a781',128,128,96,2); ring(ivory,204,139,20,12);
      disc(ivory,124,126,84); disc('#6d963b',124,126,74);
      ring('#cadb90',124,126,69,3);
      g.save(); g.translate(124,126); g.rotate(-.45);
      for(let i=0;i<6;i++) {
        const w=48-i*4;
        g.save(); g.translate(0,37-i*12); g.scale(w/48,.51);
        path(ivory,'M0 8 Q-52 -4 -44 -29 Q-25 -25 0 -5 Q25 -25 44 -29 Q52 -4 0 8'); g.restore();
      }
      rect(ivory,-2,-31,4,87); g.restore();
      label('UJI    /    01',254,66,18,'#caf386');
      label('抹茶ラテ',248,139,56,ivory,'900',235);
      label('MATCHA LATTE',253,183,22); label('¥480',253,216,22,'#caf386');
      break;
    }
    case 1: {
      wash('#061734','#114bcd');
      for(let i=0;i<12;i++) ring('#79fbff',483,111,36+i*13,4);
      rect('#71f8ee',28,30,46,7);
      label('BAYLINK',25,100,64,ivory,'900',272); label('5G',23,196,105,'#71f8ee','italic 900');
      label('HALSTEAD  /  MOBILE',30,232,16);
      break;
    }
    case 2: {
      wash('#480f50','#fa587a');
      // Flower silhouette doubles as a concert spotlight.
      g.save(); g.translate(397,126); g.scale(.91,.91);
      for(let i=0;i<5;i++){
        g.rotate(2*Math.PI/5);
        path('#ffb7b6','M0 0 Q-90 -87 -16 -124 L0 -107 L16 -124 Q90 -87 0 0');
      }
      disc('#f53576',0,0,43); disc(gold,0,0,18); g.restore();
      label('渋谷ホール    /    07.18',27,48,21);
      label('SAKURA',22,120,64,ivory,'900',243);
      label('LIVE',21,214,104,ivory,'italic 900',248);
      break;
    }
    case 3: {
      wash('#ffca5c','#ff8c43');
      for(let i=0;i<8;i++) path(i%2 ? coral : ink,'M'+(362+i*37)+' 0 h22 l-101 256 h-22 Z');
      rect(ink,23,24,202,34); label('VINTAGE   /   週末',34,48,18);
      label('50%',17,174,133,ink,'italic 900',245);
      label('WEEKEND SALE',27,223,24,ink);
      break;
    }
    case 4: {
      wash('#0a1128','#47235e');
      disc('#070b1b',414,130,162);
      for(let i=0;i<16;i++) ring('#505a84',414,130,74+i*5,1.3);
      disc('#fd548c',414,130,62); disc(ink,414,130,8);
      label('SHIBUYA',25,68,45); label('CITY POP',23,125,49,'#75f7f0');
      label('88.1',21,218,98,ivory,'italic 900'); label('FM',220,216,26,'#fd548c');
      break;
    }
    case 5: {
      wash('#ff694b','#ffbb66'); disc('#fff3ac',390,92,72);
      path('#855283','M0 215 L150 110 L193 132 L308 54 L413 140 L510 81 L520 256 H0');
      path(ivory,'M247 95 L308 54 L365 101 L320 84 L301 95 L293 81 Z');
      skyline('#362452',209); rect('#251d40',0,209,512,48);
      label('SUMMIT',20,72,62,ink,'italic 900',249);
      label('ARCADE',22,111,32,ink);
      label('夜のゲームセンター     /     OPEN UNTIL 04 AM',26,240,18);
      break;
    }
    case 6: {
      wash('#81efe9','#1fa3d0');
      for(let i=0;i<25;i++) ring('#ffffff88',(i*67)%512,(i*37)%256,3+i%8,2);
      g.save(); g.translate(133,129); g.rotate(.26);
      const can=g.createLinearGradient(-55,0,55,0);
      ['#07598a','#4ec2dc','#078bc0','#064f8e'].forEach((c,i)=>can.addColorStop(i/3,c));
      g.fillStyle=can; g.beginPath(); g.roundRect(-55,-104,110,208,16); g.fill();
      for(const y of [-105,100]) rect(ivory,-44,y,88,5);
      disc(gold,0,7,43); ring(ivory,0,7,39,4);
      for(let i=0;i<8;i++){g.translate(0,7);g.rotate(Math.PI/4);rect(ivory,0,-37,2,37);g.translate(0,-7);}
      label('柚子',-34,-55,31); g.restore();
      label('KAZE',231,111,86,ink,'italic 900',258);
      label('YUZU SODA',227,159,38,ink);
      label('炭酸水    /    330 ML',231,204,21,ink);
      break;
    }
    case 7: {
      wash('#311847','#e54a66'); disc(gold,408,98,78);
      for(let i=0;i<6;i++) rect('#c64263',329,95+i*11,158,2+i);
      skyline(ink,185); rect(ink,0,185,512,71);
      label('BAY RUN',20,81,70,ivory,'italic 900',301);
      label('峠ナイトレース   /   23.00',27,114,20,gold);
      for(let i=0;i<5;i++) rect('#ff7958',25,171+i*9,98+i*21,3);
      path(coral,'M110 202 L127 164 L214 156 L272 126 L352 126 L399 158 L473 175 L486 208 H112 Z');
      path(ink,'M235 156 L278 132 H301 V156 Z M310 132 H349 L385 156 H310 Z');
      path(ivory,'M418 170 L469 177 L475 186 L437 183 Z');
      rect(gold,126,186,278,4);
      for(const x of [193,411]){
        disc('#080a18',x,204,34);ring(ivory,x,204,21,4);disc('#a191ac',x,204,10);
      }
      break;
    }
  }
}
