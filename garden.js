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
    const offset=(1-scene.reveal)*distanceView.radius*3.25;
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
    const towerY=horizon+1;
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
    for(let j=0;j<round(W*.31);j++) {
      const x=int(0,W-1),y=int(5,horizon-12);
      if(abs(x-moonX)<radius+3 && y>moonY-radius-3)continue;
      box(haze,pick(['#162d50','#294265','#426284','#687d95']),x,y);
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
    for(const [dx,dy,w] of [[-.54,-.39,3],[-.45,-.30,4],[-.26,-.20,2],[.22,.27,4],[.14,.36,2]]) {
      box(moon,'#b59b8159',moonX+round(radius*dx),moonY+round(radius*dy),w);
    }

    // Broken cloud banks pass across the lower edge of the rising moon.
    for(const [x,y,w] of [[moonX-25,moonY+6,20],[moonX+2,moonY+11,28],
                          [towerX-33,towerY-17,24],[towerX+4,towerY-10,19]]) {
      box(hills,'#4f658768',x,y,w);
      box(hills,'#374f7394',x+5,y-1,round(w*.6));
      box(hills,'#7287a14d',x-4,y+2,round(w*.48));
    }
    // Two ridgelines, a silhouette of the old bridge, and a close treeline.
    function range(points,ink,lit) {
      let prev=0;
      for(let j=1;j<points.length;j++) {
        const [a,base]=points[j-1], [b,peak]=points[j];
        const start=round(W*a),end=round(W*b);
        for(let x=start;x<end;x++) {
          const y=horizon+round(base+(peak-base)*(x-start)/max(1,end-start))+int(-1,1);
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
    for(let x=towerX-7;x>-14;x-=15) {
      for(let j=0;j<15;j++) {
        const dx=j-7;
        const h=abs(dx)>=6 ? 27 : 11-round(Math.sqrt(36-dx*dx));
        box(wood,wall,x-j,towerY,1,h);
      }
      box(wood,rim,x-14,towerY,15);
      box(wood,'#12223f',x-2,towerY+2,2,22);
    }
    box(wood,wall,towerX-5,towerY-18,11,26);
    box(wood,'#162844',towerX+3,towerY-18,2,19);
    box(wood,wall,towerX-6,towerY-19,13,3);
    box(wood,rim,towerX-6,towerY-16,13);
    for(let j=0;j<10;j++) {
      const dx=floor(j*.63);
      box(wood,wall,towerX-dx,towerY-29+j,2*dx+1);
      box(wood,rim,towerX+dx,towerY-29+j);
    }
    box(wood,wall,towerX,towerY-32,1,5);
    box(wood,'#6f7996',towerX,towerY-33);
    box(wood,'#050c22',towerX-3,towerY-13,7,7);
    box(wood,'#0a142c',towerX-8,towerY-5,17,7);
    box(wood,rim,towerX-8,towerY-5,17);
    for(let x=0;x<W;x++) {
      const bluff=clamp(1-abs(x-towerX)/23);
      const y=horizon+30-round(32*bluff+4*sin(x*.09)+int(0,3));
      box(wood,'#07142a',x,y,1,water-y);
      if(x%4===0 && abs(x-towerX)>8)pine(wood,x,y+3,int(6,17),'#07142a');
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

  // The cave is outlined only where the stone catches the blue bounce light.
  function overhang(c,side) {
    const left=side===1;
    const extent=round(W*(left ? .32 : .24));
    const tip=round(H*(left ? .14 : .195));
    const xAt=x=>left ? x : W-1-x;
    let prev=tip;
    for(let x=0;x<extent;) {
      const step=int(3,10), t=x/extent;
      const y=round(tip*(1-t)**1.4+int(0,3));
      const at=left?x:W-x-step;
      box(c,'#010207',at,0,step,y);
      box(c,'#030713',at,y,step,3);
      if(rng()>.38)box(c,'#09152a',at,y+2,step);
      if(y<prev)box(c,'#071126',xAt(x),y,1,prev-y);
      const tail=round((1-t)**.7*int(2,23));
      box(c,'#030713',at,y,max(1,step-2),tail);
      if(tail>7)box(c,'#08132b',xAt(x+1),y+4,1,tail-4);
      x+=step;
      prev=y;
    }
    const groups=left ? [[.018,.46],[.099,.328],[.162,.2]] : [[.036,.39],[.137,.256]];
    for(const [pos,low] of groups) {
      const x=round(W*pos);
      const base=round(tip*(1-x/extent)**1.4);
      for(let i=0;i<(compact?3:5);i++) {
        const u=x+i*int(3,5);
        let end=round(H*low*int(66,104)/100);
        if(u>extent || (compact && u>W*.17))continue;
        if((compact && u>W*.065) || u>W*.19)end=min(end,round(H*(.15+rng()*.043)));
        // Let the closest tendrils slide above the opening as it brightens.
        const {moonX,moonY,radius,towerX,towerY}=distanceView;
        let lift=0;
        if(flanked && abs(xAt(u)-moonX)<radius+4)lift=max(0,end-moonY+radius-7);
        if(flanked && abs(xAt(u)-towerX)<10)lift=max(0,end-towerY+24);
        vines.push({x:xAt(u),from:base,to:end,lift,phase:rng()*6.28,bright:i===1 || (i===3 && pos<.12)});
      }
    }
  }

  function hanging(c,t) {
    for(const v of vines) {
      const len=v.to-v.from;
      if(len<4)continue;
      c.save();
      c.translate(0,-round(v.lift*smooth(clamp(scene.reveal/.7))));
      const shift=sin(t*.38+v.phase)*1.1;
      let x=v.x;
      const tone=v.bright?'#0d3a4a':'#092039';
      const gleam=(scene.flight/61)*len;
      for(let i=0;i<len;i++) {
        const u=i/len, y=i+v.from;
        const next=v.x+round(shift*u*u+.38*cos(v.phase+i*.19));
        const lit=clamp(1-abs(len-i-gleam)/13)*min(1,gleam/6);
        const shade=y<H*.16?'#020611':lit>.8?'#277c83':lit>.38?'#155565':tone;
        box(c,shade,min(x,next),y,abs(next-x)+1);
        x=next;
        if((len-i)%7===0 && u>.36) {
          const s=(len-i)%14===0 ? -1 : 1;
          box(c,shade,x+s,y-1,1,2);
          if(v.bright && y>H*.16)box(c,'#1a5965',x+s,y+1);
        }
      }
      if(v.bright && v.to>H*.17) {
        const intensity=sin(t*1.2+v.phase);
        box(c,'#1b6071',x,v.to-4,1,4);
        box(c,intensity>.2?'#62daca':'#369ba4',x,v.to,1,2);
        for(let k=0;k<3;k++) {
          const y=v.to-(k+1)*7;
          if(y>H*.16)box(c,sin(t*.84+v.phase+k)>.5?'#55b5bd':'#206375',x,y);
        }
      }
      c.restore();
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
    const lip=round(H*(left ? .025 : .035));
    const top=round(H*(left ? .133 : .177));
    const steps=left ? [[.34,1],[.56,.44],[.82,.12],[1,0]] : [[.34,1],[.48,.82],[.52,.44],[.72,.44],[.75,.08],[1,0]];
    let x=0;
    for(const [u,h] of steps) {
      const end=round(span*u), y=-lip-round((top-lip)*h);
      box(c,'#01030a',x,y,end-x,-y);
      box(c,'#122a47',x,y,end-x,1);
      box(c,'#0b162e',x,y+1,end-x,2);
      box(c,'#0f213d',end-1,y,1,-y);
      for(let j=x+1;j<end-1;j+=3) {
        const moss=int(0,2);
        box(c,pick(['#0c2d3e','#0c4047','#0b2237']),j,y-moss,2,moss+1);
        if(rng()>.54)box(c,'#257272',j,y-moss,2);
        if(rng()>.73)box(c,'#104354',j,y+1,1,int(2,6));
      }
      if(end-x>12)reed(c,end-6,y,1,int(8,14),false);
      x=end;
    }
    // Broken mineral seams on the inward facing rock. The rest is black.
    for(let i=0;i<5;i++){
      const y=-int(1,lip),start=int(1,max(2,span-8));
      box(c,'#0a1526',start,y,int(1,6));
    }
    if(!left) {
      reed(c,span-6,-lip,1,compact?12:17,true);
      if(flanked)reed(c,span-16,-lip,-1,11,true);
    }
    c.restore();
  }

  // A shallow bank behind the animals, plus a much darker fringe in front
  // of the wing tips and feet. Each blade occupies the same grid as the bird.
  function sedge(c, x, base, h, side, front) {
    const inks=front ? ['#020718','#091932','#132a43','#1f5060']
                     : ['#050d20','#09152c','#0b1e37','#102948'];
    for(let i=-2;i<=2;i++) {
      const root=x+i, tip=root+side*(3+i*3);
      const top=base-h+int(0,5)+i*i;
      const elbow=top+round(h*.34);
      const knee=round((root*3+tip)/4);
      path(c,inks[0],[root,base,root,elbow,knee,top+2,tip,top]);
      path(c,inks[1],[root+1,base,root+1,elbow,knee+1,top+2,tip,top]);
      path(c,inks[2],[root,elbow,knee,top+2,tip,top]);
      if(i===0 || i===2)box(c,inks[3],tip,top,2);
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
    sedge(reeds,birdX-19,water-1,22,1,true);
    sedge(reeds,birdX-12,water-1,7,1,true);
    sedge(reeds,pondX+19,water-1,26,-1,true);
    sedge(reeds,pondX+23,water-1,13,-1,true);
    if(flanked) {
      reed(reeds,birdX+27,water-1,-1,10,false);
      reed(reeds,pondX-26,water-1,1,12,false);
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
    const top=-56+nod;
    // The back leg bends away from the weight-bearing front leg.
    path(c,'#1b3554',[-3,-21,-4,-13,-6,-5,-6,0]);
    path(c,'#255066',[3,-22,4,-14,3,-1]);
    box(c,'#346678',4,-14,1,2);
    box(c,'#152f50',-4,-13,2);
    // Tail and wing. Broad planes first, then isolated blue edge pixels.
    shape(c,dark,[-23,-16,-11,-29,-5,-31,5,-31,10,-26,7,-20,1,-18,-7,-19,-10,-20]);
    shape(c,blue,[-20,-18,-15,-25,-9,-30,-4,-32,4,-33,11,-37,12,-27,8,-22,4,-20,-2,-20,-10,-22]);
    shape(c,shadow,[-23,-16,-13,-26,-8,-29,-1,-31,5,-29,2,-24,-6,-20,-12,-20]);
    shape(c,'#16284f',[-22,-15,-15,-24,-9,-29,-1,-31,4,-29,-2,-26,-8,-24,-16,-19]);
    shape(c,skyBlue,[-17,-23,-11,-29,-5,-32,3,-33,5,-31,-4,-30,-10,-27]);
    path(c,blue,[-15,-25,-10,-30,-4,-32,3,-33,8,-35]);
    // Water catches the underside, leaving the back against the dark wall.
    path(c,ice,[-18,-18,-11,-21,-8,-21]);
    path(c,ice,[-8,-20,-2,-19,2,-19,7,-21]);
    path(c,'#233d70',[-18,-19,-10,-25,-6,-26]);
    path(c,blue,[-16,-18,-8,-23,-5,-23]);
    path(c,blue,[-20,-15,-14,-18,-11,-18]);
    path(c,'#284971',[-11,-19,-4,-21,0,-24]);
    shape(c,skyBlue,[4,-33,9,-36,12,-33,11,-28,8,-23,4,-20,6,-26]);
    path(c,ice,[11,-31,10,-26,7,-22,5,-21]);
    // S-shaped neck, defined by the left and right contour on each row.
    const edge=[[0,6,13],[3,2,10],[5,0,7],[8,-1,5],[11,-1,4],[14,0,5],[18,3,8],[20,3,9],[23,2,9],[26,-1,8],[28,-2,6],[30,-1,4]];
    for(let j=1;j<edge.length;j++) {
      const [y0,l0,r0]=edge[j-1], [y1,l1,r1]=edge[j];
      const length=30-nod;
      for(let rowIndex=round(y0*length/30);rowIndex<round(y1*length/30);rowIndex++) {
        const y=rowIndex*30/length;
        const a=(y-y0)/(y1-y0);
        const dx=4+round(bend*(1-y/30)-sin(PI*y/30)*gaze*.24);
        const l=dx+round(l0+(l1-l0)*a), r=dx+round(r0+(r1-r0)*a);
        const row=top+rowIndex;
        box(c,blue,l,row,r-l);
        box(c,skyBlue,l+1,row,r-l-1);
        box(c,y<13 ? skyBlue : ice,r-2,row,2);
        if(y<10 || y>20)box(c,y<10 ? ice : white,r,row);
        if(y>23)box(c,'#1b3258',l,row,3);
      }
    }
    c.translate(bend,top);
    // Crests trail left; the beak tapers to a single square.
    path(c,skyBlue,[-8,2,-3,-1,3,-2,10,-2]);
    path(c,'#254364',[-6,6,0,2,5,1,8,0]);
    path(c,blue,[1,-5,4,-3,11,-2]);
    shape(c,skyBlue,[4,2,8,-3,14,-4,18,-3,21,0,20,3,15,5,10,4]);
    shape(c,ice,[7,0,11,-4,16,-4,20,-1,19,1,12,0]);
    path(c,shadow,[5,1,11,0,15,0,20,1]);
    box(c,dark,14,-1,4,3);
    if(t%6.6<6.43)box(c,'#e0bf78',15,0,2,1);
    const tip=5+round(mouse.lookY+gaze*.72);
    shape(c,'#243957',[19,0,26,1,36,tip,22,3,19,3]);
    path(c,'#456783',[20,0,24,0,36,tip]);
    box(c,'#385572',18,1,3);
    c.restore();
  }

  // Fly along a shallow arc above the lilies. Use actual displacement, never
  // wheel speed, to steer. A dead zone lets it hover without changing sides.
  const fly={x:0,y:0,turn:-1,facing:-1,tilt:0};
  function steer(t,dt) {
    const travel=flanked ? 1 : .64;
    const lift=travel*scene.flight;
    const {moonX,moonY,radius,horizon}=distanceView;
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
    // The ridge hides the rest of a setting moon. Keep the corridor open
    // on a reverse scroll, even after the disc has disappeared behind it.
    const floorY=min(horizon+28,moonY+scene.moonOffset+clearance-(x-moonX)**2/(2*clearance));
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
    const tail=round(-6*side), drop=round(1+6*fly.tilt-front*3);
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
      const dx=reach*(-side*(.98-.5*stroke)+(near ? 1 : -1)*front*.86);
      const dy=-reach*(.12+.65*stroke)-(near ? 1 : 4);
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
    box(c,'#bf7e41',tail-3,drop-1,7,3);
    box(c,'#d89c47',tail-2,drop-2,5,5);
    box(c,'#eabd63',tail-1,drop-3,3,6);
    c.globalAlpha=.38+.62*pulse;
    box(c,'#ffe49a',tail-2,drop-1,5,3);
    box(c,'#fff3bc',tail-1,drop-2,3,3);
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
    const r=size?12:7;
    box(c,'#0d3b55',x-r,y,2*r,2);
    box(c,'#195963',x-r+2,y-1,2*r-6);
    box(c,'#327c7f',x-r+1,y,5);
    box(c,'#18314f',x+2,y+1,3);
    const colors={s:'#3b2e5e',p:'#794074',m:'#a85e96',l:'#de96b8',c:'#f9cfa0'};
    if(size) {
      sprite(c,x-7,y-10,[
        '.......l.......','......lml......','..m...mpm...m..','..lmp.mpm.pml..',
        '...mmpmcmpmm...','l..pmmcccmmp..l','.lmpppmlmpppml.','..mmmmpppmmmm..',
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

  // Reuse the same plants and water colours as the banks. Render these
  // tiny interior scenes only when their DOM nodes are created.
  function drawShorelines() {
    for (const canvas of document.querySelectorAll('[data-shore]')) {
      const c=canvas.getContext('2d');
      const last=canvas.dataset.shore==='end';
      const y=last ? 15 : 21;
      const x=last ? 66 : 91;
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
      if (!last) {
        for(const [u,h,dir] of [[113,9,1],[126,17,-1],[134,12,1],[137,6,-1]])
          reed(c,u,y,dir,h,false);
        reed(c,119,y,1,12,true);
        box(c,'#0c2536',104,y,39,2);
        box(c,'#255972',113,y,13);
        box(c,'#143947',129,y,11);
        box(c,'#1c384f',120,y+4,10);
        box(c,'#235469',15,y,23);
        box(c,'#112b46',5,y+2,14);
        box(c,'#194059',30,y+3,16);
        lily(c,64,y-2,0,false);
        mote(c,45,13,false,.95);
        mote(c,76,6,false,.25);
        mote(c,134,5,true,.1);
      } else {
        mote(c,x-23,8,false,.95);
        mote(c,x+17,4,true,.95);
      }
      lily(c,x,y-2,0,!last);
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

  function ring(c,x,y,age,radius,color) {
    const r=round(radius*(.18+.82*age));
    c.globalAlpha=sin(PI*age)*.53;
    for(const s of [1,-1]) {
      const offset=round(r*.19);
      box(c,color,x-round(r*.44),y+s*offset,round(r*.8));
      box(c,color,x+s*round(r*.8)-1,y,3);
      if(r>9)box(c,color,x+s*round(.67*r)-2,y+s*(offset-1),4);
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
    for (const f of fireflies) {
      const a=t*f.speed+f.phase;
      const rise=scene.depth*f.speed*12;
      mote(frame,f.x+4*cos(a),f.y-rise+2*sin(a*1.5),f.warm,sin(2*a));
    }
    if(scene.motes>0) {
      for(const side of [1,-1]) {
        const edge=flanked?margin:W*.38;
        for(let j=0;j<10;j++) {
          const a=j*4.25+t*.34+side*1.5;
          const x=(.12+(j*.382%1)*.8)*edge+sin(a)*4;
          const height=(j*.617+.15)%1;
          const y=water*(.18+.72*height)+3*sin(a*.7);
          const flicker=sin(a*1.6);
          frame.globalAlpha=scene.motes*min(1,height*12,(1-height)*12);
          if(flicker>-.18)mote(frame,side>0?x:W-x,y,j%3===0,flicker);
        }
      }
      frame.globalAlpha=1;
    }
    mote(frame,birdX+39+2*sin(t*.7)-abs(scene.gaze)*.52,
      water-52+2*cos(t*1.2)+scene.gaze*3.2,true,.964+.065*sin(t*2));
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
    flowers=[{x:flanked ? W-round(margin*.7) : round(W*.696),y:water-2,main:true}];
    if(flanked)flowers.push({x:W-round(margin*.48),y:water-3,main:false});
    reed(bank,flanked ? round(margin*.22) : round(W*.093),water-1,1,12,true);
    for(let i=0;i<(compact?10:20);i++){
      const x=int(9,W-10);
      const y=int(round(H*.16),water-6);
      if(y>H*.19 && y<H*.6 && abs(x-W/2)<W*(compact ? .45 : .31))continue;
      fireflies.push({x,y,phase:rng()*PI*2,speed:.23+rng()*.35,warm:rng()<.37});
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
