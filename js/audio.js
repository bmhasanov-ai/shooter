const storageKey = 'dreamCity.volume';
const tau = 2 * Math.PI;

// Synthesize short one-shots once, then reuse the buffers for overlapping fire.
function makeClip(context, seconds, build) {
  const hz = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(seconds * hz), hz);
  const samples = buffer.getChannelData(0);

  function layer(start, length, level, attack, sample) {
    const first = Math.round(start * hz);
    const count = Math.min(samples.length - first, Math.round(length * hz));
    for (let i=0; i<count; i++) {
      const t = i/hz;
      const envelope = Math.min(1, t/attack) * Math.exp(-5*t/length);
      samples[first+i] += level * envelope * sample(t);
    }
  }

  // Swept resonances for mechanical impacts and the robot's energy discharge.
  function tone(start, length, level, f0, f1=f0) {
    const k = Math.log(f1/f0) / length;
    layer(start,length,level,.0007,t =>
      Math.sin(tau*f0*(k ? Math.expm1(k*t)/k : t)));
  }

  function noise(start, length, level, low, high, attack=.0005) {
    const slow = 1-Math.exp(-tau*low/hz);
    const fast = 1-Math.exp(-tau*high/hz);
    let a=0, b=0;
    layer(start,length,level,attack,()=>{
      const n = Math.random()*2-1;
      a += slow*(n-a);
      b += fast*(n-b);
      return b-a;
    });
  }

  build(noise,tone);
  for (let i=0; i<samples.length; i++) {
    samples[i] = Math.tanh(samples[i]) * Math.min(1,(samples.length-i-1)/100);
  }
  return buffer;
}

function effects(ctx) {
  // Heel contact, boot sole and a few grains of loose pavement.
  const step = pitch => makeClip(ctx,.235,(noise,tone)=>{
    noise(0,.085,.71,370,3100,.002);
    noise(.003,.149,1.58,58,450,.005);
    tone(.002,.106,.29,128*pitch,64);
    noise(.043,.126,.84,145,1120,.009);
    noise(.056,.16,.28,1500,6400,.021);
    for(let i=0;i<5;i++) noise(.026+Math.random()*.092,.025,.17,1150,4800,.002);
  });
  const shot = rifle => makeClip(ctx,.48,(noise,tone)=>{
    noise(0,rifle ? .032 : .055,rifle ? 2.45 : 1.8,900,rifle ? 12200 : 7900);
    noise(.002,rifle ? .12 : .23,2.5,160,rifle ? 4800 : 2800);
    noise(.004,rifle ? .19 : .32,2.4,50,680);
    tone(0,rifle ? .088 : .15,.81,rifle ? 224 : 138,rifle ? 83 : 47);
    // Bolt snap followed by two short reflections off the street.
    const bolt=rifle ? .036 : .071;
    noise(bolt,.042,.86,1900,9100);
    tone(bolt,.047,.18,2200,1550);
    noise(.081,.24,.63,150,2400);
    noise(.149,.31,.38,120,1900);
  });
  return {
    stepLeft:step(.94),
    stepRight:step(1.05),
    explosion:makeClip(ctx,1.55,(noise,tone)=>{
      // Sharp initial blast, low rumble, then reflections and falling grit.
      noise(0,.09,2.4,650,10400);
      noise(.001,.34,3.8,130,3200);
      tone(.003,.31,.89,144,36);
      noise(.008,.96,5.6,32,510,.009);
      noise(.041,1.44,4.7,24,176,.03);
      noise(.123,.73,1.6,90,1600,.015);
      noise(.259,1.18,1.33,50,820,.026);
      for(let i=0;i<15;i++) {
        const t=.14+Math.random()*.82;
        noise(t,.046+Math.random()*.067,.42*(1-t),850,5800,.001);
      }
    }),
    pistol:shot(false),
    rifle:shot(true),
    pulse:makeClip(ctx,.41,(noise,tone)=>{
      noise(0,.06,.86,700,7800);
      tone(0,.132,.38,2360,390);
      tone(.004,.283,.55,1150,80);
      tone(.009,.17,.46,198,62);
      noise(.029,.36,1.1,120,2900);
      tone(.087,.22,.115,680,106);
    }),
    throw:makeClip(ctx,.59,(noise,tone)=>{
      noise(0,.092,.52,680,5100,.014);
      tone(0,.154,.09,315,715);
      noise(.009,.57,2.6,95,1150,.112);
      noise(.099,.45,1.85,650,3950,.09);
      noise(.17,.41,2.45,60,850,.067);
    }),
    stone:makeClip(ctx,.37,(noise,tone)=>{
      tone(0,.12,.58,170,54);
      noise(0,.16,2.7,100,3100);
      for (const t of [.019,.048,.077,.122,.18,.246]) {
        noise(t,.061,.9-2.7*t,900,7400);
        tone(t,.055,.18,430+Math.random()*490,280);
      }
    }),
    punch:makeClip(ctx,.38,(noise,tone)=>{
      noise(0,.052,1.1,540,7200);
      noise(.004,.22,2.8,100,1350);
      tone(.001,.173,.89,191,42);
      tone(.003,.22,.23,456,386);
      tone(.005,.34,.14,1207,1180);
      noise(.046,.089,.51,1200,6900);
    })
  };
}

