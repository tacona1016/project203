import { randomUUID } from "node:crypto";
// Protocol fixture only. Real Trigger/SQL assertions live in the TEMP PostgreSQL suite.
export function notificationFixture({ posts, comments, active }) {
 let schema=false,enabled=false,failure=false,rows=[],events=new Set(),pollsBorn=new Set(),requests=[];
 const types=['board_post','board_comment','presentation_comment','poll'];
 const key=(type,id)=>type+':'+id;
 function emit(type,id,author=null) {
  if(!enabled||events.has(key(type,id)))return;
  events.add(key(type,id));
  for(let n=1;n<=10;n++){const recipient=`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;if(active(recipient)&&recipient!==author)rows.push({id:randomUUID(),recipient,type,sourceId:String(id),createdAt:new Date().toISOString(),readAt:null});}
 }
 async function remote(){return(await fetch('http://127.0.0.1:3102/_test')).json();}
 function configure(body){
  if(body.reset){schema=false;enabled=false;failure=false;rows=[];events=new Set();pollsBorn=new Set();requests=[];}
  const c=body.notifications;if(!c)return;
  if(Object.hasOwn(c,'schema'))schema=c.schema;if(Object.hasOwn(c,'enabled'))enabled=c.enabled;if(Object.hasOwn(c,'failure'))failure=c.failure;
  if(c.seed){for(let i=0;i<c.seed;i++){const id=10000+i;if(!posts().some(p=>p.id===id))posts().push({id,author_id:'00000000-0000-4000-8000-000000000001',title:'합성 알림의 긴 제목입니다 · '.repeat(7)+i,content:'Synthetic fixture only',post_type:'general',is_pinned:false,deleted_at:null,created_at:new Date().toISOString(),updated_at:new Date().toISOString()});emit('board_post',id,'00000000-0000-4000-8000-000000000001');}}
 }
 function captureBoard(action,body,data,status){
  if(!enabled||status>=400)return;
  if(action==='write_board_post'&&body.p_id===null){const p=posts().find(p=>p.id===data.id);if(p)emit('board_post',p.id,p.author_id);}
  if(action==='create_board_comment'){const c=comments().find(c=>c.id===data.id);if(c)emit('board_comment',c.id,c.author_id);}
 }
 async function captureRemote(url,body,data,status){
  if(!enabled||status>=400)return;
  if(url.pathname==='/rest/v1/comments'&&body.participant_id) {const c=Array.isArray(data)?data[0]:data;if(c?.quarter==='2026-q4')emit('presentation_comment',c.id,c.participant_id);}
  const action=url.pathname.split('/').at(-1);
  if(action==='admin_create_poll'){const state=await remote(),p=state.polls.find(p=>p.slug===data.slug);if(p){pollsBorn.add(String(p.id));if(!p.is_hidden)emit('poll',p.id);}}
  if(action==='admin_set_poll_state'){const state=await remote(),p=state.polls.find(p=>p.slug===data.slug);if(p&&!p.is_hidden&&pollsBorn.has(String(p.id)))emit('poll',p.id);}
 }
 function source(type,id,quarters,state){
  const p=posts().find(p=>String(p.id)===String(id)&&!p.deleted_at);
  if(type==='board_post')return p?{title:p.post_type==='notice'?'새 공지사항':'새 게시글',preview:p.title.slice(0,160),href:'/board/'+p.id}:null;
  if(type==='board_comment'){const c=comments().find(c=>String(c.id)===String(id)&&!c.deleted_at),parent=posts().find(p=>p.id===c?.post_id&&!p.deleted_at);return c&&parent?{title:'새 게시판 댓글',preview:parent.title,href:`/board/${parent.id}#comment-${c.id}`}:null;}
  if(type==='presentation_comment'){const c=state.comments.find(c=>String(c.id)===String(id)&&quarters.includes(c.quarter));return c?{title:'발표자료 새 댓글',preview:c.quarter+' 발표자료',href:`/quarter/${c.quarter}#comment-${c.id}`}:null;}
  if(type==='poll'){const p=state.polls.find(p=>String(p.id)===String(id)&&!p.is_hidden);return p?{title:'새 투표',preview:p.title,href:'/polls/'+p.slug}:null;}
  return null;
 }
 async function handle({action,body,json,fail}){
  if(!['get_member_notifications','read_member_notifications','locate_notification_comment'].includes(action))return false;
  if(!schema){fail('PGRST202');return true;}if(failure){json({code:'XX000'},503);return true;}
  const state=await remote(), actor=body.p_actor_id,quarters=body.p_quarters??[];
  if(action!=='locate_notification_comment'&&!state.participants.some(p=>p.id===actor&&p.is_active)){fail('P4030');return true;}
  if(action==='locate_notification_comment'){
   const id=String(body.p_id);
   if(body.p_type==='board_comment'){const c=comments().find(c=>String(c.id)===id&&!c.deleted_at);if(!c||!posts().some(p=>p.id===c.post_id&&!p.deleted_at)){json(null);return true;}const sorted=comments().filter(v=>v.post_id===c.post_id&&!v.deleted_at).sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id-b.id);json({postId:String(c.post_id),page:Math.floor(sorted.indexOf(c)/30)+1});return true;}
   const c=state.comments.find(c=>String(c.id)===id&&quarters.includes(c.quarter));if(!c){json(null);return true;}const sorted=state.comments.filter(v=>v.quarter===c.quarter).sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id-a.id);json({quarter:c.quarter,offset:Math.floor(sorted.indexOf(c)/20)*20});return true;
  }
  requests.push({action,actor,type:body.p_type,sourceIds:body.p_source_ids});
  if(action==='get_member_notifications'){
   const visible=rows.filter(r=>r.recipient===actor&&!r.readAt).map(r=>({...r,source:source(r.type,r.sourceId,quarters,state)})).filter(r=>r.source).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));
   json({available:enabled,unreadCount:enabled?visible.length:0,items:enabled?visible.slice(0,20).map(r=>({id:r.id,type:r.type,sourceId:r.sourceId,createdAt:r.createdAt,readAt:r.readAt,...r.source})):[]});return true;
  }
  if(!enabled){fail('55000');return true;}
  let selected,href=null,acceptedSourceIds=[];
  if(body.p_notification_id){const r=rows.find(r=>r.id===body.p_notification_id&&r.recipient===actor),s=r&&source(r.type,r.sourceId,quarters,state);if(!r||!s){fail('P4040');return true;}selected=[r];href=s.href;}
  else{const ids=body.p_source_ids;if(!types.includes(body.p_type)||!Array.isArray(ids)||!ids.length||ids.length>50){fail('22023');return true;}const eligible=ids.filter(id=>source(body.p_type,id,quarters,state));if(!eligible.length){fail('P4040');return true;}acceptedSourceIds=eligible.map(String);selected=rows.filter(r=>r.recipient===actor&&r.type===body.p_type&&acceptedSourceIds.includes(r.sourceId));}
  const changed=selected.filter(r=>!r.readAt);for(const r of changed)r.readAt=new Date().toISOString();json({href,readIds:changed.map(r=>r.id),changed:changed.length,acceptedSourceIds});return true;
 }
 return{configure,captureBoard,captureRemote,handle,stats:()=>({notificationRows:rows,notificationRequests:requests})};
}
