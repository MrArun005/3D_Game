// Draw into the existing 512x256 base and emissive textures. Keep the dark
// mullions and merchandise silhouettes visible when the street lights turn on.
export function paintShops(g, e) {
  const ink='#182027', cream='#fff0cb';
  const rect=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  const art=(c,d)=>{g.fillStyle=c;g.fill(new Path2D(d));};
  const tenants=[
    ['DRIFT', 'COFFEE', '#10413f','#e8ab64'],
    ['SIDE B', 'RECORDS', '#402234','#fa805e'],
    ['NORTH', 'OUTFITTERS', '#20394d','#acc9bd'],
  ];
  rect(ink,0,0,512,256);
  for(const [i,[name,trade,bg,accent]] of tenants.entries()){
    g.save(); g.translate(i*512/3+5,0);
    rect(bg,0,4,161,40);
    g.textAlign='center'; g.fillStyle=cream;g.font='900 20px Arial';g.fillText(name,80,25);
    g.fillStyle=accent;g.font='bold 9px Arial';g.fillText(trade,80,38);
    for(const x of [10,123]) rect(accent,x,20,28,2);
    const glow=g.createLinearGradient(0,48,0,215);
    glow.addColorStop(0,bg); glow.addColorStop(.38,accent); glow.addColorStop(1,bg);
    rect(glow,0,49,161,161);
    art('#15172455','M0 49 L20 83 H141 L161 49 Z M0 49 L20 83 V176 L0 210 Z');
    for(const x of [27,80,133]){
      rect(ink,x,49,2,23);
      art(ink,'M'+(x-9)+' 78 l6 -9 h8 l6 9 Z');rect(cream,x-7,78,16,3);
    }
    if (i===0) {
      for(const y of [112,139]){
        rect('#59332d',15,y,129,4);
        for(let k=0;k<8;k++){
          const x=19+k*16, h=10+(k*7)%10;
          rect([cream,bg,'#a74b35'][k%3],x,y-h,10,h); rect(ink,x+1,y-h+3,8,3);
        }
      }
      rect('#a75435',3,165,152,45);
      for(let k=5;k<155;k+=5) rect('#653829',k,166,2,44);
      rect(ink,1,159,154,7);rect('#c7c7b8',22,143,37,16);rect(ink,26,150,29,9);
      for(let x=88;x<=128;x+=14) rect(cream,x,149,10,10);
    } else if(i===1){
      for(let k=0;k<12;k++){
        const x=17+k%4*32, y=93+Math.floor(k/4)*29;
        rect([accent,cream,'#65adaa'][k%3],x,y,26,26);
        for(const r of [10,3]){g.fillStyle=r===10?ink:accent;g.beginPath();g.arc(x+13,y+13,r,0,Math.PI*2);g.fill();}
      }
      rect(ink,14,180,132,30);
      for(let k=0;k<32;k++) rect(k%3?bg:accent,17+4*k,184,2,19);
    } else {
      rect(ink,10,97,142,3);
      for(let k=0;k<4;k++){
        g.save();g.translate(29+34*k,101);
        art([cream,'#c74e27',bg,ink][k],'M-5 0 Q0 9 5 0 L16 7 L12 19 L9 17 L10 59 H-10 L-9 17 L-12 19 L-16 7 Z');
        rect(accent,-8,22,16,3);g.restore();
      }
      for(let k=0;k<5;k++) rect(k%2?bg:cream,13,198-k*6,46,5);
    }
    art('#e6f6ff24','M8 49 H43 L4 145 V60 Z M100 49 H118 L51 210 H33 Z');
    rect(ink,78,48,5,163);rect(ink,0,48,161,5);rect(ink,0,209,161,6);
    rect('#414c51',0,217,161,30);rect('#778389',0,217,161,2);
    g.restore();
  }
  e.save(); e.globalAlpha=.8; e.drawImage(g.canvas,0,0); e.restore();
}
