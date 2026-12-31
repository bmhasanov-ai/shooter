import * as THREE from 'three';

function createSky() {
  const noise = new Uint8Array(256*256);
  for(let i=0;i<noise.length;i++) noise[i]=Math.random()*255;
  const clouds=new THREE.DataTexture(noise,256,256,THREE.RedFormat);
  clouds.wrapS=clouds.wrapT=THREE.RepeatWrapping;
  clouds.magFilter=clouds.minFilter=THREE.LinearFilter;
  clouds.needsUpdate=true;
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite:false,
    uniforms:{clouds:{value:clouds}},
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 direction;
      uniform sampler2D clouds;
      void main(){
        vec3 dir=normalize(direction);
        float h=max(0.,dir.y);
        float dist=length(dir-normalize(vec3(.115,.30,-1.)));
        vec2 uv=dir.xz/(h+.09)*.036;
        float n=0., a=.5;
        for(int i=0;i<6;i++) {
          n+=texture2D(clouds,uv).r*a;
          uv=uv*2.08+.31;
          a*=.5;
        }
        vec3 tint=mix(vec3(1.,.55,.29),vec3(.105,.18,.27),smoothstep(.0,.68,h));
        vec3 cloud=mix(vec3(.74,.37,.21),vec3(.078,.093,.13),smoothstep(.1,.45,h));
        vec3 sky=mix(tint,cloud,smoothstep(.33,.68,n));
        sky+=vec3(1.,.48,.13)*exp(-dist*5.)*(1.55-n);
        sky+=vec3(1.,.76,.36)*exp(-dist*17.)*1.6;
        sky+=vec3(1.,1.,.75)*(1.-smoothstep(.031,.035,dist));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  });
  const sky=new THREE.Mesh(new THREE.SphereGeometry(195,40,28),material);
  sky.renderOrder=-1;
  return sky;
}

function puff(smoke) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  const g=ctx.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'white');
  g.addColorStop(.33,smoke?'#ffffffbd':'#ffffff41');
  g.addColorStop(1,'#ffffff00');
  ctx.fillStyle=g;
  ctx.fillRect(0,0,128,128);
  if(smoke) {
    ctx.globalCompositeOperation='destination-out';
    for(let i=0;i<90;i++) {
      ctx.fillStyle='#00000021';
      ctx.beginPath();
      ctx.arc(Math.random()*128,Math.random()*128,Math.random()*15,0,Math.PI*2);
      ctx.fill();
    }
  }
  return new THREE.CanvasTexture(canvas);
}

export function addLighting(scene) {
  scene.fog=new THREE.FogExp2(0xe4aa83,.015);
  const sky=createSky();
  const sun=new THREE.DirectionalLight(0xffc079,3.8);
  sun.position.set(17.25,45,-160);
  sun.target.position.z=-10;
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-41,right:41,top:58,bottom:-32,near:1,far:285});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.045;
  sun.shadow.bias=-.0002;
  scene.add(sky,sun,sun.target,new THREE.HemisphereLight(0xfff4ec,0x9ca5c5,1.43));

  const smokeTexture=puff(true), halo=puff(false);
  const smoke=[], beacons=[];
  function glow(x,y,z,color,size) {
    const light=new THREE.Sprite(new THREE.SpriteMaterial({
      map:halo,color,blending:THREE.AdditiveBlending,depthWrite:false
    }));
    light.position.set(x,y,z);
    light.scale.setScalar(size);
    scene.add(light);
    return light;
  }

  for(const z of [11,-34]) {
    const bulb=glow(3.27,5.77,z+.32,0xff2909,1.45);
    const light=new THREE.PointLight(0xff3108,6,6);
    light.position.copy(bulb.position);
    beacons.push({bulb,light});
    scene.add(light);
  }

  for(const [x,y,z,scale] of [[-5,1,5,1],[6.4,1,-7,1.25],[-3,1,-30,1.3],[13,13,-17,2.1],[-13.4,7.23,9.4,1.1]]) {
    for(let i=0;i<14;i++) {
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({
        map:smokeTexture,depthWrite:false,color:0x28232a
      }));
      scene.add(sprite);
      smoke.push({sprite,x,y,z,scale,age:i/14,phase:Math.random()*6.28});
    }
    glow(x,y,z+.45,0xff5809,3.2*scale);
  }

  const dust=new Float32Array(820*3);
  for(let i=0;i<dust.length;i+=3) {
    dust[i]=Math.random()*24-12;
    dust[i+1]=Math.random()*13;
    dust[i+2]=Math.random()*176-98;
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(dust,3));
  scene.add(new THREE.Points(geo,new THREE.PointsMaterial({
    color:0xffc579,size:.057,transparent:true,opacity:.83,map:halo,depthWrite:false,blending:THREE.AdditiveBlending
  })));
  let time=0;
  return function update(dt,camera) {
    time+=dt;
    sky.position.copy(camera.position);
    for(const {bulb,light} of beacons) {
      const power=Math.sin(time*5.7)>.65 && Math.sin(time*29)<.84 ? 1 : .16;
      bulb.material.opacity=power;
      light.intensity=power*8;
    }
    for(const p of smoke) {
      p.age=(p.age+dt*.092)%1;
      const t=p.age;
      p.sprite.position.set(p.x+(t*t*4+Math.sin(p.phase+t*4)*t)*p.scale,
        p.y+t*9*p.scale,p.z+Math.cos(p.phase)*t);
      p.sprite.scale.setScalar((1.05+6.6*t)*p.scale);
      p.sprite.material.rotation=p.phase+t*1.2;
      p.sprite.material.opacity=.61*(1-t)*Math.min(1,t*13);
    }
    for(let i=0;i<dust.length;i+=3) {
      dust[i]+=dt*(.31+.17*Math.sin(time+i));
      dust[i+1]+=dt*(.15+.19*Math.cos(time*.65+i));
      if(dust[i]>12) dust[i]-=24;
      if(dust[i+1]>13) dust[i+1]-=13;
    }
    geo.attributes.position.needsUpdate=true;
  };
}
