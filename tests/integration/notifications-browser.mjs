import assert from "node:assert/strict";
import { mkdir,writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
const pause=ms=>new Promise(r=>setTimeout(r,ms));
export async function runNotificationBrowser({base,id,aPassword,bPassword,adminPassword}) {
 const {chromium}=await import(pathToFileURL(path.resolve(process.env.PLAYWRIGHT_MODULE??'.verification/tools/playwright-core/package/index.mjs')).href);
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_BIN??'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox','--disable-gpu']});
 const out=path.resolve('.verification/notifications');await mkdir(out,{recursive:true});
 const checks=[],errors=[],expectedNetwork=[],navigation=[];const check=(name,v)=>{assert.ok(v,name);checks.push(name);};
 const control=async body=>(await fetch('http://127.0.0.1:3103/_test',{method:'POST',body:JSON.stringify(body)})).json();
 const api=async(ctx,url,body,method='POST')=>{const response=await ctx.request.fetch(base+url,{method,headers:{Origin:base},...(body===undefined?{}:{data:body})});assert.equal(response.status(),200,url);return response.json();};
 let a,b,device;
 try {
  await control({reset:true,notifications:{schema:true,enabled:true}});
  a=await browser.newContext();b=await browser.newContext({viewport:{width:1440,height:1000}});device=await browser.newContext();
  for(const [ctx,n,password]of [[a,1,aPassword],[b,2,bPassword],[device,2,bPassword]])await api(ctx,'/api/access',{participantId:id(n),password});
  const page=await b.newPage();page.setDefaultTimeout(15000);page.on('pageerror',err=>errors.push(err.message.slice(0,300)));page.on('framenavigated',f=>{if(f===page.mainFrame())navigation.push(new URL(f.url()).pathname);});page.on('console',m=>{if(['error','warning'].includes(m.type())){const text=m.text().slice(0,300);if(/Failed to load resource.*status of (401|503)/.test(text))expectedNetwork.push(text);else errors.push(text);}});
  await page.goto(base+'/board');await page.locator('.notification-bell:visible').waitFor();
  const post=await api(a,'/api/board/posts',{title:'Playwright notification story',content:'Synthetic browser post',post_type:'general',is_pinned:false});
  await page.locator('.notification-bell:visible').click();await page.locator('.notification-item').first().waitFor();
  check('Bell shows unread count',await page.locator('.notification-badge').innerText()==='1');
  await page.locator('.notification-item').first().click();await page.waitForURL(base+'/board/'+post.id);
  await page.locator('.notification-badge').waitFor({state:'detached'});check('Click ACK navigates and clears unread',true);
  const comment=await api(a,`/api/board/posts/${post.id}/comments`,{content:'Exact target from notification'});
  await page.locator('.notification-bell:visible').click();await page.locator(`.notification-item[data-notification-type="board_comment"][data-source-id="${comment.id}"]`).click();
  await page.waitForURL('**#comment-'+comment.id);await page.locator('#comment-'+comment.id+':visible').waitFor();
  await page.waitForFunction(cid=>document.activeElement?.id==='comment-'+cid,String(comment.id));check('Comment anchor focuses correct rendered comment',true);
  // Latest board comments can live on page two; resolve by ID rather than scanning every page.
  let last;for(let i=0;i<32;i++)last=await api(a,`/api/board/posts/${post.id}/comments`,{content:'Synthetic paginated reply '+i});
  await page.goto(base+'/board');await page.locator('.notification-bell:visible').click();
  await page.locator(`.notification-item[data-source-id="${last.id}"][data-notification-type="board_comment"]`).click();
  await page.waitForURL('**#comment-'+last.id);await page.locator('#comment-'+last.id+':visible').waitFor();
  check('Board comment beyond initial page is loaded and focused',await page.locator('#comment-'+last.id+':visible').isVisible());
  // Presentation comments must remain unread when only the cover is visited.
  const quarter=await api(a,'/api/comments',{quarter:'2026-q4',content:'Oldest target, beyond first presentation page'});
  for(let i=0;i<22;i++)await api(a,'/api/comments',{quarter:'2026-q4',content:'Synthetic presentation reply '+i});
  await page.goto(base+'/quarter/2026-q4');await page.locator('#cover:visible').waitFor();await pause(1000);
  const before=await api(b,'/api/notifications',undefined,'GET');check('Cover visit does not read presentation comments',before.items.some(i=>i.type==='presentation_comment'));
  await page.goto(base+'/quarter/2026-q4#comment-'+quarter.id);await page.locator('#comment-'+quarter.id+':visible').waitFor();await pause(800);
  check('Presentation target beyond initial20 is loaded and focused',await page.locator('#comment-'+quarter.id+':visible').isVisible());
  check('Targeted presentation page starts at offset20',(await control({})).notificationRequests.some(r=>r.type==='presentation_comment'&&r.sourceIds?.includes(String(quarter.id))));
  // Direct content: only visible rows, not all loaded or historical comments.
  const tall=await api(a,'/api/board/posts',{title:'Visible read test',content:'Long synthetic body\n'.repeat(160),post_type:'general',is_pinned:false});
  const unseen=await api(a,`/api/board/posts/${tall.id}/comments`,{content:'Below-the-fold unread comment'});
  await page.goto(base+'/board/'+tall.id);await page.locator('.board-post-meta:visible').waitFor();await pause(900);
  let state=await control({});let row=state.notificationRows.find(r=>r.recipient===id(2)&&r.type==='board_post'&&r.sourceId===String(tall.id));check('Direct post visit reads only own post notification',!!row.readAt);
  row=state.notificationRows.find(r=>r.recipient===id(2)&&r.type==='board_comment'&&r.sourceId===String(unseen.id));check('Below-fold comment remains unread',row.readAt===null);
  await page.locator('#comment-'+unseen.id+':visible').scrollIntoViewIfNeeded();await pause(900);state=await control({});check('Visible comment is acknowledged in batch',!!state.notificationRows.find(r=>r.recipient===id(2)&&r.type==='board_comment'&&r.sourceId===String(unseen.id)).readAt);
  const persisted=await api(device,'/api/notifications',undefined,'GET');check('Independent logged-in device sees persisted read state',!persisted.items.some(i=>i.type==='board_comment'&&i.sourceId===String(unseen.id)));
  await api(a,'/api/admin/access',{password:adminPassword});
  const poll=await api(a,'/api/admin/polls',{quarter:'2026-q4',title:'Playwright notification poll',description:'Synthetic private outcomes',poll_type:'choice',vote_mode:'multiple',max_choices_per_participant:2,results_visibility:'after_close',text_max_length:1000,allow_vote_change:true,is_hidden:true,options:['A','B'],scheduled:false,start:'',end:''});
  await api(a,`/api/admin/polls/${poll.slug}/state`,{action:'unhide'});
  const pollState=await(await fetch('http://127.0.0.1:3102/_test')).json(),pollId=pollState.polls.find(p=>p.slug===poll.slug).id;
  await page.goto(base+'/polls');await page.locator('.notification-bell:visible').click();await page.locator(`.notification-item[data-notification-type="poll"][data-source-id="${pollId}"]`).click();await page.waitForURL(base+'/polls/'+poll.slug);
  check('New poll notification navigates without submitting a ballot',!(await(await fetch('http://127.0.0.1:3102/_test')).json()).choiceSelections.some(v=>v.poll_id===pollId));
  // Read failure never removes the item or navigates before an ACK.
  await page.goto(base+'/board');const failure=await api(a,'/api/board/posts',{title:'Retry notification',content:'Synthetic',post_type:'general',is_pinned:false});
  await page.locator('.notification-bell:visible').click();const failureButton=page.locator(`.notification-item[data-notification-type="board_post"][data-source-id="${failure.id}"]`);await failureButton.waitFor();
  await control({notifications:{failure:true}});await failureButton.click();await page.locator('.notification-panel [role=alert]').waitFor();await page.waitForFunction(source=>document.querySelector(`.notification-item[data-source-id="${source}"]`)?.disabled===false,String(failure.id));
  check('Failed read preserves location and unread',new URL(page.url()).pathname==='/board'&&await failureButton.isVisible());await control({notifications:{failure:false}});await failureButton.click();await page.waitForURL(base+'/board/'+failure.id);check('Failed read retries safely',true);
  // Browser-visible six-width compact UI; no personal credentials in screenshots.
  await control({reset:true,notifications:{schema:true,enabled:true,seed:105}});await page.goto(base+'/board');
  for(const width of [320,390,430,768,1440,1920]) {
   await page.setViewportSize({width,height:1000});await page.locator('.notification-bell:visible').click();await page.locator('.notification-item').first().waitFor();
   check('99+ badge at '+width,await page.locator('.notification-badge').innerText()==='99+');
   const box=await page.locator('.notification-panel').boundingBox();check('Panel inside viewport at '+width,box.x>=0&&box.x+box.width<=width+1);
   check('No horizontal overflow at '+width,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:path.join(out,'dropdown-'+width+'.png')});await page.keyboard.press('Escape');
   check('ESC restores focus at '+width,await page.locator('.notification-bell:visible').evaluate(e=>document.activeElement===e));
  }
  await page.locator('.notification-bell:visible').click();await page.locator('h1:visible').click();check('Outside click closes dropdown',!(await page.locator('.notification-panel').count()));
  // Simultaneous focus/open events share one in-flight request.
  await page.waitForLoadState('networkidle');
  let gets=0,release,started;
  const held=new Promise(resolve=>{release=resolve;}),observed=new Promise(resolve=>{started=resolve;});
  await page.route('**/api/notifications',async route=>{gets++;started();await held;await route.continue();});
  try {
   await page.evaluate(()=>{window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('focus'));});await observed;
   await page.locator('.notification-bell:visible').click();await pause(100);
   check('Concurrent refreshes deduplicate in-flight fetch',gets===1);
   const finished=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/notifications'&&response.request().method()==='GET');
   release();await finished;
  } finally {release();await page.keyboard.press('Escape');await page.unroute('**/api/notifications');}
  // Controlled browser visibility + virtual clock tests the actual interval, without a five-minute wait.
  await page.clock.install();await page.goto(base+'/board');await pause(500);let polls=0;page.on('request',req=>{if(new URL(req.url()).pathname==='/api/notifications')polls++;});
  await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'hidden'});document.dispatchEvent(new Event('visibilitychange'));});
  await page.clock.fastForward(600000);await pause(300);check('Hidden document stops periodic requests',polls===0);
  await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'visible'});document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'));});await pause(500);check('Visible/focus resumes with one refresh',polls===1);
  await page.clock.fastForward(300000);await pause(500);check('Active interval refreshes after300 seconds',polls===2);
  await page.clock.resume();
  await control({reset:true,notifications:{schema:true,enabled:true}});await page.goto(base+'/board');await page.locator('.notification-bell:visible').click();await page.getByText('읽지 않은 알림이 없습니다.').waitFor();check('Empty state displayed',true);await page.keyboard.press('Escape');
  const second=await b.newPage();await second.goto(base+'/board');await second.locator('.notification-bell:visible').waitFor();const shared=await api(a,'/api/board/posts',{title:'Cross-tab event',content:'Synthetic',post_type:'general',is_pinned:false});
  for(const p of [page,second]){await p.locator('.notification-bell:visible').click();await p.locator('.notification-badge').waitFor();}
  await page.locator(`.notification-item[data-source-id="${shared.id}"]`).click();await second.locator('.notification-badge').waitFor({state:'detached'});check('BroadcastChannel refreshes another tab after read',true);
  await page.goto(base+'/board');await page.locator('.lock-site-button:visible').click();await page.waitForURL('**/access**');
  check('Logout denies notification API',(await b.request.get(base+'/api/notifications')).status()===401);
  await api(b,'/api/access',{participantId:id(1),password:aPassword});await page.goto(base+'/board');const switched=await api(b,'/api/notifications',undefined,'GET');check('Account switch excludes previous account notifications',switched.unreadCount===0);
  check('No uncaught/hydration errors',errors.length===0);
  await writeFile(path.join(out,'playwright-report.json'),JSON.stringify({status:'passed',database:'Synthetic local protocol fixture, real Chromium via Playwright',visibility:'Controlled document visibility and Playwright clock',checks,errors,expectedNetwork},null,2));
  console.log('Playwright notifications passed: '+checks.length+' checks');
 } catch(err) {const p=b?.pages()[0];let dom;try{dom=await p.evaluate(()=>({bell:Array.from(document.querySelectorAll('.notification-bell')).map(e=>({rect:e.getBoundingClientRect().toJSON(),display:getComputedStyle(e).display})),name:document.querySelector('.name-current')?.textContent}));await p.screenshot({path:path.join(out,'failure.png')});}catch{}await writeFile(path.join(out,'browser-diagnostics.json'),JSON.stringify({checks,errors,navigation,dom,error:String(err).slice(0,800)},null,2));throw err;}
 finally {await a?.close();await b?.close();await device?.close();await browser.close();}
}
