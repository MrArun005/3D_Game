// "Above the Pines" — an eight-bar instrumental in D major, 92 BPM.
// Schedule on the audio clock so a slow graphics frame doesn't interrupt a note.
const chords = [[47,54,62,66],[43,50,59,62],[38,45,54,61],[45,52,59,61],
                [47,54,57,62],[43,50,57,59],[50,57,61,66],[45,52,56,64]];
const theme = [74,78,81,83,81,78,76,73,74,71,69,66,69,73,76,81];
const step = 30/92;
export function startSummitMusic(ctx, master) {
  const bus=ctx.createGain(), delay=ctx.createDelay(), echo=ctx.createGain();
  bus.gain.value=0;
  bus.connect(master);
  bus.gain.setTargetAtTime(.34,ctx.currentTime,.65);
  delay.delayTime.value=step*1.5;
  echo.gain.value=.25;
  delay.connect(echo);echo.connect(bus);echo.connect(delay);
  function note(midi,time,length,level,attack,wave='sine',send=false){
    const osc=ctx.createOscillator(),env=ctx.createGain();
    osc.type=wave;
    osc.frequency.value=440*2**((midi-69)/12);
    env.gain.setValueAtTime(0,time);
    env.gain.linearRampToValueAtTime(level,time+attack);
    env.gain.exponentialRampToValueAtTime(.0001,time+length);
    osc.connect(env);env.connect(bus);
    if(send)env.connect(delay);
    osc.start(time);osc.stop(time+length+.01);
    return osc;
  }
  let i=0,next=ctx.currentTime+.08;
  function schedule(){
    if(ctx.state!=='running')return;
    if(next<ctx.currentTime)next=ctx.currentTime+.02;
    while(next<ctx.currentTime+.75){
      const bar=Math.floor(i/8)%8, j=i%8, c=chords[bar];
      if(!j)for(const pitch of c.slice(1))note(pitch,next,5,.072,.55,'triangle');
      if(j===0||j===5)note(c[0]-12,next,1.45,.36,.023);
      if(j===0||j===4){
        const kick=note(43,next,.32,.32,.007);
        kick.frequency.exponentialRampToValueAtTime(44,next+.12);
      }
      if(j%2===1)note(c[[1,2,3,2][j>>1]]+12,next,.69,.095,.012,'triangle',true);
      if(j===2||j===6)note(theme[bar*2+(j===6?1:0)],next,1.7,.15,.054,'sine',true);
      next+=step;i++;
    }
  }
  schedule();
  const timer=setInterval(schedule,160);
  return ()=>{
    clearInterval(timer);
    bus.gain.setTargetAtTime(0,ctx.currentTime,.12);
    setTimeout(()=>{bus.disconnect();delay.disconnect();echo.disconnect()},850);
  };
}
