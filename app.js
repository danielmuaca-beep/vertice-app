'use strict';
const PROJECT='https://pnoaohkzecloolthkhsi.supabase.co';
// Publishable client key: authorization is enforced by Supabase RLS, never by this key.
const PUBLIC_KEY='sb_publishable_JDygRG7N8mFckIOh9tmJ5A_NE_zpXU0';
const $=id=>document.getElementById(id); let db; let needsPassword=/[&#]type=(invite|recovery)/.test(location.hash); if(needsPassword) sessionStorage.setItem('vertice_password_setup','1'); needsPassword=needsPassword||sessionStorage.getItem('vertice_password_setup')==='1';
const status=(s)=>{$('status').textContent=s};
async function refresh(){
 const {data:{session},error}=await db.auth.getSession();
 if(error){status('Não foi possível verificar a sessão. Tenta novamente.');return}
 $('loginPanel').hidden=!!session;$('passwordPanel').hidden=!session||!needsPassword;$('catalog').hidden=!session||needsPassword;$('logout').hidden=!session;
 $('seriesList').replaceChildren(); if(!session){status('');return} if(needsPassword){status('');return}
 $('account').textContent=session.user.email||'';status('A verificar o teu acesso…');
 const {data:access,error:ae}=await db.from('user_access').select('status,expires_at').eq('user_id',session.user.id).maybeSingle();
 if(ae){status('Não foi possível verificar o acesso. Tenta novamente.');return}
 if(!access||access.status!=='active'||(access.expires_at&&new Date(access.expires_at)<=new Date())){status('Esta conta ainda não tem acesso ativo. Contacta o administrador da VÉRTICE.');return}
 const {data:series,error:se}=await db.from('series').select('id,title,synopsis,category').eq('status','published').order('created_at');
 if(se){status('Não foi possível carregar as séries. Tenta novamente.');return}
 if(!series.length){status('Ainda não há séries publicadas.');return}
 status(''); for(const item of series){
  const {data:eps,error:ee}=await db.from('episodes').select('id,title,season,episode_number,storage_path').eq('series_id',item.id).eq('published',true).order('episode_number');
  let card=document.createElement('article');card.className='card';let cover=document.createElement('div');cover.className='cover';cover.textContent='VÉRTICE';let info=document.createElement('div');let label=document.createElement('p');label.className='eyebrow';label.textContent=item.category||'SÉRIE';let title=document.createElement('h3');title.textContent=item.title;let desc=document.createElement('p');desc.className='small';desc.textContent=item.synopsis||'Histórias para ver a qualquer hora.';info.append(label,title,desc);
  if(ee){let p=document.createElement('p');p.textContent='Não foi possível carregar os episódios.';info.append(p)}else if(!eps.length){let p=document.createElement('p');p.textContent='Sem episódios publicados.';info.append(p)}else for(const ep of eps){let b=document.createElement('button');b.className='primary';b.textContent=`▶  Temporada ${ep.season} · Episódio ${ep.episode_number}`;b.onclick=()=>play(ep,item.title,b);info.append(b)}card.append(cover,info);$('seriesList').append(card)
 }
}
async function play(ep,title,button){if(!ep.storage_path){status('Este episódio ainda não está disponível.');return}button.disabled=true;status('A preparar o vídeo…');const {data,error}=await db.storage.from('vertice-videos').createSignedUrl(ep.storage_path,1800);button.disabled=false;if(error||!data?.signedUrl){status('Não foi possível abrir o episódio. Verifica a tua ligação e o acesso.');return}$('videoTitle').textContent=title+' · '+ep.title;$('video').src=data.signedUrl;$('overlay').hidden=false;status('');$('video').play().catch(()=>{});}
window.addEventListener('DOMContentLoaded',()=>{if(!window.supabase){status('Não foi possível iniciar a aplicação. Verifica a ligação e recarrega.');return}db=window.supabase.createClient(PROJECT,PUBLIC_KEY);$('loginForm').addEventListener('submit',async e=>{e.preventDefault();let b=e.currentTarget.querySelector('button');b.disabled=true;status('A entrar…');const {error}=await db.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});b.disabled=false;if(error){status('Não foi possível entrar. Confirma o email e a palavra-passe.');return}$('password').value='';await refresh()});$('passwordForm').onsubmit=async e=>{e.preventDefault();const p=$('newPassword').value;if(p!==$('confirmPassword').value){status('As palavras-passe não coincidem.');return}const button=e.currentTarget.querySelector('button');button.disabled=true;const {error}=await db.auth.updateUser({password:p});button.disabled=false;if(error){status('Não foi possível guardar a palavra-passe. Tenta novamente.');return}e.currentTarget.reset();needsPassword=false;sessionStorage.removeItem('vertice_password_setup');await refresh()};$('logout').onclick=async()=>{closeVideo();needsPassword=false;sessionStorage.removeItem('vertice_password_setup');await db.auth.signOut();await refresh()};$('close').onclick=closeVideo;$('overlay').onclick=e=>{if(e.target===$('overlay'))closeVideo()};refresh()});
function closeVideo(){$('video').pause();$('video').removeAttribute('src');$('video').load();$('overlay').hidden=true}
