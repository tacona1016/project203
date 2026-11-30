import http from "node:http";
import { boardExtras } from "./board-extras.mjs";
import { projectFixture } from "./project-server.mjs";
import { notificationFixture } from "./notifications.mjs";
const now = () => new Date().toISOString(), person = n => `00000000-0000-4000-8000-${String(n).padStart(12,"0")}`;
let posts = [], comments = [], seq = 100;
let homeBoardMode = null;
const active = id => /^00000000-0000-4000-8000-00000000000[1-9]$/.test(id) || id === person(10);
const name = id => `친구${Number(id.slice(-2))}`;
const joined = p => ({ ...p, author_name: name(p.author_id), comment_count: comments.filter(c => c.post_id === p.id && !c.deleted_at).length });
const list = p => { const row=joined(p); return Object.fromEntries(Object.entries(row).filter(([key])=>key!=="content"&&key!=="deleted_at")); };
function reset() { posts = Array.from({length:13},(_,i)=>({id:i+1,author_id:person(1),title:`기존 이야기 ${i+1}`,content:`본문 검색 단어 ${i+1}`,post_type:"general",is_pinned:false,created_at:new Date(Date.now()-i*1000).toISOString(),updated_at:new Date(Date.now()-i*1000).toISOString(),deleted_at:null})); comments=[];seq=100; }
reset();
const extras = boardExtras({ posts:()=>posts,comments:()=>comments,active,now });
const project = projectFixture({posts:()=>posts,active,now});
const notifications = notificationFixture({posts:()=>posts,comments:()=>comments,active});
posts.push({id:90,author_id:person(1),title:"합성 결정 공지",content:"fixture-decision-body-not-for-home",post_type:"notice",is_pinned:true,created_at:now(),updated_at:now(),deleted_at:null});
posts.push({id:91,author_id:person(1),title:"합성 일반 공지",content:"fixture-notice-body-not-for-home",post_type:"notice",is_pinned:false,created_at:now(),updated_at:now(),deleted_at:null});
posts.find(p=>p.id===91).created_at="2020-01-01T00:00:00Z";
for(const id of [92,93])posts.push({id,author_id:person(1),title:`합성 결정 공지 ${id}`,content:"fixture-decision-body-not-for-home",post_type:"notice",is_pinned:false,created_at:now(),updated_at:now(),deleted_at:null});
http.createServer(async (req,res)=>{
 const url=new URL(req.url,"http://127.0.0.1:3103"),chunks=[];for await(const chunk of req)chunks.push(chunk);const raw=Buffer.concat(chunks),body=raw.length&&(!url.pathname.startsWith('/storage/v1/')||req.method==='DELETE')?JSON.parse(raw.toString()):{};
 const json=(data,status=200)=>{notifications.captureBoard(url.pathname.split('/').at(-1),body,data,status);return res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(data));};
 const fail=(code,status=400)=>json({code,message:"fixture rejection"},status);
 if(url.pathname==="/_test"){if(body.reset){reset();extras.reset();homeBoardMode=null;}notifications.configure(body);if(Object.hasOwn(body,"homeBoardMode"))homeBoardMode=body.homeBoardMode;if(body.changePost)Object.assign(posts.find(p=>p.id===body.changePost.id),body.changePost);extras.configure(body);project.configure(body);return json({posts,comments,...extras.stats(),...project.stats(),...notifications.stats()});}
 if(req.headers.apikey==='fixture-only-backend-key'&&await notifications.handle({action:url.pathname.split('/').at(-1),body,json,fail}))return;
 if(extras.handle({req,res,url,raw,body,json,fail}))return;
 if(url.pathname==="/rest/v1/board_posts"&&req.method==="GET"){
  if(req.headers.apikey!=="fixture-only-backend-key")return fail("42501",403);
  if(homeBoardMode==="error")return json({code:"XX000",message:"fixture-private-board-outage"},503);
  if(homeBoardMode==="empty")return json([]);
  let rows=posts.filter(p=>!p.deleted_at);
  for(const [key,value] of url.searchParams){if(value.startsWith('eq.'))rows=rows.filter(p=>String(p[key])===value.slice(3));if(value.startsWith('in.('))rows=rows.filter(p=>value.slice(4,-1).split(',').includes(String(p[key])));if(value.startsWith('not.in.('))rows=rows.filter(p=>!value.slice(8,-1).split(',').includes(String(p[key])));}
  rows.sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id-a.id);
  const fields=url.searchParams.get('select')?.split(',')??['id','title'];return json(rows.slice(0,Number(url.searchParams.get('limit')||rows.length)).map(row=>Object.fromEntries(fields.map(key=>[key,row[key]]))));
 }
 if(url.pathname.startsWith("/rest/v1/rpc/")&&req.headers.apikey==="fixture-only-backend-key"&&project.handle({action:url.pathname.split('/').at(-1),body,json,fail}))return;
 if(!url.pathname.startsWith("/rest/v1/rpc/")||!/(board_|_board_)/.test(url.pathname)){
  const headers=Object.fromEntries(Object.entries(req.headers).filter(([k])=>!['host','connection','content-length'].includes(k)));
  try {
   const upstream=await fetch("http://127.0.0.1:3102"+req.url,{method:req.method,headers,...(raw.length?{body:raw}:{} )});
   if (res.destroyed) return;
   const bytes=Buffer.from(await upstream.arrayBuffer());
   try{await notifications.captureRemote(url,body,JSON.parse(bytes.toString()),upstream.status);}catch{}
   res.writeHead(upstream.status,Object.fromEntries(upstream.headers));return res.end(bytes);
  } catch { res.destroy(); return; }
 }
 if(req.headers.apikey!=="fixture-only-backend-key")return fail("42501",403);
 const action=url.pathname.split('/').at(-1),id=Number(body.p_id),postId=Number(body.p_post_id), actor=body.p_actor_id, admin=body.p_is_admin;
 const target=posts.find(p=>p.id===id&&!p.deleted_at);
 if(action==='get_board_page'){
  const q=String(body.p_search||'').toLowerCase(),matches=posts.filter(p=>!p.deleted_at&&(!q||p.title.toLowerCase().includes(q)||p.content.toLowerCase().includes(q))).sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id-a.id),regular=matches.filter(p=>!p.is_pinned),page=body.p_page||1;
  return json({pinned:matches.filter(p=>p.is_pinned).map(list),posts:regular.slice((page-1)*10,page*10).map(list),total:regular.length,page,page_size:10});
 }
 if(action==='get_board_post')return json(target?joined(target):null);
 if(action==='get_board_comments'){
  if(!posts.some(p=>p.id===postId&&!p.deleted_at))return fail('P4040');
  const page=body.p_page||1;return json(comments.filter(c=>c.post_id===postId&&!c.deleted_at).slice((page-1)*30,page*30).map(c=>({...c,author_name:name(c.author_id)})));
 }
 if(!active(actor))return fail('P4030');
 if(action==='write_board_post'){
  if(!admin&&(body.p_post_type!=='general'||body.p_is_pinned))return fail('P4030');
  if(body.p_id!==null){if(!target)return fail('P4040');if(!admin&&(target.author_id!==actor||target.post_type==='notice'||body.p_post_type!==target.post_type||body.p_is_pinned!==target.is_pinned))return fail('P4030');
   Object.assign(target,{title:body.p_title,content:body.p_content,post_type:body.p_post_type,is_pinned:body.p_is_pinned,updated_at:now()});return json({id:target.id});}
  const post={id:++seq,author_id:actor,title:body.p_title,content:body.p_content,post_type:body.p_post_type,is_pinned:body.p_is_pinned,created_at:now(),updated_at:now(),deleted_at:null};posts.push(post);return json({id:post.id});
 }
 if(action==='delete_board_post'){if(!target)return fail('P4040');if(!admin&&(target.author_id!==actor||target.post_type==='notice'))return fail('P4030');target.deleted_at=now();return json({success:true});}
 const parent=posts.find(p=>p.id===postId&&!p.deleted_at);if(!parent)return fail('P4040');
 if(action==='create_board_comment'){const comment={id:++seq,post_id:postId,author_id:actor,content:body.p_content,created_at:now(),updated_at:now(),deleted_at:null};comments.push(comment);return json({id:comment.id});}
 if(action==='edit_board_comment'){
  const target=comments.find(c=>c.id===id&&c.post_id===postId&&!c.deleted_at);if(!target)return fail('P4040');
  if(target.author_id!==actor)return fail('P4030');
  if(typeof body.p_content!=='string'||Array.from(body.p_content).length>2000||!body.p_content.trim())return fail('22023');
  target.content=body.p_content.trim();target.updated_at=now();return json({id:target.id,content:target.content,updated_at:target.updated_at});
 }
 if(action==='delete_board_comment'){const target=comments.find(c=>c.id===id&&c.post_id===postId&&!c.deleted_at);if(!target)return fail('P4040');if(!admin&&target.author_id!==actor)return fail('P4030');target.deleted_at=now();return json({success:true});}
 return fail('PGRST202');
}).listen(3103,'127.0.0.1',()=>console.log('Board local protocol fixture ready (no production data).'));
