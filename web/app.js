const $=id=>document.getElementById(id),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const views=['New','Top matches','Closing soon','Training routes','Saved','Applied','Interviewing','Dismissed'],states=['Untracked',...views.slice(4)],groups=['Legal support','Public sector','Compliance & operations','Legal tech & IT','Training routes'],key='docket-v1'
let activity=JSON.parse(localStorage.getItem(key)||'{}'),view=1,data,items=[]
const persist=()=>localStorage.setItem(key,JSON.stringify(activity)),statusOf=j=>activity[j.url]?.status||0
const company=s=>({alphasights:'AlphaSights',capitalontap:'Capital on Tap',gocardless:'GoCardless',CliffordChance:'Clifford Chance',LegalAndGeneral:'Legal & General',lawhive:'Lawhive'}[s]||s[0].toUpperCase()+s.slice(1))
$('role').innerHTML=['All roles',...groups].map(g=>'<option>'+g+'</option>').join('')
document.body.classList.toggle('dark',localStorage.dark==='true')
$('theme').onclick=()=>localStorage.dark=document.body.classList.toggle('dark')
function score(j){
 let feedback=0
 for(let [url,a] of Object.entries(activity))if(url!==j.url&&a.group===j.group)feedback+=a.status===4?-2:a.status===1?2:0
 j.skills=Math.min(40,j.hits.length*6)
 j.base=[30,26,22,18,30][j.group]
 j.role=Math.min(30,j.base+Math.max(-5,Math.min(5,feedback)))
 j.score=j.skills+j.role+j.level+10
}
function belongs(j,v){
 let s=statusOf(j)
 if(v>=4)return s===v-3
 if(s===4)return false
 if(v===3)return j.group===4
 if(j.group===4)return false
 if(v===0)return Date.now()-Date.parse(j.seen)<7*86400000
 if(v===2)return j.end&&Date.parse(j.end)<Date.now()+14*86400000
 return true
}
function draw(){
 if(!data)return
 let today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/London'})
 let all=data.jobs.filter(j=>!j.end||(j.end.length===10?j.end>=today:Date.parse(j.end)>Date.now()))
 all.forEach(score)
 let scroll=$('nav').scrollLeft
 $('nav').innerHTML=views.map((v,i)=>(i===0?'<small>EXPLORE</small>':i===4?'<small>MY JOBS</small>':'')+'<button class="'+(i===view?'on':'')+'" onclick="change('+i+')">'+['✧','✦','◷','◇','♡','↗','◎','⊘'][i]+'　'+v+'<b>'+all.filter(j=>belongs(j,i)).length+'</b></button>').join('')
 $('nav').scrollLeft=scroll
 $('title').textContent=views[view]
 items=all.filter(j=>belongs(j,view)&&(!$('role').selectedIndex||j.group===$('role').selectedIndex-1)&&(!$('area').selectedIndex||j.location.toLowerCase().includes($('area').value.toLowerCase()))&&(!$('gap').selectedIndex||!j.flags.length)&&[j.title,company(j.company),j.location,...j.hits,groups[j.group]].join(' ').toLowerCase().includes($('q').value.toLowerCase().trim()))
 items.sort((a,b)=>view===2?a.end.localeCompare(b.end):view===0?b.seen.localeCompare(a.seen)||b.score-a.score:b.score-a.score)
 $('count').textContent=items.length+' role'+(items.length===1?'':'s')+' · '+(['First seen this week','Highest score first','Next 14 days','Training contracts & solicitor apprenticeships'][view]||'Tracked on this device')
 $('list').innerHTML=items.map(card).join('')||'<article>No jobs here right now. '+(view===2?'Only published deadlines appear here. ':'')+'<button onclick="change(1)">See all matches</button></article>'
}
function change(i){view=i;document.querySelector('form').reset();draw();window.scrollTo(0,0)}
function track(i,s,n){
 let j=items[i];activity[j.url]={status:s??statusOf(j),group:j.group,note:n??activity[j.url]?.note??'',title:j.title}
 persist();if(s!=null)draw()
}
function card(j,i){
 let s=statusOf(j),note=activity[j.url]?.note||''
 return `<article><div class=row><div><h2>${esc(j.title)}</h2>${esc(company(j.company))} · ${esc(j.location)}</div><div style="flex:none;--n:${j.score}%" class=score aria-label="Match score"><b>${j.score}<small>/ 100</small></b></div></div>
 <p>${j.hits.map(h=>'<span>'+esc(h)+'</span>').join('')}</p>
 ${data.failed.includes(j.company)?'<p class=warn>Cached listing · source unavailable</p>':''}
 ${j.flags.map(f=>'<div class=warn>△ '+esc(f)+'</div>').join('')}
 <details><summary>Why this score?</summary>Skills ${j.skills}/40 · ${groups[j.group]} ${j.role}/30 (base ${j.base}, browser feedback ${j.role-j.base}) · Level ${j.level}/20 (${j.level===6?'check requirements':j.level===20?'early career signals':'unclear'}) · Location 10/10. Six points per skill category, capped at 40. Keyword checks may miss requirements or flag preferences.</details>
 <p>Closing date ${j.end?esc(j.end.slice(0,10)):'unlisted'} · Found ${esc(j.seen.slice(0,10))}</p>
 <footer><button onclick="track(${i},${s===1?0:1})">${s===1?'♥ Saved':'♡ Save'}</button><select aria-label="Application status" onchange="track(${i},this.selectedIndex)">${states.map((v,k)=>'<option '+(k===s?'selected':'')+'>'+v+'</option>').join('')}</select><button onclick="this.parentNode.nextElementSibling.classList.toggle('hide')">Notes${note?' •':''}</button><a href="${esc(j.url)}" target="_blank" rel="noopener noreferrer">View job ↗</a></footer>
 <textarea class=hide placeholder="Private notes" aria-label="Private notes" oninput="track(${i},null,this.value)">${esc(note)}</textarea></article>`
}
document.querySelector('form').oninput=draw
$('savefile').onclick=()=>{
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,activity})],{type:'application/json'}));a.download='docket-private.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('restore').onchange=async e=>{
 try{
 let obj=JSON.parse(await e.target.files[0].text())
 if(obj.version!==1||!obj.activity||Array.isArray(obj.activity)||typeof obj.activity!=='object'||Object.entries(obj.activity).some(([k,v])=>!k.startsWith('https://')||![0,1,2,3,4].includes(v.status)||typeof v.note!=='string'||!groups[v.group]))throw Error()
 if(confirm('Replace this browser’s activity with the backup?')){localStorage.setItem(key,JSON.stringify(obj.activity));activity=obj.activity;draw();$('backup').close()}
 }catch{alert('Could not restore this file. Choose a Docket backup.')}e.target.value=''
}
fetch('data.json',{cache:'no-store'}).then(r=>r.json()).then(d=>{
 data=d
 $('updated').textContent=(Date.now()-Date.parse(d.time)>43200000?'Overdue · ':'')+'Checked '+new Date(d.time).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' · '+(d.failed.length?d.failed.length+' failed':d.total+' feeds')
 $('health').textContent='Every six hours. Failed feeds: '+(d.failed.map(company).join(', ')||'none')+'. Last successful results kept for up to 24 hours. Selected employers only. '+Object.keys(d.ok).map(company).sort().join(', ')
 draw()
}).catch(()=>{$('updated').textContent='Unable to load listings. Please reload.'})
