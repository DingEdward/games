// The upstream game is one minified HTML bundle. Apply explicit transforms
// only to a copy, rejecting missing or ambiguous anchors on upstream changes.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
export function build() {
  let html = read('../index.html').replaceAll('\r\n','\n');
  // Guard minified bindings too. An upstream re-bundle can rename them
  // without changing the text used by the individual hooks.
  if (createHash('sha256').update(html).digest('hex') !==
      '4675d5a6ef29a0710f86ff52e3e6e1d21dcc64d1d11d78f1bbb45602077c486e') {
    throw Error('Unexpected game bundle. Review the bindings and hooks against ed82dd3 before updating the hash.');
  }
  function locate(token) {
    const i = html.indexOf(token);
    if (i < 0 || html.indexOf(token, i + 1) !== -1)
      throw Error('Upstream changed. Inspect hook ' + token);
    return i;
  }
  function swap(before, after) {
    const start = locate(before);
    html = html.slice(0, start) + after + html.slice(start + before.length);
  }
  function section(from, until, value) {
    const start = locate(from),
      end = locate(until);
    if (end <= start) throw Error('Invalid hook range ' + from);
    html = html.slice(0, start) + value + html.slice(end);
  }
  swap('BLITZ — Ascent', 'BLITZ — Experimental');
  swap('</style></head>', read('lab.css') + '\n</style></head>');
  section('<main id="home">', '</main>', '<main id="home">' + read('menu.html') + '\n');
  swap('<div id="hp"', '<div id="fpsReadout" hidden></div><div id="infusion"></div><div id="hp"');
  swap(
    '<select id="quality">',
    '<select id="quality"><option value="-1">Auto · 60 FPS target</option>',
  );
  swap(
    '<label>Camera tilt',
    '<label>Weapon auras<input type="checkbox" id="aura"></label><label>Show FPS and resolution<input type="checkbox" id="meter"></label><label>Camera tilt',
  );
  swap(
    '<dl>',
    '<p>Choose a starting weapon and its enchant on the menu. Both weapons remember their own enchant. Starting with shurikens gives you five seconds before the sword returns. Press Q to switch back early.</p><dl>',
  );
  swap(
    '<p id="movementHelp">',
    '<h3>Guard intel</h3><div id="intel"></div><h3>Movement</h3><p id="movementHelp">',
  );

  // No production reads or writes, including mode, unlocks, options and PBs.
  if (html.split('blitz.arcade.').length !== 3) throw Error('Check storage keys');
  html = html.replaceAll('blitz.arcade.', 'blitz.lab.v1.');
  swap('quality:480,...Li', 'quality:-1,aura:true,meter:false,...Li');
  swap('"quick","quality","dashDir"', '"quick","quality","dashDir","aura","meter"');
  swap(
    'motion:!0,quick:!1,quality:-1',
    'motion:!matchMedia("(prefers-reduced-motion: reduce)").matches,quick:!1,quality:-1',
  );
  swap('De=Li("mode")??1', 'De=Li("mode")??0');
  section('function ko(i){', 'function Iu(){', '');
  section('if(ge==="home"&&!["SELECT"', 'if(i.code==="Escape"', '');
  section(
    'var Cu=!1;function Uu(i){',
    'if(ge==="end"&&ue.quick',
    `
    function Uu(i){
      requestAnimationFrame(Uu);
      if(ge==="home" && ue.motion && !document.hidden && i-mc>=1000/30){
        preview(i*.001);mc=i;
      }
  `,
  );
  section(
    'this.renderer=new oo({canvas:vs("world")',
    'this.camera=new we(75,1,',
    `
    this.renderer=vs("world").getContext("webgl2",{alpha:false,antialias:false,powerPreference:"high-performance"})?
      new oo({canvas:vs("world"),antialias:false,alpha:false,powerPreference:"high-performance"}):null,
  `,
  );
  swap(
    'this.screen=new Do(this.renderer,t)',
    'this.screen=this.renderer?new Do(this.renderer,t):softwareScreen(vs("world"),t)',
  );
  swap('this.gallery=new Uo(n)', 'this.effects=createEffects(this.hand,loadout)');
  swap('this.send("dash")', 'this.arcUsed=false,this.send("dash")');
  swap('this.send(e,t),this.left', 'this.send(e,t),loadout.proc(this,t,e),this.left');
  section(
    'detour(t){',
    'enemies(t){',
    `
    detour(t){
      if(t.way&&this.world<t.expire&&oe(t,t.way)>.38)return t.way;
      this.routeFinder??=makeNavigation(this.room);
      return this.routeFinder(t,this);
    }
  `,
  );
  swap('e.dead||this.over||(e.flash', 'e.dead||this.over||e.frozenUntil>this.time||(e.flash');
  swap('Q.map=!1,Xn=""', 'prepareRoom(),Q.map=!1,Xn=""');
  swap(
    'this.loot=null,t.room.pickup){let c=t.room.pickup',
    'this.loot=null,t.room.pickup||loadout.star){let c=t.room.pickup||{x:0,y:0,z:0}',
  );
  // The pickup keeps its gold map icon, even when the thrown star is enchanted.
  swap('d=u.clone();h.position', 'd=Co();h.position');
  swap('.044,16764513', '.044,loadout.disc.fx?loadout.disc.color:16764513');
  swap(
    'if(c(a,-o,t.energy,t.focusLock?"#ffb963":"#ffffff"),t.starTime)',
    'if(c(a,-o,t.energy,t.focusLock?"#ffb963":"#ffffff"),t.starTime&&t.started)',
  );
  swap('220*t.starTime', '220*Math.min(t.starTime,Ho)');
  swap(
    'phase:{value:0},charge:{value:0}',
    'phase:{value:0},charge:{value:0},tint:{value:new zt(0xffffff)}',
  );
  swap('uniform float phase,charge;', 'uniform float phase,charge;uniform vec3 tint;');
  swap('vec3(.03,1.,.92)+vec3(.67,.0,.0)*sun', 'sqrt(tint)+vec3(.42)*sun');
  swap('vec3(.01,.63,.63)*exp', 'sqrt(tint)*.63*exp');
  swap('this.hand.pose(t,e,a,n.aspect),', 'this.hand.pose(t,e,a,n.aspect),this.effects.update(t),');
  section(
    'this.spark=Array.from',
    'line(t,e,n,s,r,o,a,l,c){',
    `
    this.burst=createBurst(e),this.clear()}
    clear(){this.shake=this.tilt=this.bob=this.zoom=0;this.burst.clear()}
    impact(t,kind){this.shake=.047;this.burst.trigger(t,kind==="shuriken"?loadout.disc:loadout.blade)}
  `,
  );
  swap('mn.impact(t)', 'mn.impact(t,i)');
  section(
    'for(let h of this.spark)',
    'this.hand.pose(t,e,a,n.aspect)',
    'this.burst.step(e,this.screen.target.height);',
  );
  section(
    'resize(){let t=Math.min(innerHeight',
    'render(t,e,n){this.r.setRenderTarget',
    'resize(){resizeGame(this)}',
  );
  swap('this.indicators(t),', 'this.indicators(t),drawStatus(this.c,t,n),');
  swap('s=innerHeight,r=t.target();', 's=innerHeight,r=t.frameTarget;');
  section('function Du(){', 'var gc=!1;', 'function Du(){drawHud()}');
  swap('Q.map=!!Pe.map,Du()', 'Q.map=!!Pe.map,monitorFrame(t),Du()');
  swap(
    'function Uu(i){',
    ['rules.js', 'navigation.js', 'fx.js', 'software.js', 'art.js', 'ui.js'].map(read).join('\n') +
      '\nfunction Uu(i){',
  );
  new Script(html.split('<script>')[1].split('</script>')[0]);
  return html;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = fileURLToPath(new URL('./dist/', import.meta.url));
  const html = build();
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, 'index.html'), html);
  console.log('Built ' + dir + 'index.html');
}