export class GameAudio {
  constructor(player) {
    this.player=player;
    this.active=new Set();
    this.volume=60;
    try {
      const saved=localStorage.getItem(storageKey);
      if (saved!==null && Number(saved)>=0 && Number(saved)<=100) this.volume=Number(saved);
    } catch { /* Storage can be disabled. */ }
  }

  // Browsers require a user gesture for the first playback.
  unlock() {
    try {
      if (!this.ctx) {
        const ctx=new AudioContext({latencyHint:'interactive'});
        this.master=ctx.createGain();
        this.master.gain.value=(this.volume/100)**2;
        const limiter=ctx.createDynamicsCompressor();
        limiter.threshold.value=-10;
        limiter.ratio.value=10;
        limiter.attack.value=.002;
        limiter.release.value=.13;
        limiter.connect(this.master).connect(ctx.destination);
        this.bus=limiter;
        this.clips=effects(ctx);
        this.ctx=ctx;
      }
      if (this.ctx.state!=='running') this.ctx.resume().catch(()=>{});
    } catch (error) {
      console.warn('Звук недоступен',error);
    }
  }

  setVolume(value) {
    this.volume=value;
    try { localStorage.setItem(storageKey,String(value)); } catch {}
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime((value/100)**2,this.ctx.currentTime,.009);
    if (!value) this.stop();
  }

  stop() {
    for (const source of this.active) source.stop();
    this.active.clear();
  }

  footstep(left,crouching,running) {
    const level=crouching ? .23 : running ? .68 : .47;
    this.play(left ? 'stepLeft' : 'stepRight',null,running ? .95 : 1,level);
  }

  play(name,position=null,pitch=1,level=name==='rifle' ? .74 : .9) {
    if (!this.ctx || !this.volume || this.ctx.state==='closed') return;
    const source=this.ctx.createBufferSource();
    source.buffer=this.clips[name];
    source.playbackRate.value=pitch*(.964+Math.random()*.072);
    const gain=this.ctx.createGain();
    let output=gain;
    if (position) {
      const {x,z,yaw,camera}=this.player;
      const dx=position.x-x, dz=position.z-z;
      const distance=position.distanceTo(camera.position);
      level*=1/Math.sqrt(1+(distance/12)**2);
      const pan=this.ctx.createStereoPanner();
      pan.pan.value=.86*(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(1,Math.hypot(dx,dz));
      output=gain.connect(pan);
    }
    gain.gain.value=level;
    source.connect(gain);
    output.connect(this.bus);
    this.active.add(source);
    source.onended=()=>{
      this.active.delete(source);
      source.disconnect();
      gain.disconnect();
      if (output!==gain) output.disconnect();
    };
    source.start();
  }
}
