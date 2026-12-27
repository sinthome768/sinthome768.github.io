'use strict';

(() => {
  const canvas = document.querySelector('#garden');
  const channel = document.querySelector('main');
  const projectPage = document.body.classList.contains('project-page');
  const output = canvas.getContext('2d', {alpha: false});
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const { round, floor, abs, min, max, sin, cos, exp, PI } = Math;
  const clamp = (v,a=0,b=1) => max(a,min(b,v));
  const mouse = {x:0, y:0, energy:0, active:false, lookX:0, lookY:0};
  const rings = [];
  let W, H, water, birdX, pondX, margin, flanked, compact, hiddenColumns;
  let sky, ridges, distanceView, canopy, pixelMask, bank, reeds, poolLight, frame, seed, vines, fireflies, flowers;
  let time = 0, last = 0, request, visible = true;

  // Scroll selects a resting pose. Animation clocks never use scroll speed.
  const stops = [
    // anchor         water light    lift, drift, gaze, fireflies
    ['home',           1,  3,  6,     0,  0,  0, .10],
    ['projects',       2, 13, 16,    24, 12, -5, .36],
    ['attic',          9,  7, 16,    44,  5, -2, .48],
    ['walk',           4,  7, 19,    61, -2, -7, .68],
    ['sentia',         8, 10, 18,    36, 10, -3, .53],
    ['other-games',   12, 10, 15,    17, 14,  3, .33],
    ['contact',       16, 13, 10,     0,  1,  7, .16]
  ];
  const scene = {light:[0,0,0], flight:0, drift:0, gaze:0, motes:0, depth:0, reveal:0, moonOffset:0};
  const pose = Array(9).fill(0);
  let heights=[], targetY=0;
  const smooth = x => x*x*(3-2*x);

  function measure() {
    const end=max(1,document.documentElement.scrollHeight-innerHeight);
    const inset=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0;
    heights=stops.map(([id],i)=>{
      // A standalone project has a continuous stack of images instead of sections.
      if(projectPage)return end*i/(stops.length-1);
      if(!i)return 0;
      if(i===stops.length-1)return end;
      const section=document.getElementById(id);
      return min(end,section ? section.getBoundingClientRect().top+scrollY-inset : end);
    });
    targetY=scrollY;
    // Below the mobile cover only the thin outer margins remain visible.
    // Continue the same light along them without animating offscreen canvas.
    if(!projectPage && !flanked && !reduced.matches) {
      const bands=stops.map((stop,i)=>{
        const color=stop.slice(1,4).map((v,j)=>round(v*.33)+[1,2,9][j]);
        return 'rgb('+color.join(' ')+') '+round(heights[i]+innerHeight*.54)+'px';
      });
      document.body.style.setProperty('--shore','linear-gradient('+bands.join(',')+')');
    } else document.body.style.removeProperty('--shore');
  }
  function advance(dt, instant=false) {
    // Limits are in native pixels per second, independent of the input
    // device and scroll distance. Ease the last few pixels into position.
    // A short second ease also softens the start of a flick or a reversal.
    const approach=1-exp(-2.55*dt), ease=1-exp(-6*dt);
    const follow=(j,from,to,limit)=>{
      if(instant) {
        pose[j]=to;
        return to;
      }
      const step=limit*dt;
      pose[j]+=clamp((to-pose[j])*approach,-step,step);
      return from+clamp((pose[j]-from)*ease,-step,step);
    };
    const y=reduced.matches ? 0 : targetY;
    let segment=0;
    while(segment<heights.length-2 && y>=heights[segment+1])segment++;
    // On phones the pond is part of the cover and leaves the viewport.
    // Let the visit to the first two pools happen while it is still visible.
    const at=flanked ? segment+clamp((y-heights[segment])/max(1,heights[segment+1]-heights[segment]))
                     : 2*clamp(y/(canvas.clientHeight*.78));
    const i=min(stops.length-2,floor(at)),a=stops[i],b=stops[i+1];
    const w=smooth(at-i);
    const blend=(from,j,limit)=>follow(j,from,a[j]+(b[j]-a[j])*w,limit);
    for(let j=0;j<3;j++)scene.light[j]=blend(scene.light[j],j+1,7);
    scene.flight=blend(scene.flight,4,17);
    scene.drift=blend(scene.drift,5,9);
    scene.gaze=blend(scene.gaze,6,4.6);
    scene.motes=blend(scene.motes,7,.21);
    scene.depth=follow(8,scene.depth,at/(stops.length-1),.32);
    // Brighten with reading progress, independently of the animal motion.
    // On narrow screens the panorama leaves with the cover.
    const progress=flanked ? at/(stops.length-1) : clamp(y/(canvas.clientHeight*.36));
    const target=progress+.62*progress*(1-progress)**2+.34*progress*(1-progress);
    scene.reveal=instant ? target : scene.reveal+(target-scene.reveal)*(1-exp(-3.7*dt));
    // A sudden scroll reversal must not sweep the moon through the insect
    // or force it to jerk out of the way. Both share this speed-limited arc.
    const {horizon,moonY,radius}=distanceView;
    const offset=(1-scene.reveal)*min(radius*3.25,horizon-moonY+3);
    scene.moonOffset=instant ? offset : scene.moonOffset+clamp(offset-scene.moonOffset,-22*dt,22*dt);
  }

  function rng() {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed / 4294967296;
  }
  const int = (lo,hi) => lo + floor(rng()*(hi-lo+1));
  const pick = a => a[floor(rng()*a.length)];

  function layer(dynamic=false) {
    const surface = document.createElement('canvas');
    surface.width=W;
    surface.height=H;
    return surface.getContext('2d',{willReadFrequently:dynamic});
  }
  function box(c,ink,x,y,w=1,h=1) {
    c.fillStyle=ink;
    c.fillRect(round(x),round(y),round(w),round(h));
  }
  function line(c,ink,x,y,u,v) {
    const n=max(1,round(max(abs(u-x),abs(v-y))));
    for(let i=0;i<=n;i++)box(c,ink,x+(u-x)*i/n,y+(v-y)*i/n);
  }
  function path(c,ink,points) {
    for(let i=2;i<points.length;i+=2)line(c,ink,points[i-2],points[i-1],points[i],points[i+1]);
  }
  // All edges, including sloping feather groups, stay on the same pixel grid.
  function shape(c,ink,points) {
    const ys=points.filter((_,i)=>i%2);
    for(let y=min(...ys);y<max(...ys);y++) {
      const cuts=[];
      for(let i=0,j=points.length-2;i<points.length;j=i,i+=2) {
        const ay=points[j+1],by=points[i+1];
        if((ay>y)===(by>y))continue;
        cuts.push(round(points[j]+(points[i]-points[j])*(y-ay)/(by-ay)));
      }
      cuts.sort((a,b)=>a-b);
      for(let i=0;i<cuts.length;i+=2)box(c,ink,cuts[i],y,max(1,cuts[i+1]-cuts[i]+1));
    }
  }
  function halo(c,x,y,radius,ink) {
    const light=c.createRadialGradient(x,y,0,x,y,radius);
    light.addColorStop(0,ink);
    light.addColorStop(1,ink.slice(0,7)+'00');
    box(c,light,x-radius,y-radius,radius*2,radius*2);
  }
  function sprite(c,x,y,rows,palette) {
    rows.forEach((row,i)=>{
      for(let j=0;j<row.length;j++)if(palette[row[j]])box(c,palette[row[j]],x+j,y+i);
    });
  }

  // The colour of the far wall is defined in pool space. A few broken bands
  // of cold light remain visible behind the silhouettes close to the water.
  function atmosphere(c) {
    const img=c.createImageData(W,water), data=img.data;
    const dither=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
    for(let y=0;y<water;y++) {
      const h=y/water;
      for(let x=0;x<W;x++) {
        const u=x/W, idx=(y*W+x)*4;
        const pool=flanked ? margin*.58/W : .29;
        const dx=(min(u,1-u)-pool)/(pool*.9);
        const falloff=max(0,1-dx*dx);
        const air=falloff*max(0,1-((h-.87)/.33)**2)**2;
        const threshold=dither[(x%4)+4*(y%4)]/16;
        const shade=floor((h**5*3.2+air*4.4)+threshold);
        data[idx]=floor(shade*.55);
        data[idx+1]=floor(shade*2.5);
        data[idx+2]=4+shade*6;
        data[idx+3]=255;
      }
    }
    c.putImageData(img,0,0);
  }

  // Build the view through the cave only on resize. Keep its random stream
  // separate so the foreground always has the same plants and motes.
  function valley() {
    const horizon=flanked ? round(water*.49) : water-58;
    const span=flanked ? margin : round(W/2);
    const radius=flanked ? clamp(round(span*.147),10,16) : 9;
    const moonX=flanked ? W-round(span*.48) : round(W*.826);
    const moonY=horizon-round(min(29,radius*2.65));
    const towerX=flanked ? round(span*.71) : round(W*.16);
    const towerY=flanked ? min(horizon+1,water-85) : horizon+1;
    const haze=layer(), moon=layer(), hills=layer(), wood=layer(), view=layer();
    const previous=seed;
    seed=851;
    // Quantised bands of mist with a fine ordered dither between shades.
    const tones=['#01020a','#03061a','#060e28','#0b1937','#10244a',
      '#183159','#23456e','#315d81','#467990','#659199'];
    const matrix=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
    const extent=flanked ? span+2 : W;
    for(let u=0;u<extent;u++) {
      const edge=flanked ? clamp(u/(span*.86)) : 1;
      const depth=.72+.28*edge;
      for(let y=0;y<horizon+25;y++) {
        const a=clamp(1-(horizon+6-y)/(flanked ? 66 : 47));
        const d=matrix[(u%4)+4*(y%4)]/16;
        const ink=tones[floor(9*a*a*depth+d)];
        box(haze,ink,u,y);
        if(flanked)box(haze,ink,W-1-u,y);
      }
    }
    // Keep pinpricks of starlight out of the architecture and lunar path.
    for(let j=0;j<round(W*.12);j++) {
      const x=int(4,W-5),y=int(5,horizon-15);
      if(abs(x-moonX)<radius+6 && y>moonY-radius-6)continue;
      if(abs(x-towerX)<11 && y>towerY-38)continue;
      box(haze,pick(['#0e1d35','#152947','#244060']),x,y);
    }

    halo(haze,towerX,towerY-18,35,'#5389bb4d');
    // Draw the disc one horizontal pixel run at a time.
    halo(moon,moonX,moonY,4.1*radius,'#88b2ee35');
    halo(moon,moonX,moonY,2.2*radius,'#f8d99940');
    for(let j=-radius;j<=radius;j++) {
      const half=round(Math.sqrt((radius+.12)**2-j*j));
      const tone=j<0 ? '#e5d6ad' : j<radius*.55 ? '#d9c59d' : '#bea991';
      box(moon,tone,moonX-half,moonY+j,2*half+1);
    }
    // Cloud edges step down in connected runs, clear of the disc's centre.
    for(const [x,y,w] of [[moonX-radius-16,moonY+round(radius*.59),18],
                          [moonX+radius-3,moonY+round(radius*.85),20],
                          [towerX-31,towerY-14,19]]) {
      box(hills,'#364e706b',x,y,w,2);
      box(hills,'#4f688866',x+4,y-1,round(w*.6));
      box(hills,'#597ba067',x+7,y-2,round(w*.28));
    }
    // Two ridgelines, a silhouette of the old bridge, and a close treeline.
    function range(points,ink,lit) {
      let prev=0;
      for(let j=1;j<points.length;j++) {
        const [a,base]=points[j-1], [b,peak]=points[j];
        const start=round(W*a),end=round(W*b);
        for(let x=start;x<end;x++) {
          const y=horizon+round(base+(peak-base)*(x-start)/max(1,end-start)+.7*sin(x*.57));
          box(hills,ink,x,y,1,water-y);
          if(lit && (x<moonX ? peak>base : peak<base)) {
            box(hills,lit,x,y,1,1+abs(y-prev)%3);
          }
          prev=y;
        }
      }
    }
    range([[0,-18],[.08,-4],[.13,-15],[.19,2],[.23,-6],[.35,1],[.46,-11],
      [.58,-3],[.73,-12],[.8,1],[.85,-7],[.9,2],[.968,-16],[1,-5]],
      '#1e395f','#385676');
    range([[0,12],[.05,3],[.12,12],[.22,4],[.4,15],[.7,7],[.81,13],
      [.88,5],[.946,12],[1,1]],'#122948');
    function pine(c,x,y,h,ink) {
      box(c,ink,x,y-h,1,h);
      for(let k=2;k<h-1;k++) {
        const r=round(k*.19+(k%4)*.24);
        box(c,ink,x-r,y-h+k,2*r+1);
        if(k%4===3)box(c,ink,x-r-1,y-h+k+1,2*r+3);
      }
    }
    for(let x=0;x<W;x+=int(2,5)) {
      const y=horizon+21+round(4*sin(x*.12)+3*sin(x*.23));
      box(hills,'#0b1d39',x,y,6,water-y);
      pine(hills,x,y+1,int(4,12),'#0b1d39');
    }

    // Small stone bell tower and the open arches carrying its approach.
    halo(hills,towerX-26,towerY+10,23,'#517f9759');
    const wall='#070e23', rim='#2c4565';
    // Each bay has a round intrados, and the two jambs share a pier.
    for(let x=towerX-7;x>-14;x-=16) {
      for(let j=0;j<16;j++) {
        const dx=abs(j-8);
        const h=dx>=7 ? water-towerY : 11-round(Math.sqrt(49-dx*dx));
        box(wood,wall,x-j,towerY,1,h);
        if(dx<7)box(wood,'#12223f',x-j,towerY+h-2,1,2);
      }
      box(wood,'#142742',x-1,towerY+2,1,water-towerY-2);
      box(wood,rim,x-15,towerY,16);
    }
    // Centre the cap, chamber, window and sill on one column.
    box(wood,wall,towerX-5,towerY-18,11,30);
    box(wood,'#162844',towerX+4,towerY-16,1,11);
    box(wood,wall,towerX-7,towerY-18,15,2);
    box(wood,rim,towerX-6,towerY-16,13);
    const roof=[0,0,1,1,2,3,4,5,7];
    roof.forEach((dx,j)=>{
      box(wood,wall,towerX-dx,towerY-27+j,2*dx+1);
      box(wood,rim,towerX+dx,towerY-27+j);
    });
    box(wood,wall,towerX,towerY-31,1,6);
    box(wood,'#516585',towerX,towerY-31,1,2);
    box(wood,'#050c22',towerX-3,towerY-13,7,8);
    box(wood,'#0a142c',towerX-7,towerY-5,15,7);
    box(wood,rim,towerX-7,towerY-5,15);
    for(let x=0;x<W;x++) {
      const bluff=clamp((24-abs(x-towerX))/18);
      const y=horizon+30-round((horizon+27-towerY)*bluff+2*sin(x*.09)+int(0,2));
      box(wood,'#07142a',x,y,1,water-y);
      if(x%4===0 && abs(x-towerX)>12)pine(wood,x,y+3,int(5,13),'#07142a');
    }
    // Loose silhouettes at the sides frame the open water.
    for(const s of [1,-1]) {
      for(let i=0;i<span*.52;i+=int(3,7)) {
        const x=s===1 ? i : W-1-i;
        const y=horizon+43;
        pine(wood,x,y,int(13,29)+round(17*(1-i/(span*.52))),'#030b1a');
      }
    }
    // Fade the tree bases into shadow before the foreground takes over,
    // including on portrait tablets where the shore is much farther down.
    const shade=wood.createLinearGradient(0,horizon+23,0,horizon+43);
    shade.addColorStop(0,'#02040e00');
    shade.addColorStop(1,'#02040e');
    box(wood,shade,0,horizon+23,W,water-horizon-23);
    if(flanked) {
      // In shallow viewports, let the foot of the viaduct recede into
      // the forest before a rising crest can touch one of its piers.
      const end=water-67;
      if(end<horizon+43) {
        const start=max(towerY+9,end-18);
        // Break up the horizontal edge of the haze with a low tree line.
        for(let x=3;x<span;x+=int(3,6)) {
          const height=min(end-towerY-7,int(5,12)+round(2*sin(x*.17)));
          pine(wood,x,end,height,'#050d20');
        }
        const shadow=wood.createLinearGradient(0,start,0,end);
        shadow.addColorStop(0,'#02040e00');
        shadow.addColorStop(1,'#02040e');
        box(wood,shadow,0,start,span+2,water-start);
      }
    }
    seed=previous;
    return {haze,moon,hills,wood,view,towerX,towerY,moonX,moonY,radius,horizon,level:-1};
  }

  function revealValley(c) {
    const v=distanceView;
    const p=scene.reveal;
    if(p<.002)return;
    // Only rebuild the composite when a pixel offset or light level changes.
    const level=round(p*180);
    const offset=round(scene.moonOffset);
    if(level!==v.level || v.offset!==offset) {
      v.level=level;
      v.offset=offset;
      const b=v.view;
      b.clearRect(0,0,W,H);
      b.drawImage(v.haze.canvas,0,0);
      b.globalAlpha=.38+.62*smooth(clamp((p-.1)/.8));
      b.drawImage(v.moon.canvas,0,offset);
      b.globalAlpha=1;
      b.drawImage(v.hills.canvas,0,round(5*(1-p)));
      const shift=round(11*(1-p));
      b.drawImage(v.wood.canvas,0,shift);
      const glow=smooth(clamp((p-.27)/.67));
      for(const dx of [-2,0,2]) {
        const x=v.towerX+dx,y=v.towerY-12+shift;
        b.globalAlpha=glow;
        box(b,'#edb578',x,y,1,5);
        box(b,'#ffe0a4',x,y+1,1,2);
      }
      halo(b,v.towerX,v.towerY-10+shift,11,'#ffc76a33');
      b.globalAlpha=1;
    }
    c.globalAlpha=p;
    c.drawImage(v.view.canvas,0,0);
    c.globalAlpha=1;
  }

  // A few close, dithered shades at the waterline leave the ceiling black.
  // Move the three depth planes at different rates, on whole pixels.
  function backdrop(c,t) {
    c.drawImage(sky.canvas,0,0);
    revealValley(c);
    const rise=round(8*scene.depth);
    c.drawImage(ridges.canvas,0,-rise);
    if(rise)c.drawImage(ridges.canvas,0,water-1,W,1,0,water-rise,W,rise);
    c.save();
    c.translate(0,-round(17*scene.depth));
    c.drawImage(canopy.canvas,0,0);
    hanging(c,t);
    c.restore();
  }

  function farWall(c) {
    // Distant eroded ridges. Their grid gets finer with distance.
    for(const [depth,ink] of [[1,'#070f27'],[.7,'#050b1b'],[.35,'#020615']]) {
      let k=0;
      for(let x=0;x<W;x+=2) {
        const u=x/W, edge=abs(u*2-1);
        k=clamp(k+int(-3,3),-8,9);
        const h=round((H*.045+H*.15*edge**2+9*sin(18*u+depth*7)+k)*depth);
        if(h>0)box(c,ink,x,water-h,2,h);
      }
    }
    for(const side of [1,-1]) {
      c.save();
      c.translate(side===1?0:W,0);
      c.scale(side,1);
      const end=round(W*(side===1 ? .21 : .27));
      for(let i=0;i<2;i++){
        const ink=i?'#02040e':'#04091a';
        const limit=end-round(end*i*.34);
        let n=0;
        for(let x=0;x<limit;x+=3) {
          const u=x/limit;
          n=clamp(n+int(-3,3),-8,8);
          const ht=round(H*(.04+.38*(1-u)**1.6))+n;
          box(c,ink,x,water-ht,3,ht);
        }
      }
      c.restore();
    }
  }

  // Work in distance from the bank. Mirror the entire run, including its
  // thickness, so the underside and mineral highlights share a silhouette.
  function overhang(c,side) {
    const left=side===1;
    const span=flanked?margin:round(W/2);
    const extent=round(span*(flanked?1:.47));
    const tip=round(min(H*.16,span*.49));
    const xAt=x=>left ? x : W-1-x;
    const roots=[];
    c.save();
    c.translate(left?0:W,0);
    c.scale(side,1);
    let prev=tip;
    for(let x=0;x<extent;) {
      const step=min(int(4,9),extent-x), t=x/extent;
      const y=round(tip*(1-t)**1.45+int(0,2));
      box(c,'#010207',x,0,step,y);
      box(c,'#030713',x,y,step,3);
      if(y<prev)box(c,'#071126',x,y,1,prev-y);
      const tail=round((1-t)*int(3,16));
      const width=max(1,step-2);
      box(c,'#030713',x,y,width,tail);
      if(tail>6 && width>=3) {
        box(c,'#08132b',x+width-1,y+2,1,tail-2);
        box(c,'#030713',x+1,y+tail,width-2,2);
      }
      for(let u=x;u<x+step;u++) roots[u]=y;
      x+=step;
      prev=y;
    }
    c.restore();
    // Stagger the tips. Avoid overlapping tendrils or floating sections
    // when a group crosses the lip of a different rock.
    const groups=flanked ? (left ? [[.11,.39],[.43,.29],[.83,.16]]
                                : [[.11,.37],[.37,.24],[.78,.21]])
                         : [[.055,.33],[.22,.19]];
    let lastX=-6;
    for(const [pos,low] of groups) {
      const count=compact?3:clamp(round(span*.05),3,6);
      let u=max(lastX+6,round(pos*span));
      for(let i=0;i<count;i++,u+=int(4,6)) {
        if(u>=extent-2)break;
        const from=roots[u]+1;
        let end=round(min(H,285)*low*[.76,1,.64,.9,.72,.81][i]);
        if(!flanked && u>W*.062)end=min(end,round(H*.16));
        if(end<from+6)continue;
        const x=xAt(u), {moonX,moonY,radius,towerX,towerY}=distanceView;
        let lift=0;
        if(flanked && abs(x-moonX)<radius+5)lift=max(0,end-moonY+radius+4);
        if(flanked && abs(x-towerX)<12)lift=max(0,end-towerY+33);
        vines.push({x,from,to:end,lift,phase:rng()*2*PI,bright:i===1 || i===3});
        lastX=u;
      }
    }
  }

  function hanging(c,t) {
    for(const v of vines) {
      const end=v.to-round(v.lift*smooth(clamp(scene.reveal/.7)));
      const len=end-v.from;
      if(len<3)continue;
      const shift=sin(t*.38+v.phase)*1.1;
      const tone=v.bright?'#0d3645':'#091e34';
      const gleam=scene.flight/61*len;
      let x=v.x;
      for(let i=0;i<len;i++) {
        const u=i/len, y=i+v.from, remaining=len-i;
        const next=v.x+round(shift*u*u+.32*sin(v.phase+i*.15));
        const lit=clamp(1-abs(remaining-gleam)/13)*min(1,gleam/6);
        const shade=u<.23?'#071526':lit>.8?'#216b76':lit>.38?'#154d60':tone;
        box(c,shade,min(x,next),y,abs(next-x)+1);
        x=next;
        if(remaining%8===0 && u>.27) {
          const s=remaining%16===0 ? -1 : 1;
          box(c,shade,x+s,y-1,1,2);
          if(v.bright)box(c,lit>.55?'#54aca9':'#1d5966',x,y,1,2);
        }
      }
      if(v.bright && len>=10) {
        box(c,'#195364',x,end-1,1,2);
        box(c,sin(t*1.2+v.phase)>.2?'#52b7b2':'#2c828b',x,end+1,1,2);
      }
    }
  }

  function reed(c,x,y,d,h,lit) {
    const curve=round(h*.48)*d;
    const dark=lit?'#103647':'#0b2038';
    const aqua=lit?'#1f5e6a':'#13344e';
    const tip=lit?'#469186':'#1a5266';
    const stem=(offset,k,ink)=>{
      let lastX=x,lastY=y;
      for(let i=1;i<=h;i++) {
        const t=i/h;
        const dx=x+round(curve*k*t**2+offset*t), dy=y-round(h*(2*t-t*t)*abs(k));
        line(c,ink,lastX,lastY,dx,dy);
        lastX=dx; lastY=dy;
      }
      box(c,tip,lastX,lastY,1,2);
    };
    stem(-d,1,dark);
    stem(-3*d,-.7,aqua);
    stem(3*d,.52,aqua);
    if(lit) {
      box(c,'#338583',x,y-4,1,4);
      box(c,'#479e93',x+curve-d,y-h,2);
    }
  }
  function ledge(c,side) {
    const left=side===1;
    c.save();
    c.translate(left?0:W,water);
    c.scale(side,1);
    const span=flanked ? round(margin*(left ? .22 : .37)) : round(W*(left ? .095 : .17));
    const height=min(H,240);
    const lip=round(height*(left ? .025 : .035));
    const top=round(height*(left ? .133 : .177));
    const steps=left ? [[.34,1],[.56,.44],[.82,.12],[1,0]] : [[.34,1],[.48,.82],[.72,.44],[.82,.08],[1,0]];
    let x=0;
    for(const [u,h] of steps) {
      const end=round(span*u), y=-lip-round((top-lip)*h);
      if(end<=x)continue;
      // The seam turns down the face to meet the next shelf. Keep moss
      // on the flat tops, so a narrow step cannot leave a hanging dot.
      box(c,'#01030a',x,y,end-x,-y);
      box(c,'#050b17',max(x,end-3),y,min(end-x,3),-y);
      box(c,'#0b162e',end-1,y,1,-y);
      box(c,'#122a47',x,y,end-x);
      box(c,'#0b162e',x,y+1,end-x,2);
      for(let j=x+1;j+2<end;j+=4) {
        const moss=int(0,2);
        box(c,pick(['#0c2d3e','#0c4047','#0b2237']),j,y-moss,3,moss+1);
        if(moss>0)box(c,'#1b5758',j,y-moss,2);
      }
      if(end-x>12)reed(c,end-6,y,1,int(8,14),false);
      x=end;
    }
    if(!left) {
      const ledgeY=-lip-round((top-lip)*.44);
      reed(c,round(span*.61),ledgeY,-1,compact?9:12,true);
      reed(c,span-4,-lip,1,9,false);
    }
    c.restore();
  }

  // A shallow bank behind the animals, plus a much darker fringe in front
  // of the wing tips and feet. Each blade occupies the same grid as the bird.
  function sedge(c, x, base, h, side, front) {
    const inks=front ? ['#020718','#091932','#132a43','#1f5060']
                     : ['#050d20','#09152c','#0b1e37','#102948'];
    // Blades taper away from a common foot. Even the shortest side
    // shoots always rise above the bank, never down into the reflection.
    for(let i=-2;i<=2;i++) {
      const root=x+i, lean=side*(2+i*3);
      const length=max(3,h-int(0,3)-i*i);
      let prev=root;
      for(let j=0;j<length;j++) {
        const u=(j+1)/length;
        const dx=root+round(lean*u*u*u);
        const ink=u>.86?inks[i%2===0?3:2]:inks[1];
        if(u<.62)box(c,inks[0],dx-side,base-j);
        box(c,ink,min(dx,prev),base-j,abs(dx-prev)+1);
        prev=dx;
      }
    }
  }
  function shallows() {
    const edge=flanked ? margin : round(W*.46);
    for(const side of [1,-1]) {
      for(const [at,h] of [[.18,16],[.29,22],[.6,15],[.72,9],[.93,17]]) {
        const x=round(at*edge);
        sedge(bank,side===1?x:W-x,water-2,h,side,false);
      }
    }
    sedge(reeds,birdX-20,water-1,13,-1,true);
    sedge(reeds,birdX-13,water-1,8,-1,true);
    const outerPad=flowers.at(-1);
    sedge(reeds,outerPad.x+16,water-1,18,-1,true);
    if(flanked) {
      reed(reeds,birdX+25,water-1,-1,10,false);
      reed(reeds,flowers[0].x-19,water-1,1,10,false);
    }
    // Light is anchored to the pool, not the moving animal sprites.
    // Ripples and the screen-space shimmer both use this same falloff.
    poolLight=layer();
    const tile=poolLight.createImageData(W,water);
    for(let y=max(0,water-88);y<water;y++) {
      const h=water-y;
      for(let x=0;x<W;x++) {
        const left=x<W/2;
        const d=x-(left?birdX+6:pondX-6);
        if(abs(d)>54)continue;
        const band=.74+.09*sin(x*.47+h*.16)+.06*cos(x*.21);
        const col=max(0,1-(d/54)**2);
        const glow=band*col**2*(1-h/88)**2;
        const i=4*(y*W+x);
        tile.data[i]=glow*(left?6:25);
        tile.data[i+1]=glow*(left?38:18);
        tile.data[i+2]=glow*62;
        tile.data[i+3]=255;
      }
    }
    poolLight.putImageData(tile,0,0);
  }

  // One shore bird. Legs, flight feathers, neck and crest have their own
  // silhouettes. Only the head and the upper neck move as it watches a mote.
  function heron(c,t) {
    c.save();
    c.translate(birdX,water-1);
    const dark='#081028', shadow='#101e40', blue='#172f59', skyBlue='#234271';
    const ice='#325a83', white='#4b7b97';
    const gaze=scene.gaze;
    const bend=round(1.2*sin(t*.66)+.5*sin(t*1.46)+mouse.lookX+gaze*.54);
    const nod=round(1.05*cos(t*.66)+.65*sin(t*.92)+mouse.lookY+gaze);
    const top=-55+nod;
    // Keep both feet in the first water row. The rear hock leans back.
    path(c,'#1c3b55',[-4,-21,-4,-13,-6,-4,-6,1]);
    path(c,'#295069',[3,-21,4,-13,3,-5,3,1]);
    box(c,'#386783',4,-14,1,2);
    box(c,'#1c3b55',-5,-13,2);
    // Taper the folded primaries. Each step of the leading edge meets
    // the next feather instead of ending in individual bright pixels.
    shape(c,dark,[-22,-15,-16,-24,-8,-30,1,-32,9,-36,12,-33,11,-25,
      8,-21,3,-18,-4,-18,-11,-20]);
    shape(c,blue,[-21,-16,-15,-24,-9,-30,-3,-32,4,-33,10,-36,12,-32,
      11,-26,8,-22,4,-19,-3,-19,-11,-21]);
    shape(c,skyBlue,[-17,-22,-13,-27,-7,-31,-2,-32,5,-33,9,-35,10,-29,
      6,-23,1,-21,-5,-22,-8,-25]);
    shape(c,shadow,[-22,-15,-15,-23,-10,-27,-5,-29,2,-30,4,-28,
      2,-24,-3,-21,-10,-20]);
    shape(c,blue,[-17,-21,-12,-26,-7,-29,-1,-30,2,-29,-3,-26,-9,-25]);
    path(c,'#274971',[-15,-24,-10,-28,-5,-30,0,-31]);
    path(c,'#203b64',[-19,-18,-13,-22,-8,-24,-5,-24]);
    path(c,'#1a355a',[-18,-17,-11,-20,-6,-21,-3,-23]);
    path(c,'#2b506e',[-9,-20,-5,-19,2,-19,7,-21]);
    path(c,ice,[7,-21,10,-25,11,-29]);
    // Interpolate continuous edges, then snap once per scanline.
    // The upper end follows the skull, the lower end stays on the breast.
    const length=-top-26;
    const edges=u=>{
      const ease=smooth(u);
      const neck=13+bend+(8-13-bend)*ease
        -7*sin(PI*u*1.93)*sin(PI*(.17+.83*u))*(1-u*.42)
        -gaze*.34*sin(PI*u)*(1-smooth(clamp((u-.55)/.4)));
      const width=4.6+2.4*(1-smooth(clamp(u*3)))+4.4*smooth(clamp((u-.50)*2));
      return [round(neck-width/2),round(neck+width/2)];
    };
    // Reject one-row notches caused by rounding at the two bends.
    const median=(a,b,c)=>clamp(b,min(a,c),max(a,c));
    let prev=edges(0), row=prev;
    for(let j=0;j<=length;j++) {
      const u=j/length, y=top+j;
      const next=edges(min(1,(j+1)/length));
      const l=median(prev[0],row[0],next[0]), r=median(prev[1],row[1],next[1]);
      prev=row;
      row=next;
      box(c,blue,l,y,r-l+1);
      box(c,skyBlue,l+1,y,r-l);
      box(c,ice,r-1,y,2);
      if(u>.36 && u<.83)box(c,white,r,y);
    }
    // A short tapered breast joins the last neck row to the belly.
    shape(c,skyBlue,[5,-28,11,-27,9,-24,6,-22,3,-22]);
    path(c,ice,[12,-26,10,-23,7,-21,5,-20]);
    c.translate(bend,top);
    path(c,skyBlue,[-7,2,-3,0,2,-1,9,-1]);
    path(c,blue,[-5,5,0,2,6,1,10,0]);
    shape(c,skyBlue,[5,2,8,-2,12,-4,16,-4,20,-1,21,2,16,4,10,4]);
    shape(c,ice,[7,0,11,-3,13,-4,16,-4,20,-1,19,1,12,0]);
    path(c,shadow,[5,1,10,0,15,0,19,1]);
    box(c,dark,14,-1,4,3);
    if(t%6.6<6.43)box(c,'#e0bf78',15,0,2);
    // The upper and lower mandibular edges taper to the same tip, even
    // when looking upward. Leave a clear gap before the guiding light.
    const beak=clamp(5+round(mouse.lookY+gaze*.64),0,10);
    const reach=flanked ? min(35,margin-birdX-bend-10) : 35;
    for(let i=19;i<=reach;i++){
      const u=(i-19)/(reach-19);
      const y=round(beak*u), bottom=round(beak*u+3*(1-u));
      box(c,'#273c5c',i,y,1,1+bottom-y);
      box(c,'#486b87',i,y);
    }
    box(c,'#385572',18,1,3);
    const lightX=reach+5+round(1.2*sin(t*.7));
    const lightY=beak+round(1.6*cos(t*1.2)+gaze*.22);
    mote(c,lightX,lightY,true,.98+.05*sin(t*2));
    c.restore();
  }

  // Fly along a shallow arc above the lilies. Use actual displacement, never
  // wheel speed, to steer. A dead zone lets it hover without changing sides.
  const fly={x:0,y:0,turn:-1,facing:-1,tilt:0};
  function steer(t,dt) {
    const travel=flanked ? 1 : .64;
    const lift=travel*scene.flight;
    const {moonX,moonY,radius}=distanceView;
    const left=flanked ? W-margin+16 : 16;
    const sway=sin(.88*t);
    const route=pondX+travel*scene.drift-8*sway+2*sin(.11*lift);
    const altitude=water-33-lift;
    // Lead into a left bank before the wings reach the disc. Tall layouts
    // where the moon is already far above the pond keep the original arc.
    const bend=smooth(clamp((lift-13)/36))*smooth(clamp((moonY+radius+55-altitude)/32));
    const turnX=max(left+5,min(pondX,moonX-radius-11))-5*sway;
    const x=clamp(route+(turnX-route)*bend,left,W-17);
    // A tangent parabola stays outside the circle without a sharp corner
    // at either side. Leave space for the upstroke and the hover cycle.
    const clearance=radius+21;
    // Track the actual disc even on ultrawide screens, where the radius
    // grows faster than the height of the background hills.
    const floorY=min(water-28,moonY+scene.moonOffset+clearance-(x-moonX)**2/(2*clearance));
    const gap=floorY-altitude;
    const detour=max(0,gap)+max(0,8-abs(gap))**2/32;
    const bob=2.6*sin(1.63*t)+1.4*cos(.82*t);
    const y=altitude+detour+bob;
    if(dt>0) {
      const vx=(x-fly.x)/dt, vy=(y-fly.y)/dt;
      if(abs(vx)>1.3)fly.facing=Math.sign(vx);
      fly.turn+=clamp(fly.facing-fly.turn,-3.2*dt,3.2*dt);
      fly.tilt+=(clamp(-vy/46,-.24,.39)-fly.tilt)*(1-exp(-5*dt));
    } else {
      fly.turn=fly.facing=cos(.88*t)>0 ? -1 : 1;
      fly.tilt=0;
    }
    fly.x=x;
    fly.y=y;
  }

  function firefly(c,t) {
    c.save();
    c.translate(round(fly.x),round(fly.y));
    // Foreshorten the body during a bank, passing through a three-quarter
    // view. The head moves in front of the abdomen as the insect turns.
    const side=sin(fly.turn*PI/2), front=cos(fly.turn*PI/2);
    const head=round(4*side), nose=-round(fly.tilt*4);
    const tail=round(-6*side), drop=round(1+5*fly.tilt+front*3);
    const pulse=.5+.5*sin(t*2.3-.6);
    const phase=16*t+.7*sin(t*2.5);
    halo(c,tail,drop,16+3*pulse,'#f6b64821');
    halo(c,tail,drop,7+2*pulse,'#ffb53f36');
    // Both thin wings hinge at the thorax. The far wing is shorter and
    // darker, with a small phase offset and a slower upstroke.
    function wing(near) {
      const a=phase+(near ? 0 : .32);
      const stroke=.5+.5*sin(a+.19*sin(a));
      const reach=near ? 11 : 8;
      const dx=reach*(-side*(.94-.53*stroke)+(near ? 1 : -1)*front*.92);
      const dy=-reach*(.22+.61*stroke)-(near ? 1 : 4-3*front);
      // Measure width perpendicular to the spar, even as it crosses vertical.
      const length=Math.hypot(dx,dy);
      const point=(u,v)=>[round(dx*u-v*dy/length),round(dy*u+v*dx/length)-1];
      const w=near ? 1.9 : 1.5;
      shape(c,near ? '#477f94' : '#314e71',[
        ...point(0,0),...point(.56,-w),...point(.9,-1),...point(1,0),
        ...point(.9,1),...point(.56,w)
      ]);
      const rim=dx>0 ? -1 : 1;
      line(c,near ? '#8bc8ca' : '#55849b',...point(.92,rim),...point(.49,rim));
    }
    wing(false);
    // Symmetric stepped lantern stays visibly attached during a turn.
    box(c,'#bf7e41',tail-3,drop-1,7,3);
    box(c,'#d89c47',tail-2,drop-2,5,5);
    box(c,'#eabd63',tail-1,drop-3,3,7);
    c.globalAlpha=.38+.62*pulse;
    box(c,'#ffe49a',tail-2,drop-1,5,3);
    box(c,'#fff3bc',tail-1,drop-2,3,4);
    c.globalAlpha=1;
    box(c,'#29385b',-3,-2,7,5);
    box(c,'#3c5978',-2,-3,5,2);
    box(c,'#111f39',head-3,nose-1,7,4);
    box(c,'#273f60',head-2,nose-3,5,5);
    for(const s of [-1,1]) {
      const end=head+round(3*side+2*s);
      line(c,'#527687',head+s,nose-3,end,nose-5);
      if(s*side>-.5)box(c,'#b5e8db',head+s+round(side),nose-1,1,2);
    }
    wing(true);
    c.restore();
  }

  function lily(c,x,y,t,size) {
    const float=round(.54*sin(t*.9+x));
    y+=float;
    const r=size?10:6;
    box(c,'#0d3b55',x-r,y,2*r+1);
    box(c,'#12354d',x-r+2,y+1,2*r-3);
    box(c,'#195963',x-r+2,y-1,2*r-3);
    box(c,'#327c7f',x-r+1,y,round(r*.55));
    box(c,'#0d3b55',x+3,y-1,2);
    const colors={s:'#3b2e5e',p:'#794074',m:'#a85e96',l:'#de96b8',c:'#f9cfa0'};
    if(size) {
      sprite(c,x-7,y-10,[
        '.......l.......','......lml......','..m...mpm...m..','..lmp.mpm.pml..',
        '...mmpmcmpmm...','.l.pmmcccmmp.l.','.lmpppmlmpppml.','..mmmmpppmmmm..',
        '....pspppsp....','......sss......'
      ],colors);
    } else {
      sprite(c,x-3,y-6,['...m...','.p.l.p.','.mmcmm.','mpppppm','.ppmpp.','..sss..'],colors);
    }
  }

  function mote(c,x,y,warm,phase) {
    if(phase<-.6)return;
    x=round(x);y=round(y);
    const core=warm?'#e9be70':'#64afa8', edge=warm?'#83613b':'#2d6876';
    if(phase>.91){
      halo(c,x+.5,y+.5,6,warm?'#ffbb482e':'#3eafbb29');
      box(c,edge,x-1,y,3);
      box(c,edge,x,y-1,1,3);
    }
    box(c,phase>0?core:edge,x,y);
  }

  // The contact footer shares the plants and colours of the banks.
  function drawShorelines() {
    for (const canvas of document.querySelectorAll('[data-shore="end"]')) {
      const c=canvas.getContext('2d');
      const x=66, y=15;
      c.clearRect(0,0,canvas.width,canvas.height);
      halo(c,x,y-2,15,'#9b366c20');
      for (let i=0;i<46;i++) {
        const dx=round(54*sin(i*12.43));
        const dy=(i*7)%9;
        const span=3+(i*17)%13;
        const alpha=(1-dy/10)*(1-abs(dx)/70);
        c.globalAlpha=alpha*.66;
        box(c,i%3 ? '#194969' : '#327c7f',x+dx-8,y+dy,span);
      }
      c.globalAlpha=1;
      mote(c,x-23,8,false,.95);
      mote(c,x+17,4,true,.95);
      lily(c,x,y-2,0,false);
      for(let i=0;i<4;i++){
        c.globalAlpha=.46-i*.09;
        box(c,'#d078ac',x-3+round(3*sin(i*2)),y+2+i*2,7-i);
      }
      c.globalAlpha=1;
    }
  }
  document.addEventListener('portfolio:render',drawShorelines);
  drawShorelines();

  // Apply the same weak bounce to the banks, animals and plants before
  // sampling reflections. Unlit black stone stays black.
  function bounce(data) {
    const [r,g,b]=scene.light;
    if(r+g+b<1)return;
    const amber=r/55;
    for(let y=0;y<water;y++) {
      const amount=.002+.007*(y/water)**3;
      for(let x=0;x<W;x++) {
        if(flanked && x===margin+2)x=W-margin-2;
        const i=(y*W+x)*4;
        const value=data[i+2]-12;
        if(value<2)continue;
        const k=min(90,value)*amount;
        data[i]+=r*k;
        data[i+1]+=g*k;
        data[i+2]+=b*k*.6-value*.35*amber;
      }
    }
  }

  function ripple(x,y) {
    rings.push({x,y,start:time});
    if(rings.length>4)rings.shift();
  }

  // Approximate a surface normal from this frame's blue channel. Only
  // existing, exposed pixels facing the pointer can receive this light.
  function rimLight(data) {
    const radius=32, reach=radius*radius;
    const x0=max(1,mouse.x-radius), x1=min(W-1,mouse.x+radius);
    const y0=max(1,mouse.y-radius), y1=min(water-1,mouse.y+radius);
    const stride=W*4;
    for(let y=y0;y<y1;y++) {
      const dy=mouse.y-y;
      for(let x=x0;x<x1;x++) {
        const dx=mouse.x-x, d2=dx*dx+dy*dy;
        if(d2>=reach)continue;
        const i=(y*W+x)*4+2;
        const base=data[i];
        if(base<21)continue;
        const ex=base-data[i+(dx>0 ? 4 : -4)];
        const ey=base-data[i+(dy>0 ? stride : -stride)];
        const facing=(max(0,ex)*abs(dx)+max(0,ey)*abs(dy))/max(1,abs(dx)+abs(dy));
        if(facing<=7)continue;
        const light=.39*mouse.energy*(1-d2/reach)**2*min(1,facing/44);
        data[i-2]+=light*56;
        data[i-1]+=light*86;
        data[i]+=light*61;
      }
    }
  }

  // Each wave has a fixed spatial frequency. Cache the column components
  // once per resize and evaluate the time-dependent phase once per row.
  let ripples;
  function waveTable(frequency) {
    const s=new Float64Array(W), c=new Float64Array(W);
    for(let x=0;x<W;x++) {
      s[x]=sin(x*frequency);
      c[x]=cos(x*frequency);
    }
    return {s,c};
  }
  function surface(data,t) {
    const [cross,short,long]=ripples;
    const depth=H-water;
    const moonlight=scene.reveal**1.55;
    const {moonX,radius}=distanceView;
    const ageRings=rings.filter(r=>t-r.start<2.8);
    // Read only from rows above the water. Varying the vertical sample as
    // well as the horizontal one breaks the reflected silhouettes into ripples.
    for(let r=0;r<depth;r++) {
      const d=r/depth;
      const a=sin(1.29*r+t*.99)+.7*sin(r*2.97-t*1.03);
      const w=.75+.22*sin(r*3.44+t*1.31);
      const fall=(1-d)**1.35;
      // Short warm highlights ride individual wave crests. Break up the
      // edges more in the foreground and soften both ends of the reflection.
      const width=radius*(.48+.82*d);
      const centre=moonX+(.9+3*d)*a+1.6*sin(.46*r-.63*t);
      const strength=moonlight*smooth(clamp(r/7))*(1-.68*d*d);
      const crest=.44*sin(r*2.41-t*1.26)+.32*cos(r*.87+t*.74);
      const p=r*1.38+t*.96, q=t*.62-r*2.42, l=r*.49+t*.32;
      const cp=cos(p), sp=sin(p), cq=.6*cos(q), sq=.6*sin(q);
      const cl=.5*cos(l), sl=.5*sin(l);
      const k=(.2+.64*fall)*w;
      for(let x=0;x<W;x++) {
        // The opaque desktop frame hides the middle of the water.
        if(flanked && x===margin+2)x=W-margin-2;
        let ring=0;
        for(const pulse of ageRings) {
          const age=t-pulse.start;
          const offset=Math.hypot((x-pulse.x)*.38,r-pulse.y)-age*10;
          if(abs(offset)<3)ring+=cos(offset*1.5)*(1-abs(offset)/3)*max(0,1-age/2.8);
        }
        const curl=cross.s[x]*cp+cross.c[x]*sp+short.c[x]*cq-short.s[x]*sq;
        const wobble=a+curl+ring*2.5;
        const sx=clamp(round(x+wobble*(.37+2.7*d)),0,W-1);
        const sy=water-1-max(0,round(r*1.52+wobble*(1+1.7*d)));
        const from=4*(sy*W+sx), to=4*((water+r)*W+x);
        const flow=.5+long.s[x]*cl+long.c[x]*sl;
        const wave=max(0,wobble-1.91)*.76;
        const glint=(wave*flow+max(0,ring)*.5)*(.38+fall);
        const reflected=max(0,data[from+1]-75)*.24;
        data[to]=2+data[from]*k+glint*(27+scene.light[0]*.52);
        data[to+1]=2+data[from+1]*k+(flow*8+3)*fall+glint*(81+reflected+scene.light[1]*.25);
        data[to+2]=8+data[from+2]*k+(flow*15+5)*fall+glint*(104+reflected);
        if(strength>.001 && abs(x-moonX)<width+14) {
          const dx=abs(x-centre+curl*1.7+ring*2)/width;
          const glimmer=smooth(clamp(.22+crest+.23*curl+.14*flow-.34*dx));
          const streak=strength*clamp(1-dx*dx)*(.08+.92*glimmer);
          data[to]+=streak*183;
          data[to+1]+=streak*151;
          data[to+2]+=streak*88;
        }
        data[to+3]=255;
      }
    }
  }

  // Quantise one quadrant of a flattened ellipse; reflect every run
  // around the same centre. Fade the extremes into the water.
  function ring(c,x,y,age,radius,color) {
    const r=round(radius*(.18+.82*age));
    const h=max(1,round(r*.16));
    const alpha=sin(PI*age)*.43;
    let prev=r;
    for(let dy=0;dy<=h;dy++) {
      const edge=dy===h?0:round(r*Math.sqrt(1-((dy+.5)/h)**2));
      c.globalAlpha=alpha*(.54+.46*dy/h);
      for(let s=dy?-1:1;s<=1;s+=2) {
        const row=y+s*dy;
        if(row<water)continue;
        if(!edge)box(c,color,x-prev,row,2*prev+1);
        else {
          box(c,color,x-prev,row,prev-edge+1);
          box(c,color,x+edge,row,prev-edge+1);
        }
      }
      prev=edge;
    }
    c.globalAlpha=1;
  }

  function paint(t) {
    mouse.energy+=(Number(mouse.active)-mouse.energy)*.18;
    const dx=mouse.x-birdX-15,dy=mouse.y-water+56;
    const proximity=clamp(1-Math.hypot(dx,dy)/87)*mouse.energy;
    mouse.lookX+=(clamp(dx/8,-2.4,2.4)*proximity-mouse.lookX)*.14;
    mouse.lookY+=(clamp(dy/6,-2.6,3.8)*proximity-mouse.lookY)*.14;
    backdrop(frame,t);
    // Ambient specks stay behind the silhouettes. Leave the sky, moon
    // and flight corridor quiet, and fade glints before they appear.
    for (const f of fireflies) {
      const a=t*f.speed+f.phase;
      const x=f.x+3*cos(a), y=f.y-scene.depth*f.speed*10+2*sin(a*1.5);
      const phase=.5+.5*sin(2*a);
      const lunar=Math.hypot(x-distanceView.moonX,y-distanceView.moonY-scene.moonOffset);
      const tower=Math.hypot(x-distanceView.towerX,y-distanceView.towerY+10);
      const bird=Math.hypot(x-birdX,(y-water+27)*1.5);
      const fade=clamp((lunar-distanceView.radius-4)/9)*clamp((tower-15)/8)
        *clamp((Math.hypot(x-fly.x,y-fly.y)-16)/12)*clamp((bird-21)/10)
        *clamp((y-min(285,H)*.36+scene.depth*17)/10);
      if(fade<.02)continue;
      frame.globalAlpha=fade*phase*phase*(.37+scene.motes*.55);
      mote(frame,x,y,f.warm,.97);
    }
    frame.globalAlpha=1;
    frame.drawImage(bank.canvas,0,0);
    heron(frame,t);
    firefly(frame,t);
    for(const bloom of flowers) {
      halo(frame,bloom.x,bloom.y-4,bloom.main?17:10,'#c960a11c');
      lily(frame,bloom.x,bloom.y,t,bloom.main);
    }
    frame.save();
    frame.globalCompositeOperation='lighter';
    frame.globalAlpha=.56+.34*(scene.flight/61)+.055*sin(t*.92);
    frame.drawImage(poolLight.canvas,0,0);
    frame.restore();
    frame.drawImage(reeds.canvas,0,0);
    const pixels=frame.getImageData(0,0,W,H);
    bounce(pixels.data);
    if(mouse.energy>.03)rimLight(pixels.data);
    surface(pixels.data,t);
    frame.putImageData(pixels,0,0);
    // Small elliptical wakes overlap the reflected feet and floating pads.
    ring(frame,birdX,water+1,(t*.26+.22)%1,19,'#64a8c5');
    ring(frame,birdX,water+1,(t*.26+.73)%1,22,'#4488ac');
    for(const bloom of flowers) {
      ring(frame,bloom.x,water+1,(t*.22+.38)%1,bloom.main?24:13,'#508ea8');
    }
    if(hiddenColumns) {
      const scale=canvas.height/H;
      const edge=margin+2;
      for(const x of [0,W-edge]) {
        const dest=x ? x+hiddenColumns : 0;
        output.drawImage(frame.canvas,x,0,edge,H,dest*scale,0,edge*scale,canvas.height);
      }
    } else output.drawImage(frame.canvas,0,0,canvas.width,canvas.height);
    scanlines(pixels.data);
  }

  // A scanline is continuous through adjacent pixels of the same colour.
  // Only darken the two end caps of a bright run, leaving the centre solid.
  function scanlines(data) {
    if(!pixelMask)return;
    output.fillStyle=pixelMask;
    const n=canvas.height/H;
    if(hiddenColumns) {
      const edge=(margin+2)*n;
      output.fillRect(0,0,edge,canvas.height);
      output.fillRect(canvas.width-edge,0,edge,canvas.height);
    } else output.fillRect(0,0,canvas.width,canvas.height);
    if(n===2)return; // A two-pixel cell has no room for extra end caps.
    output.fillStyle='rgba(0,0,6,.42)';
    output.beginPath();
    for(let y=1;y<H-1;y++) {
      const top=y*n;
      for(let x=1;x<W-1;x++) {
        if(flanked && x===margin+2)x=W-margin-2;
        const i=(y*W+x)*4;
        const light=data[i+1]+data[i+2];
        if(light<65)continue;
        const left=(x>W/2 ? x+hiddenColumns : x)*n;
        if(light-data[i-3]-data[i-2]>50) {
          output.rect(left,top,1,1);
          output.rect(left,top+n-1,1,1);
        }
        if(light-data[i+5]-data[i+6]>50) {
          output.rect(left+n-1,top,1,1);
          output.rect(left+n-1,top+n-1,1,1);
        }
      }
    }
    output.fill();
  }

  function displayGrid(pitch) {
    const n=pitch<1.8 ? 1 : clamp(round(pitch),2,6);
    canvas.width=(W+hiddenColumns)*n;
    canvas.height=H*n;
    output.imageSmoothingEnabled=false;
    pixelMask=null;
    if(n===1)return;
    const cell=document.createElement('canvas');
    cell.width=1;
    cell.height=n;
    const pen=cell.getContext('2d');
    pen.fillStyle='rgba(0,0,5,.09)';
    pen.fillRect(0,0,1,1);
    pen.fillStyle=n===2 ? 'rgba(0,0,5,.24)' : 'rgba(0,0,5,.35)';
    pen.fillRect(0,n-1,1,1);
    pixelMask=output.createPattern(cell,'repeat');
  }

  function build() {
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if(!w||!h)return;
    flanked=w>=760;
    compact=!flanked || w/h<1.02;
    // Reserve at least 72 pixel cells in each side margin. Both subjects
    // stay clear of the reading column as its width changes.
    const target=compact ? 282 : 180;
    const scale=max(1,round(h/target));
    H=clamp(round(h/scale),target-12,target+24);
    const sideWidth=(w-channel.offsetWidth)/2;
    if(flanked)H=max(H,round(72*h/sideWidth));
    W=round(w*H/h);
    if(!flanked && W<162) { H=round(162*h/w); W=162; }
    margin=round(sideWidth*W/w);
    // Skip the opaque middle of wide detail pages during pixel processing.
    hiddenColumns=projectPage ? max(0,W-round(margin*4.5)) : 0;
    W-=hiddenColumns;
    ripples=[waveTable(.167),waveTable(.081),waveTable(.033)];
    water=round(H*(flanked ? .746 : .804));
    birdX=flanked ? round(margin*.37) : round(W*.254);
    pondX=flanked ? W-round(margin*.595) : round(W*.73);
    seed=332;
    displayGrid(h/H);
    vines=[]; fireflies=[]; rings.length=0;
    sky=layer();
    ridges=layer();
    canopy=layer();
    bank=layer();
    reeds=layer();
    frame=layer(true);
    atmosphere(sky);
    farWall(ridges);
    distanceView=valley();
    for(const side of [1,-1]) {
      overhang(canopy,side);
      ledge(bank,side);
    }
    const flowerX=flanked ? W-round(margin*.71) : round(W*.696);
    flowers=[{x:flowerX,y:water-2,main:true}];
    if(flanked)flowers.push({x:flowerX+max(19,round(margin*.23)),y:water-3,main:false});
    if(!flanked)reed(bank,round(W*.093),water-1,1,12,true);
    for(const side of [1,-1]) {
      const span=flanked?margin:round(W*.45);
      for(let i=0;i<(compact?2:4);i++) {
        const u=round(span*(.16+.2*i));
        const x=side===1?u:W-1-u;
        const y=water-[25,83,45,68][(i+(side===1?0:1))%4];
        if(!flanked && y<water-74)continue;
        fireflies.push({x,y,phase:rng()*PI*2,speed:.27+rng()*.24,warm:i===1});
      }
    }
    shallows();
    measure();
    advance(0,true);
    steer(time,0);
    paint(time);
  }

  function pointer(event) {
    if(reduced.matches)return;
    const b=canvas.getBoundingClientRect();
    mouse.x=round((event.clientX-b.left)*(W+hiddenColumns)/b.width);
    if(mouse.x>=W+hiddenColumns-margin)mouse.x-=hiddenColumns;
    else if(hiddenColumns && mouse.x>=margin)mouse.x=margin;
    mouse.y=round((event.clientY-b.top)*H/b.height);
    if(mouse.x<0 || mouse.x>=W || mouse.y<0 || mouse.y>=H ||
        (flanked && min(mouse.x,W-mouse.x)>=margin)) {
      mouse.active=false;
      return;
    }
    mouse.active=event.pointerType!=='touch';
    if(mouse.y>=water && (event.type==='pointerdown' || !rings.length || time-rings.at(-1).start>.55)) {
      ripple(mouse.x,mouse.y-water);
    }
  }
  function tick(now) {
    // A frame may already be queued when the motion preference changes.
    if(reduced.matches || !visible || document.hidden || !frame)return;
    if(now-last>=1000/60-1) {
      const dt=min(.1,(now-last)/1000);
      time+=dt;
      last=now;
      advance(dt);
      steer(time,dt);
      paint(time);
    }
    request=requestAnimationFrame(tick);
  }
  function play() {
    cancelAnimationFrame(request);
    last=performance.now();
    if(visible && !reduced.matches && !document.hidden)request=requestAnimationFrame(tick);
  }
  window.addEventListener('pointermove',pointer,{passive:true});
  window.addEventListener('pointerdown',pointer,{passive:true});
  document.documentElement.addEventListener('pointerleave',()=>{mouse.active=false;});
  window.addEventListener('scroll',()=>{
    mouse.active=false;
    targetY=window.scrollY;
  },{passive:true});
  reduced.addEventListener('change',()=>{build();play();});
  document.addEventListener('visibilitychange',play);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    play();
  }).observe(canvas);
  let lastWidth=0, lastHeight=0;
  function fitGarden() {
    if (canvas.clientWidth===lastWidth && canvas.clientHeight===lastHeight)return;
    lastWidth=canvas.clientWidth;
    lastHeight=canvas.clientHeight;
    build();
  }
  new ResizeObserver(fitGarden).observe(canvas);
  new ResizeObserver(measure).observe(channel);
  fitGarden();
  play();
})();
