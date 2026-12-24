'use strict';
const $=id=>document.getElementById(id);
const products=[{id:1,code:'01T',color:'#70aaf1'},{id:2,code:'02ER',color:'#59c6bc'},{id:3,code:'03ER',color:'#f5ba66'},{id:4,code:'04T',color:'#c7a4fb'},{id:5,code:'05T',color:'#f28da5'}];
const months=['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const short=['Jan.','Fév.','Mars','Avr.','Mai','Juin','Juil.','Août','Sept.','Oct.','Nov.','Déc.'];
const fmt=n=>n==null?'–':n.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2});
const mean=rs=>rs.length?rs.reduce((s,r)=>s+r[2],0)/rs.length:null;
const status=v=>v==null?'empty':v<10?'good':'bad';
// A fixed diverging color scale: maximum intensity 10 units away from target.
const colorStops=[0,1,2,4,7,10];
const greenScale=['#e4f0e2','#d3e6d2','#bcdbbd','#9bc99f','#76ac7f','#52865e'];
const redScale=['#f6e1de','#efd0ce','#e8b9b9','#d99b9f','#c17880','#a75260'];
const rgbFromHex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const hexFromRgb=rgb=>'#'+rgb.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
function luminance(rgb){
 return rgb.map(v=>{const s=v/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
function resultColor(v){
 if(v==null||!Number.isFinite(v))return null;
 const colors=v<10?greenScale:redScale;
 const d=Math.min(10,Math.abs(v-10));
 let i=colorStops.findIndex(stop=>stop>=d);
 if(i===0)i=1;
 const fraction=(d-colorStops[i-1])/(colorStops[i]-colorStops[i-1]);
 const start=rgbFromHex(colors[i-1]),end=rgbFromHex(colors[i]);
 const rgb=start.map((c,k)=>Math.round(c+(end[k]-c)*fraction));
 const dark=v<10?[21,41,27]:[55,27,34],white=[255,255,255],black=[0,0,0];
 // Keep numerals comfortably readable at the strongest colors.
 let ink=contrast(rgb,dark)>=4.5?dark:contrast(rgb,white)>=4.5?white:black;
 return {background:hexFromRgb(rgb),foreground:hexFromRgb(ink)};
}
function cellColorAttrs(v){
 const c=resultColor(v);
 return c?' style="--cell-bg:'+c.background+';--cell-fg:'+c.foreground+'"':'';
}
function pointColorAttrs(v){
 const c=resultColor(v);
 return c?' style="--point-fill:'+c.background+'"':'';
}
const p2=n=>String(n).padStart(2,'0');
const dateLabel=s=>s.split('-').reverse().join('/');
const sign=v=>v==null?'–':(v>0?'+':'')+fmt(v);
const blankData=(y,m)=>({rows:[],name:'',recovered:0,skipped:0,emptyYear:y,emptyMonth:m});
let data=blankData();
let storageNotice='',cloudReady=false,loadingHistory=true;
async function requestHistory(body){
 const action=body?.action;
 const rpc=action==='import'?'kpi_import_history':action==='clear'?'kpi_clear_history':'kpi_get_history';
 const args=action==='import'?{p_data:body.data}:action==='clear'?{p_pin:body.pin,p_year:body.year,p_month:body.month}:{};
 const json=await KpiAuth.rpc(rpc,args);
 if(json?.ok===false)throw Error(json.error||'Opération impossible.');
 if(!json?.initialized||!Array.isArray(json.data?.rows))throw Error('Historique indisponible.');
 return json;
}
function applyHistory(value,resetPeriod){
 data=value;
 const years=availableYears();
 if(resetPeriod||!years.includes(year)){year=years[0]||data.emptyYear||String(new Date().getFullYear());month=latestMonth(year)||data.emptyMonth||new Date().getMonth()+1;trendMode='all'}
}
async function loadHistory(){
 loadingHistory=true;cloudReady=false;storageNotice='';render();
 try{
  let result=await requestHistory();
  if(!result.initialized||!Array.isArray(result.data?.rows))throw Error('Historique indisponible.');
  applyHistory(result.data,true);cloudReady=true;storageNotice='Historique sauvegardé';
 }catch(err){
  storageNotice='Connexion impossible : '+err.message+(data.rows.length?' · Dernières mesures chargées.':'');
 }finally{loadingHistory=false;render()}
}
const availableYears=()=>[...new Set(data.rows.map(r=>r[0].slice(0,4)))].sort().reverse();
const latestMonth=y=>{const dates=data.rows.filter(r=>r[0].startsWith(y+'-')).map(r=>r[0]).sort();return dates.length?+dates.at(-1).slice(5,7):null};
let year=availableYears()[0]||data.emptyYear||String(new Date().getFullYear()),month=latestMonth(year)||data.emptyMonth||new Date().getMonth()+1,view='annual';
let importing=false,trendMode='all';
function getYearRows(){return data.rows.filter(r=>r[0].startsWith(year+'-'))}
function getMonthRows(){return getYearRows().filter(r=>r[0].slice(5,7)===p2(month))}
function periodRows(){return view==='annual'?getYearRows():getMonthRows()}
function renderOptions(){
 const ys=availableYears();
 const opts=(ys.length?ys:[year]).map(y=>'<option>'+y+'</option>').join('');
 for(const id of ['year','trendYearSelect']){
  $(id).innerHTML=opts;$(id).value=year;$(id).disabled=!ys.length;
 }
 $('clear').disabled=importing||loadingHistory||!cloudReady||!data.rows.length;
 $('uploadButton').disabled=importing||loadingHistory||!cloudReady;
 $('upload').disabled=importing||loadingHistory||!cloudReady;
 $('retrySync').hidden=loadingHistory||cloudReady;
 $('export').disabled=!periodRows().length;
 $('backup').disabled=importing||loadingHistory||!cloudReady||!data.rows.length;
 $('logout').disabled=importing||loadingHistory;
}
function renderSource(){
 const dates=data.rows.map(r=>r[0]).sort();$('source').className='source';
 $('source').textContent=loadingHistory?'Chargement de l’historique enregistré…':dates.length?'Historique · '+data.rows.length.toLocaleString('fr-FR')+' mesures  ·  Du '+dateLabel(dates[0])+' au '+dateLabel(dates.at(-1))+(data.name?'  ·  Dernier import : '+data.name:''):'Aucune donnée chargée. Importe un fichier Excel pour commencer.';
 if(storageNotice&&!loadingHistory)$('source').textContent+=' · '+storageNotice;
 if(!cloudReady&&!loadingHistory)$('source').className='source error';
 $('footnote').textContent='Méthode : moyenne des écarts types de la colonne F, par produit (colonne C) et date (colonne A). La moyenne annuelle utilise toutes les mesures disponibles. Les écarts types manquants sont exclus. Une date vide reprend la dernière date valide de la feuille. L’historique est enregistré dans ta base privée. Une extraction couvrant une année déjà enregistrée la remplace ; pour une extraction partielle, seules les mesures des dates et séries importées sont remplacées.';

}
function matrix(rs,n,annual){
 const groups=Array.from({length:n},(_,i)=>rs.filter(r=>+r[0].slice(annual?5:8,annual?7:10)===i+1))
 function row(p){
 return '<tr><th>'+(p?'CDD'+p:'Moyenne')+'</th>'+groups.map(g=>{
 const a=p?g.filter(r=>r[1]===p):g,v=mean(a)
 return '<td title="'+a.length+' mesure(s)" class="'+status(v)+'"'+cellColorAttrs(v)+'>'+fmt(v)+'</td>'
 }).join('')+'</tr>'}
 return '<table><thead><tr><th>Série</th>'+groups.map((_,i)=>'<th>'+(annual?'<button class="'+(month===i+1?'chosen':'')+'" onclick="month='+(i+1)+';render()">'+short[i]+'</button>':i+1)+'</th>').join('')+'</tr></thead><tbody>'+products.map(p=>row(p.id)).join('')+'</tbody><tfoot>'+row(0)+'</tfoot></table>'
}
function monthlyStats(rows){
 const map=new Map();
 for(const r of rows){
  const key=r[0].slice(0,7),entry=map.get(key)||{sum:0,count:0};
  entry.sum+=r[2];entry.count++;map.set(key,entry);
 }
 return map;
}
function trendSeries(years,rows){
 const grouped=monthlyStats(rows);
 return years.flatMap(y=>months.map((label,i)=>{
  const stat=grouped.get(y+'-'+p2(i+1));
  return {year:y,month:i+1,label,ordinal:+y*12+i,value:stat?stat.sum/stat.count:null,count:stat?.count||0};
 }));
}
function trendAxis(values){
 const low=Math.max(0,Math.min(10,...values)-.35),high=Math.max(10,...values)+.35;
 const rough=(high-low)/5,power=10**Math.floor(Math.log10(rough));
 const step=([1,2,2.5,5,10].find(x=>x*power>=rough)||10)*power;
 return {low:Math.floor(low/step)*step,high:Math.ceil(high/step)*step,step};
}
function dailyTrendSeries(y,m,rows){
 const grouped=new Map();
 for(const r of rows){
  if(!r[0].startsWith(y+'-'+p2(m)+'-'))continue;
  const key=Number(r[0].slice(8,10)),stat=grouped.get(key)||{sum:0,count:0};
  stat.sum+=r[2];stat.count++;grouped.set(key,stat);
 }
 return Array.from({length:new Date(+y,m,0).getDate()},(_,i)=>{
  const stat=grouped.get(i+1);
  return {year:y,month:m,day:i+1,label:(i+1)+' '+months[m-1],ordinal:i+1,value:stat?stat.sum/stat.count:null,count:stat?.count||0};
 });
}
function selectTrendYear(y){
 if(!availableYears().includes(y))return;
 if(year!==y){year=y;month=latestMonth(year)||1}
 trendMode='year';render();$('trendChart').scrollLeft=0;
}
function selectTrendMonth(y,m){
 if(!availableYears().includes(y)||!Number.isInteger(m)||m<1||m>12)return;
 year=y;month=m;trendMode='day';render();$('trendChart').scrollLeft=0;
}
function trendTableHtml(selected,points){
 return '<table aria-label="Moyennes mensuelles globales par année"><thead><tr><th>Année</th>'+short.map(m=>'<th>'+m+'</th>').join('')+'</tr></thead><tbody>'+selected.map(yr=>'<tr><th><button type="button" class="trend-table-year'+(yr===year&&trendMode!=='all'?' is-selected':'')+'" data-trend-year="'+yr+'" aria-label="Afficher l’année '+yr+'">'+yr+'</button></th>'+points.filter(p=>p.year===yr).map(p=>{
 const chosen=trendMode==='day'&&year===p.year&&month===p.month;
 return '<td class="'+status(p.value)+(chosen?' trend-selected':'')+'"'+cellColorAttrs(p.value)+' title="'+p.count+' mesure(s)"><button type="button" class="trend-cell-button" data-trend-year="'+p.year+'" data-trend-month="'+p.month+'" aria-label="Afficher '+p.label+' '+p.year+' : '+fmt(p.value)+'"'+(chosen?' aria-current="true"':'')+'>'+fmt(p.value)+'</button></td>';
 }).join('')+'</tr>').join('')+'</tbody></table>';
}
function renderTrend(){
 const years=availableYears().sort(),daily=trendMode==='day';
 $('trendAll').hidden=years.length<=1;
 $('trendSwitch').hidden=!years.length;
 $('trendAll').className=trendMode==='all'?'active':'';
 $('trendAll').setAttribute('aria-pressed',String(trendMode==='all'));
 $('trendYear').className=trendMode==='year'?'active':'';
 $('trendYear').setAttribute('aria-pressed',String(trendMode==='year'));
 $('trendYear').textContent='Année '+year;
 $('trendTitle').textContent=daily?'Évolution journalière des écarts types':'Évolution mensuelle des écarts types';
 $('trendHint').textContent=years.length?(daily?'Clique sur l’année pour revenir à la courbe mensuelle.':'Clique sur un mois dans le graphique ou le tableau pour voir son évolution journalière.'):'';
 const selected=trendMode==='all'?years:years.filter(y=>y===year);
 const monthly=trendSeries(selected,data.rows);
 // Keep monthly averages available in the table for drill-down navigation.
 $('trendTable').innerHTML=selected.length?trendTableHtml(selected,monthly):'';
 const points=daily?dailyTrendSeries(year,month,data.rows):monthly;
 const measured=points.filter(p=>p.value!=null);
 const periodLabel=daily?months[month-1]+' '+year:selected.length>1?selected[0]+' – '+selected.at(-1):selected[0]||'';
 $('trendRange').textContent=selected.length?periodLabel+' · '+measured.length+' '+(daily?'jours renseignés':'mois renseignés'):'';
 if(!measured.length){
  $('trendChart').innerHTML='<div class="trend-empty">'+(daily&&selected.length?'Aucune mesure pour '+months[month-1]+' '+year+'.':'Aucune mesure disponible. Importe un fichier Excel pour afficher la courbe.')+'</div>';return;
 }
 const many=selected.length>1,n=points.length,W=Math.max(920,n*19+116),H=320,left=55,right=60,top=28,bottom=62;
 const plotW=W-left-right,plotH=H-top-bottom;
 const x=i=>left+plotW*(i+.5)/n;
 const bounds=trendAxis(measured.map(p=>p.value));
 const y=v=>top+plotH*(bounds.high-v)/(bounds.high-bounds.low);
 const axisFmt=v=>v.toLocaleString('fr-FR',{maximumFractionDigits:2});
 let svg='<svg class="trend-svg" viewBox="0 0 '+W+' '+H+'" style="min-width:'+Math.max(740,n*19+116)+'px" role="group" aria-label="Évolution '+(daily?'journalière':'mensuelle')+' des écarts types moyens, cible 10, '+periodLabel+'"><title>Évolution des écarts types moyens '+(daily?'par jour':'par mois')+'</title>';
 for(let v=bounds.low,k=0;v<=bounds.high+bounds.step/100&&k<20;v+=bounds.step,k++){
  const yy=y(v);
  svg+='<line x1="'+left+'" x2="'+(W-right)+'" y1="'+yy+'" y2="'+yy+'" class="trend-grid"/><text x="'+(left-12)+'" y="'+(yy+4)+'" text-anchor="end" class="trend-axis">'+axisFmt(v)+'</text>';
 }
 const ty=y(10),base=y(bounds.low);
 svg+='<rect x="'+left+'" y="'+ty+'" width="'+plotW+'" height="'+Math.max(0,base-ty)+'" fill="#dcebdd" opacity=".30"/>';
 selected.forEach((yr,i)=>{
  const bx=left+plotW*i/selected.length,xc=bx+plotW/selected.length/2;
  if(i)svg+='<line x1="'+bx+'" x2="'+bx+'" y1="'+top+'" y2="'+base+'" class="trend-year-line"/>';
  svg+='<g class="trend-year-link" role="button" tabindex="0" data-trend-year="'+yr+'" aria-label="Afficher l’année '+yr+'"><rect x="'+(xc-33)+'" y="'+(H-27)+'" width="66" height="25" rx="7"/><text x="'+xc+'" y="'+(H-9)+'" text-anchor="middle" class="trend-year-label">'+yr+'</text></g>';
 });
 svg+='<line x1="'+left+'" x2="'+(W-right)+'" y1="'+ty+'" y2="'+ty+'" class="trend-target"/><text x="'+(W-right+8)+'" y="'+(ty+4)+'" class="trend-target-label">Cible 10</text>';
 let prev=null,path='';
 points.forEach((p,i)=>{
  if(p.value==null){prev=null;return}
  path+=(prev&&p.ordinal===prev.ordinal+1?'L':'M')+x(i).toFixed(2)+' '+y(p.value).toFixed(2)+' ';
  prev=p;
 });
 svg+='<path d="'+path+'" class="trend-line"/>';
 points.forEach((p,i)=>{
  const attrs=' data-trend-year="'+p.year+'" data-trend-month="'+p.month+'"';
  if(daily||!many||p.month===1||p.month===4||p.month===7||p.month===10){
   svg+='<text x="'+x(i)+'" y="'+(H-34)+'" text-anchor="middle" class="trend-axis'+(!daily?' trend-month-label':'')+'"'+(!daily?attrs:'')+'>'+(daily?p.day:short[p.month-1])+'</text>';
  }
  if(p.value==null)return;
  const label=p.label+' '+p.year+' : '+fmt(p.value)+' ('+p.count+' mesures)';
  const radius=many?4.4:daily?4.5:5.5;
  if(!daily){
   // Larger invisible target for mouse and touch; native title shows exact value.
   const hit=Math.min(18,plotW/n/2-.6);
   svg+='<g class="trend-hit" role="button" tabindex="0"'+attrs+' aria-label="'+label+', afficher le mois"><title>'+label+'</title><rect class="trend-hit-area" x="'+(x(i)-hit)+'" y="'+(y(p.value)-18)+'" width="'+(hit*2)+'" height="36" rx="6"/>';
  }
  svg+='<circle cx="'+x(i)+'" cy="'+y(p.value)+'" r="'+radius+'" class="trend-point '+status(p.value)+'"'+pointColorAttrs(p.value)+'><title>'+label+'</title></circle>';
  if(!many&&!daily)svg+='<text x="'+x(i)+'" y="'+(y(p.value)-13)+'" text-anchor="middle" class="trend-value '+status(p.value)+'">'+fmt(p.value)+'</text>';
  if(!daily)svg+='</g>';
 });
 $('trendChart').innerHTML=svg+'</svg>';
}
function trendAction(target){
 const control=target?.closest?.('[data-trend-year]');
 if(!control)return false;
 const y=control.getAttribute('data-trend-year'),m=control.getAttribute('data-trend-month');
 if(m!==null)selectTrendMonth(y,Number(m));else selectTrendYear(y);
 return true;
}
$('trendChart').onclick=e=>trendAction(e.target);
$('trendChart').onkeydown=e=>{
 if(e.key==='Enter'||e.key===' '){if(trendAction(e.target)){e.preventDefault();$('trendYear').focus()}}
};
$('trendTable').onclick=e=>trendAction(e.target);
$('trendAll').onclick=()=>{trendMode='all';renderTrend()};
$('trendYear').onclick=()=>selectTrendYear(year);
$('trendYearSelect').onchange=e=>selectTrendYear(e.target.value);
function render(){
 renderOptions();renderSource()
 const a=getYearRows(),m=getMonthRows(),annual=view==='annual',rs=annual?a:m,days=new Date(+year,month,0).getDate()
 function stat(label,r){let v=mean(r);return '<div class="stat '+status(v)+'"><b>'+fmt(v)+'</b><div class="stat-label">'+label+'</div><small>'+r.length.toLocaleString('fr-FR')+' mesures</small></div>'}
 $('hero').innerHTML=stat('Moyenne annuelle · '+year,a)+'<div class="target">Cible <strong>&lt; 10,00</strong></div>'+stat('Moyenne · '+months[month-1],m)
 $('annualNav').className=annual?'active':'';$('monthlyNav').className=annual?'':'active'
 $('series').innerHTML=products.map(p=>{
 const v=mean(rs.filter(t=>t[1]===p.id));
 return '<div class="card cdd'+p.id+'"><b>CDD'+p.id+'</b><strong class="'+status(v)+'">'+fmt(v)+'</strong></div>'
 }).join('')
 $('daily').textContent='Écarts types journaliers · '+months[month-1]+' '+year
 $('annual').textContent='Synthèse annuelle · '+year
 $('days').innerHTML=matrix(m,days,false);$('months').innerHTML=matrix(a,12,true)
 $('export').textContent='Exporter '+(annual?year:months[month-1])+' · CSV';
 renderTrend()
}
$('annualNav').onclick=()=>{view='annual';render()};
$('monthlyNav').onclick=()=>{view='monthly';render()};
$('year').onchange=e=>selectTrendYear(e.target.value);
function clearControls(busy=false){
 const pin=$('clearPin');
 pin.disabled=busy;
 $('cancelClear').disabled=busy;
 $('confirmClear').disabled=busy||!/^\d{4}$/.test(pin.value);
 $('confirmClear').textContent=busy?'Vérification…':'Confirmer';
}
function toggleClear(open){
 $('clearConfirm').hidden=!open;
 $('clear').setAttribute('aria-expanded',String(open));
 $('clearPin').value='';
 $('clearError').textContent='';$('clearError').hidden=true;
 clearControls();
 if(open)$('clearPin').focus();
 else if(!$('clear').disabled)$('clear').focus();
}
$('clear').onclick=()=>{
 if(cloudReady&&!importing&&data.rows.length)toggleClear($('clearConfirm').hidden);
};
$('clearPin').oninput=()=>{
 $('clearPin').value=$('clearPin').value.replace(/[^0-9]/g,'').slice(0,4);
 $('clearError').hidden=true;clearControls();
};
$('cancelClear').onclick=()=>{if(!importing)toggleClear(false)};
$('clearConfirm').onkeydown=e=>{
 if(e.key==='Escape'&&!importing){e.preventDefault();toggleClear(false)}
 if(e.key==='Enter'&&e.target===$('clearPin')&&!$('confirmClear').disabled){e.preventDefault();$('confirmClear').click()}
};
$('confirmClear').onclick=async()=>{
 if(!cloudReady||importing||!data.rows.length||!/^\d{4}$/.test($('clearPin').value))return;
 const pin=$('clearPin').value;importing=true;clearControls(true);renderOptions();
 $('clearError').hidden=true;
 try{
  const result=await requestHistory({action:'clear',confirmed:true,pin,year,month});
  applyHistory(result.data,true);
  storageNotice='Historique vidé et enregistré';
  toggleClear(false);
 }catch(err){
  $('clearError').textContent=err.message;
  $('clearError').hidden=false;
  $('clearPin').value='';
 }
 finally{
  importing=false;clearControls();render();
  if($('clearConfirm').hidden)$('uploadButton').focus();else $('clearPin').focus()
 }
};
$('retrySync').onclick=()=>loadHistory();
$('export').onclick=()=>{
 const rows=periodRows();const annual=view==='annual';const labels=annual?months:Array.from({length:new Date(+year,month,0).getDate()},(_,i)=>dateLabel(year+'-'+p2(month)+'-'+p2(i+1)));
 const filters=labels.map((_,i)=>rows.filter(r=>r[0].slice(annual?5:8,annual?7:10)===p2(i+1)));
 const lines=[['Produit',...labels,'Moyenne période'],...products.map(p=>['CDD'+p.id,...filters.map(rs=>fmt(mean(rs.filter(r=>r[1]===p.id)))),fmt(mean(rows.filter(r=>r[1]===p.id)))]),['Moyenne globale',...filters.map(rs=>fmt(mean(rs))),fmt(mean(rows))]];
 const blob=new Blob(['\ufeff'+lines.map(l=>l.join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='Ecarts-types-'+year+(annual?'':'-'+p2(month))+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
// XLSX archive reader: ZIP central directory, then XML worksheet and shared strings.
async function unzip(buffer){
 const bytes=new Uint8Array(buffer),dv=new DataView(buffer);
 let e=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(dv.getUint32(i,true)===0x06054b50){e=i;break}
 if(e<0)throw Error('Le fichier n’est pas un classeur XLSX valide.');
 let offset=dv.getUint32(e+16,true);const count=dv.getUint16(e+10,true),entries=new Map(),decoder=new TextDecoder();
 for(let i=0;i<count;i++){
  if(dv.getUint32(offset,true)!==0x02014b50)throw Error('Archive Excel illisible.');
  const method=dv.getUint16(offset+10,true),size=dv.getUint32(offset+20,true),uncompressed=dv.getUint32(offset+24,true),nl=dv.getUint16(offset+28,true),extra=dv.getUint16(offset+30,true),comment=dv.getUint16(offset+32,true),local=dv.getUint32(offset+42,true);
  const name=decoder.decode(bytes.slice(offset+46,offset+46+nl));entries.set(name.toLowerCase(),{method,size,uncompressed,local});offset+=46+nl+extra+comment;
 }
 return {names:[...entries.keys()],async read(name){const ent=entries.get(name.toLowerCase());if(!ent)return null;if(ent.uncompressed>64*1024*1024)throw Error('Feuille trop volumineuse.');const {method,size,local}=ent;const start=local+30+dv.getUint16(local+26,true)+dv.getUint16(local+28,true);const raw=bytes.slice(start,start+size);if(method===0)return decoder.decode(raw);if(method!==8)throw Error('Compression Excel non prise en charge.');return decoder.decode(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}}
}
function xml(s){if(!s)return null;const doc=new DOMParser().parseFromString(s,'application/xml');if(doc.querySelector('parsererror'))throw Error('Le fichier Excel contient du XML illisible.');return doc}
const elements=(node,name)=>Array.from(node?.getElementsByTagNameNS('*',name)||[]);
const content=(node,name)=>elements(node,name).map(e=>e.textContent).join('');
function parseDate(value,is1904=false){
 if(value==null||String(value).trim()==='')return null;
 const s=String(value).trim();let y,m,d,match;
 if((match=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/))){[,d,m,y]=match.map(Number)}
 else if((match=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:T.*)?$/))){[,y,m,d]=match.map(Number)}
 else if(/^\d+(?:\.\d+)?$/.test(s)&&Number(s)>0&&Number(s)<100000){const base=is1904?Date.UTC(1904,0,1):Date.UTC(1899,11,30);return new Date(base+Math.floor(Number(s))*86400000).toISOString().slice(0,10)}
 else return null;
 const date=new Date(Date.UTC(y,m-1,d));if(date.getUTCFullYear()!==y||date.getUTCMonth()!==m-1||date.getUTCDate()!==d)return null;return y+'-'+p2(m)+'-'+p2(d);
}
async function readWorkbook(file){
 if(file.size>35*1024*1024)throw Error('Le fichier dépasse 35 Mo.');
 const zip=await unzip(await file.arrayBuffer());const wb=xml(await zip.read('xl/workbook.xml'));const rels=xml(await zip.read('xl/_rels/workbook.xml.rels'));
 const excel1904=['1','true'].includes(elements(wb,'workbookPr')[0]?.getAttribute('date1904'));const shared=elements(xml(await zip.read('xl/sharedStrings.xml')),'si').map(si=>content(si,'t'));
 const relId=elements(wb,'sheet')[0]?.getAttribute('r:id')||elements(wb,'sheet')[0]?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
 let target=elements(rels,'Relationship').find(r=>r.getAttribute('Id')===relId)?.getAttribute('Target');
 let path=target?(target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'')):zip.names.find(n=>/^xl\/worksheets\/[^/]+\.xml$/.test(n));
 const sheet=xml(await zip.read(path||''));if(!sheet)throw Error('Aucune feuille Excel lisible.');
 const rows=[];let lastDate=null,recovered=0,skipped=0;
 const mapping=Object.fromEntries(products.map(p=>[p.code,p.id]));
 for(const r of elements(sheet,'row')){
  const row={};for(const c of elements(r,'c')){const col=c.getAttribute('r')?.match(/^[A-Z]+/)?.[0];if(!['A','C','F'].includes(col))continue;const t=c.getAttribute('t'),v=content(c,'v');row[col]=t==='s'?shared[Number(v)]:t==='inlineStr'?content(c,'t'):v;}
  const rawDate=String(row.A??'').trim();if(rawDate)lastDate=parseDate(rawDate,excel1904);
  const p=mapping[String(row.C??'').trim().toUpperCase()];if(!p)continue;
  const raw=String(row.F??'').trim().replace(/\s/g,'').replace(',','.');const value=raw===''?NaN:Number(raw);
  if(!lastDate||!Number.isFinite(value)||value<0){skipped++;continue}
  if(!rawDate)recovered++;
  rows.push([lastDate,p,value]);
 }
 if(!rows.length)throw Error('Aucune mesure CDD valide. Vérifiez les colonnes A, C et F de la première feuille.');
 return {rows,name:file.name,recovered,skipped};
}
$('upload').onchange=async e=>{
 const file=e.target.files[0];if(!file||importing||!cloudReady)return;importing=true;toggleClear(false);renderOptions();
 $('source').textContent='Lecture du fichier '+file.name+'…';
 try{
  const fresh=/\.json$/i.test(file.name)?await readBackup(file):await readWorkbook(file);
  $('source').textContent='Mise à jour de la base de données…';
  const result=await requestHistory({action:'import',data:fresh});
  applyHistory(result.data,true);
  storageNotice=fresh.rows.length.toLocaleString('fr-FR')+' mesures importées · Historique sauvegardé';
 }catch(err){storageNotice='Import impossible : '+err.message+' Les données précédentes restent affichées.'}
 finally{e.target.value='';importing=false;render()}
};
async function readBackup(file){
 if(file.size>2*1024*1024)throw Error('Sauvegarde trop volumineuse.');
 const backup=JSON.parse(await file.text());
 const rows=backup.data?.rows||backup.rows;
 if(!Array.isArray(rows)||!rows.length)throw Error('Sauvegarde JSON sans mesures.');
 const h=backup.data||backup;
 return {rows,name:typeof h.name==='string'&&h.name?h.name:file.name,recovered:h.recovered||0,skipped:h.skipped||0};
}
$('backup').onclick=()=>{
 const blob=new Blob([JSON.stringify({initialized:true,data})],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Historique-ecarts-types.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
KpiAuth.start(async signedIn=>{
 if(signedIn){$('dashboard').hidden=false;$('dashboardActions').hidden=false;$('loginPanel').hidden=true;await loadHistory()}
 else{data=blankData();storageNotice='';cloudReady=false;loadingHistory=false;toggleClear(false);render();$('dashboard').hidden=true;$('dashboardActions').hidden=true;$('loginPanel').hidden=false}
});
