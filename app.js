'use strict';
const PROJECT='https://pnoaohkzecloolthkhsi.supabase.co';
// Publishable client key: authorization is enforced by Supabase RLS, never by this key.
const PUBLIC_KEY='sb_publishable_JDygRG7N8mFckIOh9tmJ5A_NE_zpXU0';
const $=id=>document.getElementById(id); let db; let needsPassword=/[&#]type=(invite|recovery)/.test(location.hash); if(needsPassword) sessionStorage.setItem('vertice_password_setup','1'); needsPassword=needsPassword||sessionStorage.getItem('vertice_password_setup')==='1';
const status=(s)=>{$('status').textContent=s};
function toAuthEmail(value){const login=value.trim().toLowerCase();if(login.includes('@'))return login;if(!/^vtx[a-z2-9]{8}$/.test(login))return login;return `${login}@accounts.vertice.invalid`} let playbackQueue=[];let playbackIndex=-1;let playbackTitle='';let playbackRequest=0;
async function refresh(){
 const {data:{session},error}=await db.auth.getSession();
 if(error){status('Não foi possível verificar a sessão. Tenta novamente.');return}
 if(session?.user?.user_metadata?.vertice_temp_password){needsPassword=true;sessionStorage.setItem('vertice_password_setup','1')}
 $('loginPanel').hidden=!!session;$('passwordPanel').hidden=!session||!needsPassword;$('catalog').hidden=!session||needsPassword;$('logout').hidden=!session;
 $('adminPanel').hidden=true; $('seriesList').replaceChildren(); if(!session){status('');return} if(needsPassword){status('');return}
 $('account').textContent=session.user.user_metadata?.username||session.user.email||''; await loadAdmin(session); status('A verificar o teu acesso…');
 const {data:access,error:ae}=await db.from('user_access').select('status,expires_at').eq('user_id',session.user.id).maybeSingle();
 if(ae){status('Não foi possível verificar o acesso. Tenta novamente.');return}
 if(!access||access.status!=='active'||(access.expires_at&&new Date(access.expires_at)<=new Date())){status('Esta conta ainda não tem acesso ativo. Contacta o administrador da VÉRTICE.');return}
 const {data:series,error:se}=await db.from('series').select('id,title,synopsis,category,cover_url').eq('status','published').order('created_at');
 if(se){status('Não foi possível carregar as séries. Tenta novamente.');return}
 if(!series.length){status('Ainda não há séries publicadas.');return}
 status(''); for(const item of series){
  const {data:eps,error:ee}=await db.from('episodes').select('id,title,season,episode_number,storage_path').eq('series_id',item.id).eq('published',true).order('season').order('episode_number');
  const card=document.createElement('article');card.className='card';const cover=document.createElement('div');cover.className='cover';if(item.cover_url){cover.style.backgroundImage=`linear-gradient(0deg,#100d14aa,transparent),url("${item.cover_url}")`;cover.setAttribute('role','img');cover.setAttribute('aria-label','Capa de '+item.title)}else cover.textContent='VÉRTICE';
  const info=document.createElement('div');info.className='series-info';const label=document.createElement('p');label.className='eyebrow';label.textContent=item.category||'SÉRIE';const title=document.createElement('h3');title.textContent=item.title;info.append(label,title);
  const details=document.createElement('details');details.className='episode-details';const summary=document.createElement('summary');summary.textContent='Abrir série';details.append(summary);cover.style.cursor='pointer';cover.addEventListener('click',()=>{details.open=!details.open});
  const synopsis=document.createElement('p');synopsis.className='small';synopsis.textContent=item.synopsis||'Histórias para ver a qualquer hora.';details.append(synopsis);if(!ee){const count=document.createElement('p');count.className='small';count.textContent=`${eps.length} episódio${eps.length===1?'':'s'}`;details.append(count)}
  if(ee){const p=document.createElement('p');p.className='small';p.textContent='Não foi possível carregar os episódios.';details.append(p)}else if(!eps.length){const p=document.createElement('p');p.className='small';p.textContent='Ainda não há episódios publicados.';details.append(p)}else for(let i=0;i<eps.length;i++){const ep=eps[i],button=document.createElement('button');button.className='primary episode-button';button.textContent=`▶  Temporada ${ep.season} · Episódio ${ep.episode_number}`;button.onclick=()=>play(ep,item.title,eps,i,true);details.append(button)}
  info.append(details);card.append(cover,info);$('seriesList').append(card)
 }
}
async function loadAdmin(session){
 const {data:admin,error}=await db.from('vertice_admins').select('user_id').eq('user_id',session.user.id).maybeSingle();
 if(error||!admin)return;
 const {data:series,error:se}=await db.from('series').select('id,title,status').order('title');
 $('adminPanel').hidden=false;const episodeSelect=$('adminSeries'),coverOptions=$('coverSeriesOptions');episodeSelect.replaceChildren();coverOptions.replaceChildren();
 if(se||!series?.length){const opt=document.createElement('option');opt.textContent=se?'Não foi possível carregar as séries':'Não há séries disponíveis';opt.value='';episodeSelect.append(opt);coverOptions.textContent=se?'Não foi possível carregar as séries.':'Ainda não há séries para editar.';return}
 for(const item of series){const opt=document.createElement('option');opt.value=item.id;opt.textContent=item.title+(item.status==='draft'?' (rascunho)':'');episodeSelect.append(opt);
  const label=document.createElement('label');label.className='cover-choice';const radio=document.createElement('input');radio.type='radio';radio.name='coverSeries';radio.value=item.id;radio.required=true;const text=document.createElement('span');text.textContent=item.title+(item.status==='draft'?' (rascunho)':'');label.append(radio,text);coverOptions.append(label)}
}
async function createQuickAccess(e){
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type=submit]'),out=$('quickStatus'),box=$('quickCredentials'),days=Number($('quickMonths').value);box.hidden=true;button.disabled=true;out.textContent='A criar ID e senha temporária…';
 try{
  const {data:current,error:refreshError}=await db.auth.refreshSession();
  if(refreshError||!current?.session?.access_token)throw Error('A tua sessão terminou. Sai e volta a entrar como administrador.');
  const {data,error}=await db.functions.invoke('admin-create-customer',{headers:{Authorization:`Bearer ${current.session.access_token}`},body:{days}});
  if(error){let details;try{details=await error.context.json()}catch{};if(error.context?.status===401)throw Error('Sessão inválida ou expirada. Sai e volta a entrar como administrador.');throw Error(details?.error||'Não foi possível criar o acesso. Verifica a ligação e tenta novamente.')}
  if(data?.error)throw Error(data.error);if(!data?.username||!data?.password||!data?.expires_at)throw Error('Resposta incompleta. Não repitas sem verificar se a conta foi criada.');
  form.reset();$('issuedUsername').value=data.username;$('issuedPassword').value=data.password;$('issuedExpiry').value=new Date(data.expires_at).toLocaleDateString('pt-PT');box.hidden=false;out.textContent='Acesso individual criado e ativado.'
 }catch(err){out.textContent=err.message||'Não foi possível criar o acesso.'}finally{button.disabled=false}
}
async function manageAccess(e){
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type=submit]'),out=$('accessResult'),login=$('accessEmail').value.trim().toLowerCase(),accessStatus=$('accessStatus').value,expiryValue=$('accessExpiry').value;
 let expiresAt=null;if(expiryValue){const d=new Date(expiryValue);if(Number.isNaN(d.getTime())){out.textContent='Confirma a data de validade.';return}expiresAt=d.toISOString()}
 button.disabled=true;out.textContent='A guardar…';
 try{const {data,error}=await db.rpc('admin_set_vertice_access',{p_email:login,p_status:accessStatus,p_expires_at:expiresAt});if(error)throw Error('Não foi possível atualizar o acesso. Confirma o ID/email e tenta novamente.');if(data!==true)throw Error('Não foi possível atualizar o acesso. A conta não foi encontrada.');out.textContent=accessStatus==='active'?'Acesso ativado para este ID.':'Acesso desativado.';form.reset()}catch(err){out.textContent=err.message||'Não foi possível guardar o acesso.'}finally{button.disabled=false}
}
async function createSeries(e){
 e.preventDefault();const form=e.currentTarget,button=form.querySelector('button'),out=$('seriesStatus'),title=$('seriesTitle').value.trim(),synopsis=$('seriesSynopsis').value.trim(),category=$('seriesCategory').value.trim(),year=$('seriesYear').value,cover=$('seriesCover').files[0];
 if(!title||!synopsis||!category){out.textContent='Preenche o título, a sinopse e a categoria.';return}
 if(cover&&cover.size>5242880){out.textContent='A capa ultrapassa o limite de 5 MB.';return}
 const mimeMap={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};if(cover&&!mimeMap[cover.type]){out.textContent='A capa deve estar em JPG, PNG ou WebP.';return}
 button.disabled=true;out.textContent='A criar série…';let uploadedPath=null;
 try{const {data:{session}}=await db.auth.getSession();if(!session)throw Error('A sessão terminou. Entra novamente.');const id='SER-'+crypto.randomUUID();let coverUrl=null;
 if(cover){uploadedPath='admin/'+session.user.id+'/covers/'+id+'/'+crypto.randomUUID()+'.'+mimeMap[cover.type];out.textContent='A enviar a capa…';const {error:up}=await db.storage.from('vertice-covers').upload(uploadedPath,cover,{contentType:cover.type,upsert:false});if(up)throw Error('Não foi possível enviar a capa. Verifica o formato e tenta novamente.');const {data:publicData}=db.storage.from('vertice-covers').getPublicUrl(uploadedPath);coverUrl=publicData.publicUrl}
 const row={id,title,synopsis,category,language:'Português',release_year:year?Number(year):null,status:'published',featured:false,cover_url:coverUrl};const {error}=await db.from('series').insert(row);if(error)throw Error('Não foi possível guardar a série. Verifica os campos e tenta novamente.');uploadedPath=null;form.reset();out.textContent='Série criada e publicada. Já podes escolher essa série no formulário de episódio.';await refresh();out.textContent='Série criada e publicada. Já podes escolher essa série no formulário de episódio.'
 }catch(err){if(uploadedPath)await db.storage.from('vertice-covers').remove([uploadedPath]);out.textContent=err.message||'Não foi possível concluir a criação da série.'}finally{button.disabled=false}
}
async function editCover(e){
 e.preventDefault();const form=e.currentTarget,out=$('coverStatus'),button=form.querySelector('button'),file=$('coverFile').files[0],id=document.querySelector('input[name=coverSeries]:checked')?.value;
 const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
 if(!id||!file||!types[file.type]||file.size>5242880){out.textContent='Escolhe uma série e uma imagem JPG, PNG ou WebP de até 5 MB.';return}
 button.disabled=true;let path=null;
 try{const {data:{session}}=await db.auth.getSession();if(!session)throw Error('A sessão terminou. Entra novamente.');path='admin/'+session.user.id+'/covers/'+id+'/'+crypto.randomUUID()+'.'+types[file.type];out.textContent='A enviar a capa…';const {error:uploadError}=await db.storage.from('vertice-covers').upload(path,file,{contentType:file.type,upsert:false});if(uploadError)throw Error('Não foi possível enviar a capa. Tenta novamente.');const {data}=db.storage.from('vertice-covers').getPublicUrl(path);const {data:updated,error}=await db.from('series').update({cover_url:data.publicUrl}).eq('id',id).select('id');if(error||!updated?.length)throw Error('Não foi possível guardar a capa da série.');path=null;form.reset();await refresh();out.textContent='Capa guardada com sucesso.';
 }catch(err){if(path)await db.storage.from('vertice-covers').remove([path]);out.textContent=err.message||'Não foi possível guardar a capa.'}finally{button.disabled=false}
}
async function uploadEpisode(e){
 e.preventDefault();const out=$('uploadStatus'),form=e.currentTarget,button=form.querySelector('button'),file=$('adminFile').files[0];
 if(!file)return;if(file.size>52428800){out.textContent='O vídeo ultrapassa o limite de 50 MB. Escolhe um ficheiro menor.';return}
 if(file.type&&file.type!=='video/mp4'){out.textContent='Escolhe um vídeo MP4.';return}
 const {data:{session}}=await db.auth.getSession();if(!session){out.textContent='A sessão terminou. Entra novamente.';return}
 const series=$('adminSeries').value,season=Number($('adminSeason').value),number=Number($('adminEpisode').value);
 if(!series||!Number.isInteger(season)||season<1||!Number.isInteger(number)||number<1){out.textContent='Preenche a série, temporada e número do episódio.';return}
 button.disabled=true;out.textContent='A verificar o episódio…';
 try{
  const {data:existing,error:checkError}=await db.from('episodes').select('id').eq('series_id',series).eq('season',season).eq('episode_number',number).maybeSingle();
  if(checkError)throw Error('Não foi possível verificar se o episódio já existe.');
  if(existing)throw Error('Esse número de episódio já existe nesta temporada.');
  const uid=crypto.randomUUID();const path='admin/'+session.user.id+'/'+uid+'.mp4';
  out.textContent='A enviar o vídeo. Mantém esta página aberta até terminar…';
  const {error:up}=await db.storage.from('vertice-videos').upload(path,file,{contentType:'video/mp4',upsert:false});
  if(up)throw Error('Não foi possível enviar o vídeo. Verifica a ligação, o formato e o limite de 50 MB.');
  out.textContent='Vídeo enviado. A guardar os dados do episódio…';
  const published=true;
  const {error:save}=await db.from('episodes').insert({id:'EP-'+uid,series_id:series,season:season,episode_number:number,title:'Episódio '+number,storage_path:path,published:published});
  if(save)throw Error('O vídeo foi enviado, mas não foi possível registar o episódio. Não está disponível no catálogo; contacta o administrador para corrigir.');
  form.reset();$('adminSeason').value=1;out.textContent=published?'Episódio publicado com sucesso.':'Episódio guardado como rascunho; ainda não aparece no catálogo.';
  await refresh();
 }catch(err){out.textContent=err.message||'Não foi possível concluir o envio.'}finally{button.disabled=false}
}
function enterFullscreen(){const el=$('player'),v=$('video');try{if(typeof v.webkitEnterFullscreen==='function'&&v.readyState>0){v.webkitEnterFullscreen();return true}if(!document.fullscreenElement&&el.requestFullscreen){const result=el.requestFullscreen();if(result?.catch)result.catch(()=>{});return true}}catch{}return false}
function updateQueue(){const left=playbackQueue.slice(playbackIndex+1);$('queueToggle').textContent=left.length?`A seguir · ${left.length}`:'Episódios vistos';$('queueCount').textContent=left.length?`${left.length} episódio${left.length===1?'':'s'} a seguir`:'Não há mais episódios publicados nesta série.';$('queueList').replaceChildren();for(let j=0;j<left.length;j++){const ep=left[j];const b=document.createElement('button');b.className='queue-item';b.textContent=`▶ Temporada ${ep.season} · Episódio ${ep.episode_number}`;b.onclick=()=>play(ep,playbackTitle,playbackQueue,playbackIndex+j+1,false);$('queueList').append(b)}}
async function play(ep,title,queue,index,fromClick){if(!ep.storage_path){status('Este episódio ainda não está disponível.');return}if(fromClick){$('overlay').hidden=false;$('queuePanel').hidden=true;$('queueToggle').setAttribute('aria-expanded','false');enterFullscreen()}$('video').pause();const request=++playbackRequest;$('playerStatus').textContent='A preparar o episódio…';const {data,error}=await db.storage.from('vertice-videos').createSignedUrl(ep.storage_path,1800);if(request!==playbackRequest)return;if(error||!data?.signedUrl){$('playerStatus').textContent='Não foi possível abrir o episódio. Verifica a tua ligação e o acesso.';return}playbackQueue=queue;playbackIndex=index;playbackTitle=title;$('videoTitle').textContent=title+' · '+ep.title;const v=$('video');v.src=data.signedUrl;$('overlay').hidden=false;updateQueue();status('');$('playerStatus').textContent='';try{await v.play()}catch{if(request===playbackRequest)$('playerStatus').textContent='Toca no vídeo para iniciar a reprodução.'}}
async function playNextEpisode(){if(playbackIndex+1>=playbackQueue.length){$('queueToggle').textContent='Fim da série';$('playerStatus').textContent='Chegaste ao fim dos episódios disponíveis.';return}const next=playbackQueue[playbackIndex+1];await play(next,playbackTitle,playbackQueue,playbackIndex+1,false)}
window.addEventListener('DOMContentLoaded',()=>{if(!window.supabase){status('Não foi possível iniciar a aplicação. Verifica a ligação e recarrega.');return}db=window.supabase.createClient(PROJECT,PUBLIC_KEY);$('uploadForm').addEventListener('submit',uploadEpisode);$('accessForm').addEventListener('submit',manageAccess);$('quickAccessForm').addEventListener('submit',createQuickAccess);$('copyCredentials').onclick=async()=>{const txt=`ID de utilizador: ${$('issuedUsername').value}\nSenha temporária: ${$('issuedPassword').value}\nVálido até: ${$('issuedExpiry').value}`;try{await navigator.clipboard.writeText(txt);$('quickStatus').textContent='Dados copiados. Envia ao cliente em privado.'}catch{$('quickStatus').textContent='Seleciona e copia os dados apresentados.'}};$('seriesForm').addEventListener('submit',createSeries);$('coverForm').addEventListener('submit',editCover);$('loginForm').addEventListener('submit',async e=>{e.preventDefault();let b=e.currentTarget.querySelector('button');b.disabled=true;status('A entrar…');const {error}=await db.auth.signInWithPassword({email:toAuthEmail($('email').value),password:$('password').value});b.disabled=false;if(error){status('Não foi possível entrar. Confirma o ID ou email e a palavra-passe.');return}$('password').value='';await refresh()});$('passwordForm').onsubmit=async e=>{e.preventDefault();const p=$('newPassword').value;if(p!==$('confirmPassword').value){status('As palavras-passe não coincidem.');return}const button=e.currentTarget.querySelector('button');button.disabled=true;const {error}=await db.auth.updateUser({password:p,data:{vertice_temp_password:false}});button.disabled=false;if(error){status('Não foi possível guardar a palavra-passe. Tenta novamente.');return}e.currentTarget.reset();needsPassword=false;sessionStorage.removeItem('vertice_password_setup');await refresh()};$('logout').onclick=async()=>{closeVideo();needsPassword=false;sessionStorage.removeItem('vertice_password_setup');await db.auth.signOut();await refresh()};$('close').onclick=closeVideo;$('queueToggle').onclick=()=>{const p=$('queuePanel');p.hidden=!p.hidden;$('queueToggle').setAttribute('aria-expanded',String(!p.hidden))};$('video').addEventListener('ended',playNextEpisode);$('fullscreen').onclick=async()=>{const v=$('video');if(typeof v.webkitEnterFullscreen==='function'){v.webkitEnterFullscreen();return}const el=$('player');try{if(!document.fullscreenElement&&el.requestFullscreen)await el.requestFullscreen();else if(!document.fullscreenElement&&v.requestFullscreen)await v.requestFullscreen();else if(document.fullscreenElement)await document.exitFullscreen()}catch{status('O navegador não disponibilizou o ecrã inteiro neste momento. Usa o botão de ecrã inteiro do próprio vídeo.')}};$('overlay').onclick=e=>{if(e.target===$('overlay'))closeVideo()};refresh()});
function closeVideo(){playbackRequest++;if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(()=>{});$('video').pause();$('video').removeAttribute('src');$('video').load();$('overlay').hidden=true;$('playerStatus').textContent=''}
