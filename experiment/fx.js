// Three.js is bundled in the original IIFE. Bind its types once at the seam.
function createEffects(hand, loadout) {
  const { Mesh, Plane, Shader, Color, Additive, Double } = labTypes;
  function aura(parent, disc) {
    const material = new Shader({
      transparent: true,
      blending: Additive,
      depthWrite: false,
      side: Double,
      uniforms: {
        tone: { value: new Color() },
        tick: { value: 0 },
        pulse: { value: 0 },
        kind: { value: 1 },
        gilded: { value: 0 },
      },
      vertexShader: `varying vec2 v;
        void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;
        uniform vec3 tone;
        uniform float tick,pulse,kind,gilded;
        float zig(float x){return abs(fract(x)*2.-1.)-.5;}
        void main(){
          vec2 p=v-.5;
          float x=p.x*2.;
          float y=v.y;
          float mask=smoothstep(.0,.09,y)*(1.-smoothstep(.89,1.,y));
          ${
            disc
              ? `
          x=length(p)*2.;
          y=atan(p.y,p.x)/6.2831853+.5;
          mask=1.-smoothstep(.82,1.,x);
          x=x-.53;
          `
              : `
          x-=.63*y*y-.15;
          `
          }
          float speed=tick*1.7;
          float f=sin(y*25.1327-speed*2.);
          float k=abs(x);
          float spark=0.;
          if(kind<1.5){
            float j=zig(y*6.+floor(speed*6.)*.31)+.4*zig(y*17.-floor(speed*6.)*.67);
            spark=1.-smoothstep(.009,.05,abs(k-.23-.2*j));
          }else if(kind<2.5){
            spark=smoothstep(.35,.49,zig(y*20.+speed*.65))*(1.-smoothstep(.02,.36,k));
          }else if(kind<3.5){
            spark=(1.-smoothstep(.01,.32+.13*f,k))*abs(sin(y*48.-speed*3.+k*7.));
          }else{
            spark=1.-smoothstep(.01,.07,abs(k-.14-.06*f));
          }
          float glow=exp(-k*7.)*(.54+pulse*.6);
          float spiral=1.-smoothstep(.006,.034,abs(x-.24*f));
          vec3 color=tone*(glow+spark*.77+spiral*.42);
          if(gilded>.5){
            float ember=smoothstep(.84,.98,sin(y*79.-speed*3.5))*smoothstep(.2,.65,sin(y*39.+speed));
            float orbit=1.-smoothstep(.012,.066,abs(k-.41+.09*f));
            color+=mix(tone,vec3(1.,.73,.31),.72)*ember*orbit*.9;
          }
          gl_FragColor=vec4(color,mask);
        }`,
    });
    material.forceSinglePass = true;
    const plane = new Mesh(new Plane(disc ? 3.14 : 0.35, disc ? 3.14 : 1.17), material);
    if (!disc) plane.position.set(0.026, 0.636, 0);
    parent.add(plane);
    return plane;
  }
  const blade = aura(hand.grip, false),
    star = aura(hand.star, true);
  const trail = hand.trail.geometry.attributes.color;
  const stock = trail.array.slice();
  const facings = hand.star.geometry.attributes.color;
  const base = facings.array.slice();
  function equip() {
    const { blade: sword, disc } = loadout;
    for (const [plane, rune] of [
      [blade, sword],
      [star, disc],
    ]) {
      plane.material.uniforms.tone.value.set(rune.color);
      plane.material.uniforms.kind.value = rune.fx;
      plane.material.uniforms.gilded.value = Number(rune.tier === 2);
    }
    hand.surface.tint.value.set(sword.fx ? sword.color : '#25ffe7');
    const hue = blade.material.uniforms.tone.value,
      sh = star.material.uniforms.tone.value;
    for (let i = 0; i < trail.count; i++) {
      const f = stock[i * 3 + 1];
      if (sword.fx) trail.setXYZ(i, hue.r * f, hue.g * f, hue.b * f);
      else trail.setXYZ(i, ...stock.subarray(i * 3, i * 3 + 3));
    }
    trail.needsUpdate = true;
    facings.array.set(base);
    if (disc.fx)
      for (let i = 0; i < facings.count; i++) {
        if (base[i * 3] > 0.92 && base[i * 3 + 2] < 0.35) facings.setXYZ(i, sh.r, sh.g, sh.b);
      }
    facings.needsUpdate = true;
  }
  return {
    equip,
    update(g) {
      const obj = g.starTime ? star : blade;
      obj.visible = !!(ue.aura && (g.starTime ? loadout.disc : loadout.blade).fx);
      if (obj.visible) {
        const u = obj.material.uniforms;
        u.tick.value = ue.motion ? performance.now() * 0.001 : 0;
        u.pulse.value = g.dash || g.slow || g.hit ? 1 : 0;
      }
    },
  };
}

