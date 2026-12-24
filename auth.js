'use strict';
// Only a publishable key is used in the client. The PIN is never stored here.
window.KpiAuth=(()=>{
 const {url,publishableKey}=window.KPI_CONFIG;
 const key='maxou-kpi-supabase-session-v1';
 const el=id=>document.getElementById(id);
 let session=null,refreshing=null,onChange=async()=>{};
 function save(value){
  session=value;
  try{if(value)localStorage.setItem(key,JSON.stringify(value));else localStorage.removeItem(key)}catch{}
 }
 async function request(path,body,token){
  const res=await fetch(url+path,{method:'POST',cache:'no-store',credentials:'omit',
   headers:{apikey:publishableKey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
   body:JSON.stringify(body)});
  let json;try{json=await res.json()}catch{json={}}
  if(!res.ok){const error=new Error(json.message||json.msg||json.error_description||json.error||'Connexion indisponible.');error.status=res.status;throw error}
  return json;
 }
 function parseSession(result){
  if(!result.access_token||!result.refresh_token)throw Error('Connexion invalide.');
  return {access_token:result.access_token,refresh_token:result.refresh_token,expires_at:result.expires_at||Math.floor(Date.now()/1000)+(result.expires_in||3600)};
 }
 async function refresh(force=false){
  if(!session)throw Error('Reconnecte-toi pour accéder à tes données.');
  if(!force&&session.expires_at>Date.now()/1000+60)return session.access_token;
  if(!refreshing)refreshing=(async()=>{
   try{const result=await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh_token});save(parseSession(result));return session.access_token}
   catch(e){if(e.status===400||e.status===401||e.status===403)save(null);throw e}
   finally{refreshing=null}
  })();
  return refreshing;
 }
 async function rpc(name,args){
  try{
   const token=await refresh();
   try{return await request('/rest/v1/rpc/'+name,args,token)}
   catch(e){if(e.status!==401)throw e;return await request('/rest/v1/rpc/'+name,args,await refresh(true))}
  }catch(e){
   if(!session){await onChange(false);showError('Session expirée. Reconnecte-toi.')}
   throw e
  }
 }
 function showError(text){el('loginError').textContent=text;el('loginError').hidden=!text}
 async function start(callback){
  onChange=callback;
  el('loginForm').onsubmit=async e=>{
   e.preventDefault();showError('');
   el('loginButton').disabled=true;el('loginButton').textContent='Connexion…';
   try{
    const result=await request('/auth/v1/token?grant_type=password',{email:el('email').value.trim(),password:el('password').value});
    save(parseSession(result));el('password').value='';await onChange(true);
   }catch(e){showError('Connexion impossible : '+(e.status===400||e.status===401?'identifiants incorrects ou compte non confirmé.':e.message))}
   finally{el('loginButton').disabled=false;el('loginButton').textContent='Se connecter'}
  };
  el('logout').onclick=async()=>{
   const token=session?.access_token;save(null);await onChange(false);
   if(token)try{await request('/auth/v1/logout?scope=local',{},token)}catch{}
  };
  try{session=JSON.parse(localStorage.getItem(key)||'null')}catch{}
  if(session){
   el('loginButton').disabled=true;
   try{await refresh();await onChange(true)}
   catch(e){await onChange(false);showError('Reconnecte-toi pour retrouver ton historique.')}
   finally{el('loginButton').disabled=false}
  }else await onChange(false);
 }
 return {start,rpc};
})();
