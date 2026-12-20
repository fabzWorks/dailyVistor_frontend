const W=require('next/dist/compiled/ws');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'svm-responsive-'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const port=9247;
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking', '--remote-debugging-port='+port,'--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let ws;
let count=0;
const pending=new Map();
async function check(){
  let page;
  for(let i=0;i<25&&!page;i++){
    try {const response=await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(1000)});page=(await response.json()).find(t=>t.type==='page');}catch{}
    if(!page) await sleep(400);
  }
  if(!page)throw new Error('Chrome renderer target unavailable');
  ws=new W(page.webSocketDebuggerUrl);
  await once(ws,'open');
  function send(method,params={}){
    return new Promise((resolve,reject)=>{
      const id=++count;
      const timer=setTimeout(()=>{pending.delete(id);reject(new Error(method+' timed out'));},6000);
      pending.set(id,reply=>{clearTimeout(timer);if(reply.error)reject(new Error(reply.error.message));else resolve(reply.result);});
      ws.send(JSON.stringify({id,method,params}));
    });
  }
  const exceptions=[];
  function payload(url){
    if(url.pathname.includes('clock'))return {localTime:'2027-01-04T08:00:00+05:00',revision:1};
    if(url.pathname.match(/^\/api\/user\//))return {userId:1,name:'Responsive Test User',email:'responsive@example.test'};
    if(url.pathname.startsWith('/api/serviceprovider/user/'))return {providerId:7,serviceName:'Milk Delivery',serviceRadiusKm:5};
    return [];
  }
  ws.on('message',async raw=>{
    const reply=JSON.parse(raw.toString());
    if(reply.id){const callback=pending.get(reply.id);pending.delete(reply.id);callback?.(reply);return;}
    if(reply.method==='Runtime.exceptionThrown'){ exceptions.push(reply.params.exceptionDetails.exception?.description??reply.params.exceptionDetails.text); }
    if(reply.method==='Fetch.requestPaused'){
      const {requestId,request}=reply.params;
      try{await send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json'}],body:Buffer.from(JSON.stringify(payload(new URL(request.url)))).toString('base64')});}catch(e){exceptions.push(e.message);}
    }
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Fetch.enable',{patterns:[{urlPattern:'http://127.0.0.1:3000/api/*'}]});
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    if(location.origin === 'http://127.0.0.1:3000'){
      const role=location.pathname.slice(1);
      if (role==='resident'||role==='visitor') sessionStorage.setItem('dailyvisitor_session',JSON.stringify({role,visitorShifts:[],sessionUser:{userId:role==='resident'?1:2,role:role==='resident'?'RESIDENT':'PROVIDER',name:'Responsive Test User',email:'responsive@example.test'}}));
      else sessionStorage.removeItem('dailyvisitor_session');
    }`});
  async function run(code){
    const out=await send('Runtime.evaluate',{expression:code,returnByValue:true});
    return out.result?.value;
  }
  async function until(code){
    for(let i=0;i<55;i++){if(await run(code).catch(()=>false))return;await sleep(170);}
    throw new Error('Target not found '+code+' '+JSON.stringify(await run('document.body.innerText.slice(0,260)')));
  }
  const metrics=`(() => {
    const nav = document.querySelector('.dashboard-shell-aside');
    const main = document.querySelector('.dashboard-shell-main');
    return { width:innerWidth, document:document.documentElement.scrollWidth, content:main?.clientWidth, overflow:main?main.scrollWidth-main.clientWidth:0, nav:nav?[Math.round(nav.getBoundingClientRect().x),Math.round(nav.getBoundingClientRect().y),Math.round(nav.getBoundingClientRect().width)]:null };
  })()`;
  function verify(label,result,width){
    if(result.width!==width || result.document>width+1 || result.overflow>1) throw new Error(label+' '+JSON.stringify(result));
    console.log(label, JSON.stringify(result));
  }
  const click=(selector)=>until(`(() => { const button = Array.from(document.querySelectorAll('button')).find(b => (${selector}) && b.getBoundingClientRect().width>0); if (button){button.click();return true;}return false; })()`);
  const byText=text=>click('b.textContent.trim()==='+JSON.stringify(text));
  const byLabel=label=>click('b.getAttribute("aria-label")==='+JSON.stringify(label));
  for(const [width,height] of [[320,568],[390,844],[740,360],[768,1024],[1024,768],[1440,900]]){
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<900});
    for(const [route,selector] of [['/','.login-page-main'],['/resident','.dashboard-shell-nav'],['/visitor','.dashboard-shell-nav'],['/test','.login-test-page']]){
      await send('Page.navigate',{url:'http://127.0.0.1:3000'+route});
      await until(`location.pathname === '${route}' && !!document.querySelector('${selector}')`);
      await sleep(250);
      const result=await run(metrics);
      if(result.nav && (width<896 ? result.nav[2]!==width||result.nav[1]<=0||result.content!==width : result.nav[0]!==0||result.nav[1]!==0||result.nav[2]>=width)) throw new Error('Navigation placement '+JSON.stringify(result));
      verify(width+'x'+height+' '+route,result,width);
      if(route==='/' && (width===320||width===740||width===1440)){
        await byText('Log In');
        await until('!!document.querySelector(".unified-login-form") || !!document.querySelector("input[type=password]")');
        verify('login',await run(metrics),width);
        await send('Page.navigate',{url:'http://127.0.0.1:3000/'});
        await byText('Create Account');
        await until('!!document.querySelector(".unified-signup-form")');
        await click('b.dataset.role==="visitor"');
        await sleep(350);
        verify('visitor signup',await run(metrics),width);
      }
      if (result.nav && (width===320||width===1440)){
        for(const tab of ['Activity','Schedule',...(route==='/visitor'?['Map']:[]),'Profile']){
          await byLabel(tab);
          await sleep(450);
          verify(tab,await run(metrics),width);
        }
        await byLabel('Notifications');
        await sleep(450);
        verify('notifications',await run(metrics),width);
      }
    }
  }
  if(exceptions.length)throw new Error(exceptions.join('\n'));
}
check().catch(e=>{console.error(e.message);process.exitCode=1}).finally(async()=>{ws?.terminate();chrome.kill();await sleep(800);try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:2});}catch{}});
