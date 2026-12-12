const assert=require('node:assert/strict'),pw=require('playwright');
const file=require('url').pathToFileURL(require('path').resolve(__dirname,'../fossil.html')).href;
(async()=>{
const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try {
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
  const errors=[];
  p.on('pageerror',e=>{console.log(e);errors.push(e.message)});
  await p.goto(file);await p.evaluate(()=>{SAVE.snd=false;Math.random=seeded(2468)});
  await p.locator('.site').first().tap({force:true});await p.waitForTimeout(500);
  const show=()=>p.evaluate(()=>document.querySelector('.screen.show').id);
  assert.equal(await show(),'dig');
  assert.equal(await p.locator('#brushIc').isVisible(),false);
  const cdp=await p.context().newCDPSession(p);
  const touch=async(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const pit=await p.locator('#pit').boundingBox();
  const finger={x:pit.x+30,y:pit.y+80,id:1},other={x:pit.x+pit.width-20,y:pit.y+90,id:2};
  await touch('touchStart',finger);
  await touch('touchStart',finger,other);
  await touch('touchMove',finger,{...other,x:other.x-50});
  assert.ok((await p.evaluate(()=>digS.last.x))<50,'secondary finger moved brush');
  assert.ok((await p.locator('#brushIc').boundingBox()).width<=75);
  await touch('touchCancel');
  assert.deepEqual(await p.evaluate(()=>[digS.pointer,digS.last,getComputedStyle($('brushIc')).display]),[null,null,'none']);
  await touch('touchStart',finger);
  await touch('touchMove',{...finger,x:finger.x+110});
  await touch('touchEnd');
  assert.ok((await p.evaluate(()=>sctx.getImageData(160,186,1,1).data[3]))<250);
  console.log('Touch brush, small icon, second finger, cancellation: OK');
  const stats=await p.evaluate(()=>{
    let checks=0,pixels=0,total=0,fail=0;
    const original=sctx.getImageData.bind(sctx);
    sctx.getImageData=(x,y,w,h)=>{pixels+=w*h;return original(x,y,w,h)};
    for(let i=0;i<DINOS.length;i++) {
      goHome();startDig(i);
      const s=digS;
      for(let j=0;j<40&&s.found.size<s.d.pieces.length;j++){
        const p=s.pl.find(p=>!s.found.has(p.i));
        for(let k=0;k<20;k++)stamp(p.x+rnd(-p.hw,p.hw),p.y+rnd(-p.hh,p.hh));
        const img=original(0,0,sand.width,sand.height).data;
        const old=s.pl.map(p=>{
          const pc=s.d.pieces[p.i];
          if(s.found.has(p.i))return p.vis;
          const exposed=pc.samples.filter(([x,y])=>{
            const [X,Y]=xf(p,pc,x,y);const ix=Math.round(X*RES),iy=Math.round(Y*RES);
            return ix<0||iy<0||ix>=sand.width||iy>=sand.height||img[(iy*sand.width+ix)*4+3]<90;
          });
          return exposed.length/pc.samples.length;
        });
        checkBones();
        if(s.pl.some((p,n)=>p.vis!==old[n]))fail++;
        total+=sand.width*sand.height;checks++;
      }
    }
    sctx.getImageData=original;
    goHome();startDig(0);sctx.clearRect(0,0,PW,PH);checkBones();goHome();startDig(1);
    return {checks,pixels,total,fail,saved:100*(1-pixels/total)}
  });
  console.log('Reference 800x600 alpha check comparison:',stats);
  assert.equal(stats.fail,0);
  assert.ok(stats.saved>60);
  const stage=()=>p.evaluate(()=>[document.querySelector('.screen.show').id,digS.found.size,document.querySelectorAll('.slot.got,.fly,.drag').length,$('toBuild').style.display]);
  const jump=()=>p.evaluate(()=>{goHome();startDig(0);sctx.clearRect(0,0,PW,PH);checkBones()});
  await p.waitForTimeout(2100);
  assert.deepEqual(await stage(),['dig',0,0,'none']);
  await jump();
  await p.waitForSelector('.fly',{state:'attached'});
  await p.evaluate(()=>{goHome();startDig(1)});
  assert.deepEqual(await stage(),['dig',0,0,'none']);
  await jump();await p.waitForSelector('#toBuild',{state:'visible'});
  await p.evaluate(()=>{goHome();startDig(2)});await p.waitForTimeout(3400);
  assert.deepEqual(await stage(),['dig',0,0,'none']);
  console.log('Stale delay, flight, automatic build cancellation: OK');
  await jump();await p.locator('#toBuild').tap();await p.waitForTimeout(100);
  assert.equal(await show(),'build');
  const pieces=()=>p.evaluate(()=>Array.from(document.querySelectorAll('.piece:not(.used)')).map(e=>{
    const i=+e.dataset.i,rr=e.getBoundingClientRect(),{r,k}=boardK(),pc=B.d.pieces[i];
    return {i,x:rr.left+rr.width/2,y:rr.top+rr.height/2,tx:r.left+pc.box.cx*k,ty:r.top+pc.box.cy*k,offset:Math.min(50,(pc.box.h+8)*k*.35)}
  }));
  let [piece,next]=await pieces();
  const f1={x:piece.x,y:piece.y,id:1},f2={x:next.x,y:next.y,id:2};
  const target={x:piece.tx,y:piece.ty+piece.offset,id:1};
  await touch('touchStart',f1);
  await touch('touchStart',f1,f2);
  await touch('touchMove',target,f2);
  await p.waitForTimeout(70);
  assert.equal(await p.evaluate(()=>drag.i),piece.i);
  await touch('touchCancel');
  assert.deepEqual(await p.evaluate(()=>[drag,B.sel,B.placed.size,document.querySelectorAll('.drag').length]),[null,null,0,0]);
  await touch('touchStart',f1);await touch('touchMove',target);await p.waitForTimeout(50);await touch('touchEnd');
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(()=>B.placed.size),1);
  console.log('Drag ownership, cancellation over target, normal drag: OK');
  await p.waitForTimeout(400);
  const rapid=()=>p.evaluate(()=>{
    const {r,k}=boardK();
    for(const el of document.querySelectorAll('.piece:not(.used)')){
      const i=+el.dataset.i;
      if(B.placed.has(i))continue;
      selectPiece(i);
      const pc=B.d.pieces[i];
      $('board').dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+pc.box.cx*k,clientY:r.top+pc.box.cy*k,button:0}));
    }
    return [B.done,B.placed.size,SAVE.done[B.d.id],JSON.parse(localStorage.getItem('fossil_v1')).done[B.d.id]];
  });
  assert.deepEqual(await rapid(),[true,5,1,1]);
  await p.waitForSelector('#info.show',{timeout:8000});
  assert.deepEqual(await p.evaluate(()=>[B.remaining,SAVE.done[B.d.id]]),[0,1]);
  console.log('Fast multi-placement, immediate persistence, revival exactly once: OK');
  await p.locator('#infoMuseum').tap();assert.equal(await show(),'museum');
  await jump();await p.waitForSelector('#build.show',{timeout:7000});
  await p.waitForTimeout(100);assert.deepEqual(await rapid(),[true,5,2,2]);
  await p.waitForTimeout(820);await p.evaluate(()=>{goHome();startDig(1);sctx.clearRect(0,0,PW,PH);checkBones();goBuild()});
  await p.waitForTimeout(4000);
  assert.deepEqual(await p.evaluate(()=>[B.remaining,B.placed.size,$('btray').style.display,$('info').classList.contains('show'),$('fleshL').childElementCount]),[5,0,'',false,0]);
  console.log('Automatic build when intended, old revival does not affect new build: OK');
  await p.setViewportSize({width:844,height:390});await p.waitForTimeout(200);
  [piece]=await pieces();
  await p.touchscreen.tap(piece.x,piece.y);await p.touchscreen.tap(piece.tx,piece.ty);
  await p.waitForTimeout(700);
  assert.equal(await p.evaluate(()=>B.placed.size),1);
  console.log('Landscape tap + tap: OK');
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