// One point cloud with a fixed capacity. The GPU advances all ballistic
// trajectories from a common elapsed-time uniform. No per-frame allocations.
function createBurst(scene) {
  const { Geometry, Attribute, Shader, Points, Color, Additive } = labTypes;
  const geometry = new Geometry(),
    count = 85;
  const position = new Float32Array(count * 3),
    velocity = new Float32Array(count * 3);
  const rand = Qe(30829);
  for (let i = 0; i < count; i++) {
    position[3 * i] = (rand() - 0.5) * 0.45;
    position[3 * i + 1] = 0.94 + rand() * 0.94;
    velocity[3 * i] = (rand() - 0.5) * 14;
    velocity[3 * i + 1] = (rand() - 0.27) * 14;
    velocity[3 * i + 2] = (rand() - 0.5) * 14;
  }
  geometry.setAttribute('position', new Attribute(position, 3));
  geometry.setAttribute('velocity', new Attribute(velocity, 3));
  const uniforms = { age: { value: 0 }, tint: { value: new Color() }, pixels: { value: 480 } };
  const material = new Shader({
    uniforms,
    transparent: true,
    blending: Additive,
    depthWrite: false,
    vertexShader: `attribute vec3 velocity; uniform float age,pixels; varying float fade;
      void main(){
        float life=.12+.31*fract(velocity.x*10.);
        fade=max(0.,1.-age/life);
        vec3 p=position+velocity*age-vec3(0.,7.*age*age,0.);
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(pixels*.056/max(.25,-view.z),1.,22.)*fade;
      }`,
    fragmentShader: `uniform vec3 tint;varying float fade;
      void main(){vec2 d=abs(gl_PointCoord-.5);
        gl_FragColor=vec4(mix(tint,vec3(1.),fade*.46),fade*(1.-smoothstep(.12,.5,d.x+d.y)));
      }`,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  scene.add(points);
  return {
    clear() {
      points.visible = false;
    },
    trigger(p, rune) {
      points.position.set(p.x, p.y, p.z);
      points.visible = true;
      uniforms.tint.value.set(rune.fx ? rune.color : '#ffc783');
      uniforms.age.value = 0;
    },
    step(dt, pixels) {
      if (!points.visible) return;
      uniforms.pixels.value = pixels;
      uniforms.age.value += dt;
      if (uniforms.age.value >= 0.43) points.visible = false;
    },
  };
}

function drawStatus(c, g, camera) {
  if (!ue.aura) return;
  const project = (guard) => {
    Ce.set(guard.x, guard.y + 1.45, guard.z).project(camera);
    if (Math.abs(Ce.z) >= 1 || Math.abs(Ce.x) > 1.25 || Math.abs(Ce.y) > 1.25) return null;
    return [(1 + Ce.x) * innerWidth * 0.5, (1 - Ce.y) * innerHeight * 0.5];
  };
  c.save();
  if (g.arc?.until > g.time) {
    const a = project(g.arc.a),
      b = project(g.arc.b);
    if (a && b) {
      c.beginPath();
      c.moveTo(...a);
      for (let k = 1; k < 11; k++)
        c.lineTo(
          a[0] + ((b[0] - a[0]) * k) / 11,
          a[1] + ((b[1] - a[1]) * k) / 11 + Math.sin(k * 10) * 9,
        );
      c.lineTo(...b);
      c.lineWidth = 6;
      c.strokeStyle = '#36ffe799';
      c.stroke();
      c.lineWidth = 2;
      c.strokeStyle = '#fff';
      c.stroke();
    }
  }
  for (const f of g.foes) {
    if (f.dead || !(f.frozenUntil > g.time) || !g.canSee(f)) continue;
    const p = project(f);
    if (!p) continue;
    c.save();
    c.translate(p[0], p[1] - 24);
    c.strokeStyle = '#97deff';
    c.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -12);
      c.moveTo(-4, -10);
      c.lineTo(0, -6);
      c.lineTo(4, -10);
      c.stroke();
    }
    c.restore();
  }
  c.restore();
}
