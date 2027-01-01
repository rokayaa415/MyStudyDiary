const STORE_KEY = "myStudyDiary.v1";
const defaultSubjects = [
  {id:"math",name:"Mathematics",category:"Mathematics",icon:"∑",color:"#f8e6eb",description:"Numbers, patterns and problem solving.",progress:0},
  {id:"biology",name:"Biology",category:"Science",icon:"❀",color:"#e5f0e5",description:"Discover the living world.",progress:0},
  {id:"chemistry",name:"Chemistry",category:"Science",icon:"⚗",color:"#e6eff5",description:"Explore matter and reactions.",progress:0},
  {id:"physics",name:"Physics",category:"Science",icon:"✧",color:"#eee8f5",description:"Understand how our universe works.",progress:0},
  {id:"english",name:"English",category:"Languages",icon:"Aa",color:"#f8eddf",description:"Reading, writing and communication.",progress:0},
  {id:"french",name:"French",category:"Languages",icon:"Bonjour",color:"#e8edf7",description:"Build confidence in a new language.",progress:0}
];
const initial = {subjects:defaultSubjects,tasks:[],grades:[],notes:[],universities:[],resources:[],flashcards:[],mistakes:[],papers:[],studyLogs:[],goals:[],exams:[],trash:[],recent:[],focusMinutes:0,focusSessions:0,focusToday:0,focusDate:"",profile:{name:"",school:"Golden Nile Egyptian Schools",grade:"Grade 10"}};
let data = loadData();
let currentPage="home", selectedDate=new Date(), calendarMonth=new Date(), calendarView="month", taskFilter="all", timerSeconds=1500, timerInterval=null, timerRunning=false, toastTimer;
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const starterOutcomes = {
  math: ["Algebra","Functions","Trigonometry and bearings","Geometry","Areas and volumes","Coordinate geometry","Vectors","Graphs","Sets","Probability","Statistics","Transformation geometry","Transformations of graphs","Arithmetic","Matrices","Circles","Locus","Rules"],
  biology: ["Diffusion, osmosis and active transport","Plant organs","Transpiration","Coordination and the endocrine system","Homeostasis","Excretion and drugs","Defence against disease","Asexual and sexual reproduction","Mitosis","Meiosis"],
  chemistry: ["Iron extraction in the blast furnace","Zinc","Nitric acid"],
  physics: ["Waves","Acceleration and interpreting acceleration graphs"],
  english: ["Reading","Writing","Speaking","Listening"]
};
function loadData(){
  try{
    const saved=JSON.parse(localStorage.getItem(STORE_KEY));
    const loaded=saved?{...structuredClone(initial),...saved,profile:{...initial.profile,...saved.profile}}:structuredClone(initial);
    loaded.subjects=(loaded.subjects||defaultSubjects).map(subject=>({...subject,name:({math:"Mathematics",chemistry:"Chemistry",physics:"Physics"}[subject.id]||subject.name)}));
    const rename={"Mathematics L1":"Mathematics","Chemistry L1":"Chemistry","Physics L1":"Physics"};
    ["tasks","grades","notes"].forEach(key=>{loaded[key]=(loaded[key]||[]).map(item=>({...item,subject:rename[item.subject]||item.subject}));});
    const seedKey="myStudyDiary.schoolOutcomesSeeded.v1";
    if(!localStorage.getItem(seedKey)){
      loaded.subjects=(loaded.subjects||[]).map(subject=>{
        const topics=starterOutcomes[subject.id];
        if(!topics)return subject;
        const outcomes=Array.isArray(subject.outcomes)?[...subject.outcomes]:[];
        const existing=new Set(outcomes.map(o=>(o.text||"").trim().toLowerCase()));
        topics.forEach((topic,index)=>{
          if(!existing.has(topic.toLowerCase()))outcomes.push({id:"starter-"+subject.id+"-"+index,text:topic,done:false,status:"learn"});
        });
        return {...subject,outcomes};
      });
      localStorage.setItem(seedKey,"true");
    }
    return loaded;
  }catch{return structuredClone(initial)}
}
let cloudUser=null,cloudReady=false,cloudSaveTimer=null,cloudBusy=false;
const SUPABASE_URL="https://oroseodewqpdrqmejcxz.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_O5t987pvrWYRIHHT6uMmaQ_7wBIVX7V";
const supabaseClient=window.supabase?.createClient?window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY):null;
function setCloudStatus(message){const el=$("#cloudAccountStatus");if(el)el.textContent=message}
function setCloudSaveStatus(message){const el=$("#cloudSaveStatus");if(el)el.textContent=message}
function queueCloudSave(){
 if(!supabaseClient||!cloudUser||!cloudReady||cloudBusy)return;
 clearTimeout(cloudSaveTimer);setCloudSaveStatus("Saving your latest changes…");
 cloudSaveTimer=setTimeout(async()=>{
  try{const {error}=await supabaseClient.from("study_diaries").upsert({user_id:cloudUser.id,data,updated_at:new Date().toISOString()},{onConflict:"user_id"});if(error)throw error;setCloudSaveStatus("All changes saved to your account.");}
  catch(error){console.error("Cloud save failed",error);setCloudSaveStatus("Cloud save failed. Your browser copy is still saved; check your connection and try again.");}
 },700);
}
function save(){localStorage.setItem(STORE_KEY,JSON.stringify(data));renderAll();queueCloudSave()}
async function loadCloudForUser(user){
 cloudBusy=true;cloudReady=false;cloudUser=user;setCloudStatus("Connecting your diary…");
 try{
  const {data:row,error}=await supabaseClient.from("study_diaries").select("data").eq("user_id",user.id).maybeSingle();
  if(error)throw error;
  if(row?.data&&typeof row.data==="object"){
   data={...structuredClone(initial),...row.data,profile:{...initial.profile,...(row.data.profile||{})}};
   data.subjects=(data.subjects||defaultSubjects).map(subject=>({...subject,name:({math:"Mathematics",chemistry:"Chemistry",physics:"Physics"}[subject.id]||subject.name)}));
   const rename={"Mathematics L1":"Mathematics","Chemistry L1":"Chemistry","Physics L1":"Physics"};
   ["tasks","grades","notes"].forEach(key=>{data[key]=(data[key]||[]).map(item=>({...item,subject:rename[item.subject]||item.subject}));});
   localStorage.setItem(STORE_KEY,JSON.stringify(data));
   setCloudStatus("Logged in as "+user.email+". Your synced diary is loaded.");
   setCloudSaveStatus("Your diary is synced with this account.");
  }else{
   const local=JSON.parse(localStorage.getItem(STORE_KEY)||"null");
   const hasLocal=local&&((local.tasks||[]).length||(local.grades||[]).length||(local.notes||[]).length||(local.universities||[]).length||(local.subjects||[]).length>initial.subjects.length);
   const payload=hasLocal?{...structuredClone(initial),...local,profile:{...initial.profile,...(local.profile||{})}}:data;
   data=payload;
   const {error:insertError}=await supabaseClient.from("study_diaries").upsert({user_id:user.id,data,updated_at:new Date().toISOString()},{onConflict:"user_id"});
   if(insertError)throw insertError;
   localStorage.setItem(STORE_KEY,JSON.stringify(data));
   setCloudStatus("Account connected. Your existing browser diary has been copied to the cloud.");
   setCloudSaveStatus("Your diary is synced with this account.");
  }
  cloudReady=true;renderAll();
 }catch(error){console.error("Could not load cloud diary",error);cloudUser=null;setCloudStatus("Couldn't load your cloud diary. Check that the database setup is complete, then try again.");setCloudSaveStatus("Your browser copy has not been changed.");}
 finally{cloudBusy=false;$("#cloudAuthForm")?.querySelectorAll("button").forEach(b=>b.disabled=false);}
}
async function initCloudAuth(){
 const form=$("#cloudAuthForm");if(!form)return;
 if(!supabaseClient){setCloudStatus("Online sync couldn't start. Please refresh the page.");return;}
 form.onsubmit=async e=>{e.preventDefault();const email=$("#cloudEmail").value.trim(),password=$("#cloudPassword").value;form.querySelectorAll("button").forEach(b=>b.disabled=true);setCloudStatus("Logging in…");try{const {data:result,error}=await supabaseClient.auth.signInWithPassword({email,password});if(error)throw error;await loadCloudForUser(result.user);if(cloudUser){form.hidden=true;$("#cloudSignOut").hidden=false;}}catch(error){setCloudStatus(error.message||"Login failed. Please check your details.");}finally{form.querySelectorAll("button").forEach(b=>b.disabled=false);}};
 $("#cloudSignUp").onclick=async()=>{const email=$("#cloudEmail").value.trim(),password=$("#cloudPassword").value;if(!email||password.length<8){setCloudStatus("Enter your email and a password with at least 8 characters.");return;}form.querySelectorAll("button").forEach(b=>b.disabled=true);setCloudStatus("Creating your account…");try{const {data:result,error}=await supabaseClient.auth.signUp({email,password});if(error)throw error;if(result.session&&result.user){await loadCloudForUser(result.user);if(cloudUser){form.hidden=true;$("#cloudSignOut").hidden=false;}}else setCloudStatus("Check your email to confirm your account, then log in here.");}catch(error){setCloudStatus(error.message||"Account creation failed.");}finally{form.querySelectorAll("button").forEach(b=>b.disabled=false);}};
 $("#cloudSignOut").onclick=async()=>{await supabaseClient.auth.signOut();cloudUser=null;cloudReady=false;$("#cloudSignOut").hidden=true;form.hidden=false;setCloudStatus("Logged out. This device's saved copy is still available.");setCloudSaveStatus("Saved in this browser only.");};
 const {data:sessionData,error}=await supabaseClient.auth.getSession();if(error){setCloudStatus("Could not check your login status.");return;}
 if(sessionData.session?.user){form.hidden=true;$("#cloudSignOut").hidden=false;await loadCloudForUser(sessionData.session.user);}
}
function escapeHTML(v=""){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function dateKey(d){const date=new Date(d);return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-")}
function niceDate(d,opts={weekday:"short",month:"short",day:"numeric"}){return new Date(d+"T12:00:00").toLocaleDateString(undefined,opts)}
function toast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2400)}
function empty(msg,icon="✿"){return `<div class="empty-state"><span>${icon}</span>${msg}</div>`}
function setPage(page){currentPage=page;$$(".page").forEach(p=>p.classList.toggle("active",p.id===`page-${page}`));$$(".nav-link[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===page));const label={home:"Overview",subjects:"My subjects",planner:"Study planner",tasks:"Tasks & homework",grades:"Grades tracker",notes:"Notes library",learning:"Learning outcomes",universities:"Dream universities",focus:"Focus room",settings:"Settings",hub:"Study hub","note-editor":"New note"};$("#pageCrumb").textContent=label[page]||"Overview";$("#sidebar").classList.remove("open");renderAll();window.scrollTo({top:0,behavior:"smooth"})}
function renderHome(){const today=dateKey(new Date()),todayTasks=data.tasks.filter(t=>t.date===today&&!t.done);$("#statSubjects").textContent=data.subjects.length;$("#statTasks").textContent=data.tasks.filter(t=>!t.done).length;$("#statDone").textContent=data.tasks.filter(t=>t.done).length;$("#statHours").textContent=(data.focusMinutes/60).toFixed(data.focusMinutes%60?1:0)+"h";const done=data.tasks.filter(t=>t.done).length;$("#weekProgress").style.width=(data.tasks.length?Math.round(done/data.tasks.length*100):0)+"%";$("#weekProgressText").textContent=data.tasks.length?done+" of "+data.tasks.length+" tasks completed":"Your week is waiting for you";$("#todayTasks").innerHTML=todayTasks.length?todayTasks.slice(0,4).map(taskHTML).join(""):empty("Nothing planned for today. Enjoy the breathing room!","☁");$("#homeSubjects").innerHTML=data.subjects.slice(0,5).map(s=>`<div class="subject-mini"><span class="subject-dot" style="background:${s.color}">${escapeHTML(s.icon)}</span><div><strong>${escapeHTML(s.name)}</strong><small>${escapeHTML(s.category||"Subject")}</small></div><span class="mini-arrow">›</span></div>`).join("")||empty("Add your first subject.");const upcoming=data.tasks.filter(t=>!t.done&&t.date>=today).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3);$("#upcomingList").innerHTML=upcoming.length?upcoming.map(t=>`<div class="upcoming-item"><div class="date-box"><strong>${new Date(t.date+"T12:00:00").getDate()}</strong><small>${new Date(t.date+"T12:00:00").toLocaleDateString(undefined,{month:"short"})}</small></div><div><strong>${escapeHTML(t.title)}</strong><small>${escapeHTML(t.subject||"Personal task")} · ${escapeHTML(t.type||"Study")}</small></div></div>`).join(""):empty("Your next plans will appear here.","☼")}
function taskHTML(t){return `<div class="task-row ${t.done?"completed":""}"><input class="task-check" type="checkbox" data-task-check="${t.id}" ${t.done?"checked":""} aria-label="Complete ${escapeHTML(t.title)}"><div class="task-main"><strong>${escapeHTML(t.title)}</strong><small>${escapeHTML(t.subject||"Personal")} · ${niceDate(t.date,{month:"short",day:"numeric"})}</small></div><span class="task-tag">${escapeHTML(t.type||"Study")}</span><button class="delete-task" data-delete-task="${t.id}" aria-label="Delete task">×</button></div>`}
function renderSubjects(){$("#subjectCount").textContent=data.subjects.length+" subjects";$("#subjectsGrid").innerHTML=data.subjects.map(s=>{const total=data.tasks.filter(t=>t.subject===s.name).length,done=data.tasks.filter(t=>t.subject===s.name&&t.done).length,pct=total?Math.round(done/total*100):Number(s.progress||0);return `<article class="subject-card"><div class="subject-card-top"><span class="subject-card-icon" style="background:${s.color}">${escapeHTML(s.icon)}</span><button class="small-action" data-delete-subject="${s.id}">Remove</button></div><h3>${escapeHTML(s.name)}</h3><p>${escapeHTML(s.description||"Your personal learning space.")}</p><button class="subject-explore" data-open-learning="${s.id}">Open learning outcomes →</button><div class="subject-progress"><span style="width:${pct}%;background:${s.color}"></span></div><div class="subject-card-foot"><span>${total} tasks · ${done} completed</span><span>${pct}%</span></div></article>`}).join("")||empty("Your subjects will live here. Add your first one!")}
function renderTasks(){let list=[...data.tasks].sort((a,b)=>a.date.localeCompare(b.date));if(taskFilter==="pending")list=list.filter(t=>!t.done);if(taskFilter==="done")list=list.filter(t=>t.done);$("#allTasks").innerHTML=list.length?list.map(taskHTML).join(""):empty("No tasks here yet. Add a task to get started.","✓")}
function calendarEventClass(t){return (t.type||"Study").toLowerCase().replace(/[^a-z]/g,"")||"study"}
function renderCalendar(){
 const y=calendarMonth.getFullYear(),m=calendarMonth.getMonth(),selectedKey=dateKey(selectedDate),todayKey=dateKey(new Date());
 $("#monthLabel").textContent=calendarView==="day"?selectedDate.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric",year:"numeric"}):calendarView==="week"?(()=>{const d=new Date(selectedDate),offset=(d.getDay()+6)%7;d.setDate(d.getDate()-offset);const end=new Date(d);end.setDate(end.getDate()+6);return d.toLocaleDateString(undefined,{month:"short",day:"numeric"})+" – "+end.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})})():calendarMonth.toLocaleDateString(undefined,{month:"long",year:"numeric"});
 $$(".calendar-view-switch button").forEach(b=>b.classList.toggle("active",b.dataset.calendarView===calendarView));
 const eventHTML=t=>'<div class="calendar-event '+calendarEventClass(t)+'" title="'+escapeHTML(t.title)+'"><span>'+escapeHTML(t.time||"All day")+'</span> '+escapeHTML(t.title)+'</div>';
 if(calendarView==="month"){
  const first=new Date(y,m,1),offset=(first.getDay()+6)%7,days=new Date(y,m+1,0).getDate(),prevDays=new Date(y,m,0).getDate();
  let out=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=>'<div class="calendar-day-name">'+d+'</div>').join("");
  for(let i=0;i<42;i++){let n=i-offset+1,d,other=false;if(n<1){d=new Date(y,m-1,prevDays+n);other=true}else if(n>days){d=new Date(y,m+1,n-days);other=true}else d=new Date(y,m,n);const key=dateKey(d),events=data.tasks.filter(t=>t.date===key).sort((a,b)=>(a.time||"").localeCompare(b.time||""));out+='<button class="calendar-day '+(other?"other ":"")+(key===selectedKey?"selected ":"")+(key===todayKey?"today":"")+'" data-date="'+key+'"><span class="calendar-day-number">'+d.getDate()+'</span><span class="month-events">'+events.slice(0,3).map(t=>'<span class="month-event '+calendarEventClass(t)+'">'+escapeHTML(t.title)+'</span>').join("")+(events.length>3?'<small class="more-events">+'+(events.length-3)+' more</small>':"")+'</span></button>'}
  $("#calendarGrid").className="calendar-grid calendar-month-view";$("#calendarGrid").innerHTML=out;
 }else{
  const count=calendarView==="day"?1:7,base=new Date(selectedDate);if(calendarView==="week")base.setDate(base.getDate()-((base.getDay()+6)%7));
  let out="";for(let i=0;i<count;i++){const d=new Date(base);d.setDate(base.getDate()+i);const key=dateKey(d),events=data.tasks.filter(t=>t.date===key).sort((a,b)=>(a.time||"").localeCompare(b.time||""));out+='<section class="calendar-agenda-day '+(key===todayKey?"is-today ":"")+(key===selectedKey?"is-selected":"")+'"><button class="agenda-day-heading" data-date="'+key+'"><span>'+d.toLocaleDateString(undefined,{weekday:"short"})+'</span><strong>'+d.getDate()+'</strong></button><div class="agenda-events">'+(events.length?events.map(eventHTML).join(""):'<span class="agenda-empty">No events</span>')+'</div></section>'}
  $("#calendarGrid").className="calendar-grid calendar-agenda-view "+(calendarView==="day"?"day-view":"week-view");$("#calendarGrid").innerHTML=out;
 }
 $("#selectedDateTitle").textContent=niceDate(selectedKey,{weekday:"long",month:"long",day:"numeric"});
 const selected=data.tasks.filter(t=>t.date===selectedKey).sort((a,b)=>(a.time||"").localeCompare(b.time||""));$("#selectedDayEvents").innerHTML=selected.length?selected.map(taskHTML).join(""):empty("A clear day. Add a study session if you'd like.","☁");
 const up=data.tasks.filter(t=>!t.done&&t.date>=todayKey).sort((a,b)=>a.date.localeCompare(b.date)||(a.time||"").localeCompare(b.time||"")).slice(0,5);
 $("#plannerUpcoming").innerHTML=up.length?up.map(t=>'<div class="upcoming-item"><div class="date-box"><strong>'+new Date(t.date+"T12:00:00").getDate()+'</strong><small>'+new Date(t.date+"T12:00:00").toLocaleDateString(undefined,{month:"short"})+'</small></div><div><strong>'+escapeHTML(t.title)+'</strong><small>'+escapeHTML(t.time||"All day")+' · '+escapeHTML(t.subject||"Personal")+'</small></div></div>').join(""):empty("No sessions planned yet.");
}
function renderGrades(){const rows=data.grades;$("#gradeCount").textContent=rows.length;const nums=rows.map(g=>Number(g.score)).filter(n=>Number.isFinite(n));$("#gradeAverage").textContent=nums.length?(nums.reduce((a,b)=>a+b,0)/nums.length).toFixed(1)+"%":"—";$("#gradesTable").innerHTML=rows.length?rows.map(g=>`<tr><td>${escapeHTML(g.subject)}</td><td>${escapeHTML(g.assessment)}</td><td><span class="score-pill">${escapeHTML(g.score)}${g.score!==""?"%":""}</span></td><td>${escapeHTML(g.date)}</td><td><button class="delete-task" data-delete-grade="${g.id}">×</button></td></tr>`).join(""):`<tr><td colspan="5">${empty("Your results will appear here once you add them.")}</td></tr>`}
function renderNotes(){const q=$("#noteSearch").value.toLowerCase(),subjectFilter=$("#noteSubjectFilter").value;const filter=$("#noteSubjectFilter");const current=subjectFilter;filter.innerHTML='<option value="all">All subjects</option>'+data.subjects.map(s=>'<option value="'+escapeHTML(s.name)+'">'+escapeHTML(s.name)+'</option>').join("");filter.value=[...data.subjects.map(s=>s.name),"all"].includes(current)?current:"all";const notes=data.notes.filter(n=>(filter.value==="all"||n.subject===filter.value)&&(n.title+" "+(n.body||"").replace(/<[^>]*>/g," ")+" "+n.subject).toLowerCase().includes(q));$("#noteCount").textContent=notes.length+" notes";$("#notesGrid").innerHTML=notes.length?notes.map(n=>`<article class="note-card" data-edit-note="${n.id}" style="background:${escapeHTML(n.pageColor||"#fffefa")}"><button class="note-delete" data-delete-note="${n.id}">×</button><small>${escapeHTML(n.subject||"General")} · ${escapeHTML(n.date)}</small><h3>${escapeHTML(n.title)}</h3><p>${escapeHTML((n.body||"").replace(/<[^>]*>/g," ").slice(0,180))}</p><button class="note-open" data-edit-note="${n.id}">Open note →</button></article>`).join(""):empty(q?"No notes match your search.":"Your notes library is waiting for its first note.","▧")}
function renderFocus(){const today=dateKey(new Date());if(data.focusDate!==today){data.focusDate=today;data.focusToday=0;localStorage.setItem(STORE_KEY,JSON.stringify(data))}$("#focusToday").textContent=data.focusToday+" min";$("#focusSessions").textContent=data.focusSessions}
function renderSettings(){$("#settingName").value=data.profile.name||"";$("#settingSchool").value=data.profile.school||"";$("#settingGrade").value=data.profile.grade||"";$(".profile-mini strong").textContent=data.profile.name||"My study space";$(".profile-mini small").textContent=(data.profile.grade||"Grade 10")+" · CNISE";$(".top-avatar").textContent=(data.profile.name||"S").trim().charAt(0).toUpperCase()}

function renderLearning(){
 const select=$("#learningSubject"); if(!select)return;
 select.innerHTML=data.subjects.map(s=>'<option value="'+escapeHTML(s.id)+'">'+escapeHTML(s.name)+'</option>').join("");
 if(!data.subjects.some(s=>s.id===window.selectedLearningSubject))window.selectedLearningSubject=data.subjects[0]?.id||"";
 select.value=window.selectedLearningSubject||"";
 const subject=data.subjects.find(s=>s.id===select.value), outcomes=subject?.outcomes||[];
 const done=outcomes.filter(o=>(o.status||(o.done?"mastered":"learn"))==="mastered").length, pct=outcomes.length?Math.round(done/outcomes.length*100):0;
 $("#learningSubjectTitle").textContent=subject?.name||"No subject selected";
 $("#learningProgressText").textContent=outcomes.length?done+" of "+outcomes.length+" outcomes completed":"No outcomes yet. Add the topics from your syllabus.";
 $("#learningProgressBar").style.width=pct+"%"; $("#learningProgressPercent").textContent=pct+"%";
 $("#learningOutcomes").innerHTML=outcomes.length?outcomes.map(o=>{const status=o.status||(o.done?"mastered":"learn");return '<div class="outcome-row status-row"><label><span>'+escapeHTML(o.text)+'</span></label><select class="outcome-status status-'+status+'" data-outcome-status="'+o.id+'" aria-label="Learning status"><option value="learn" '+(status==="learn"?"selected":"")+'>Need to learn</option><option value="review" '+(status==="review"?"selected":"")+'>Review / practise</option><option value="mastered" '+(status==="mastered"?"selected":"")+'>Mastered</option></select><button class="outcome-delete" data-delete-outcome="'+o.id+'" aria-label="Remove outcome">×</button></div>'}).join(""):empty("Add your first learning outcome for this subject.","✧");
 $("#addOutcome").disabled=!subject;
}
function addOutcome(){
 const subject=data.subjects.find(s=>s.id===$("#learningSubject").value); if(!subject)return;
 openModal("Add a learning outcome",[{name:"text",label:"Learning outcome",placeholder:"e.g. Explain diffusion and osmosis",required:true}],v=>{subject.outcomes=subject.outcomes||[];subject.outcomes.push({id:crypto.randomUUID(),text:v.text,done:false});save();toast("Learning outcome added.")});
}
function renderUniversities(){
 const list=data.universities||[];
 $("#universityGrid").innerHTML=list.length?list.map(u=>'<article class="panel university-card"><div class="university-top"><span class="university-mark">✧</span><button class="outcome-delete" data-delete-university="'+u.id+'" aria-label="Remove university">×</button></div><h3>'+escapeHTML(u.name)+'</h3><p class="university-meta">'+escapeHTML(u.country||"Country not added")+' · '+escapeHTML(u.course||"Course not added")+'</p><span class="university-status">'+escapeHTML(u.status||"Dream option")+'</span>'+(u.notes?'<p class="university-notes">'+escapeHTML(u.notes)+'</p>':'')+'</article>').join(""):empty("Your dream universities will appear here. Add the universities you are considering.","⌂");
}
function addUniversity(){
 openModal("Add a dream university",[{name:"name",label:"University name",placeholder:"e.g. Politecnico di Torino",required:true},{name:"country",label:"Country",placeholder:"e.g. Italy"},{name:"course",label:"Course / major",placeholder:"e.g. Electrical Engineering"},{name:"status",label:"Your status",type:"select",options:["Dream option","Researching","Preparing application","Applied","Offer received"]},{name:"notes",label:"Notes",type:"textarea",placeholder:"Entry requirements, scholarships, deadlines..."}],v=>{data.universities=data.universities||[];data.universities.push({id:crypto.randomUUID(),...v});save();toast("University added to your list.")});
}

function renderAll(){renderHome();renderSubjects();renderTasks();renderCalendar();renderGrades();renderNotes();renderLearning();renderUniversities();renderFocus();renderSettings();renderCharts();renderHub()}
function openModal(title,fields,onSave){$("#modalTitle").textContent=title;$("#modalFields").innerHTML=fields.map(f=>{const id="f_"+f.name;let control;if(f.type==="textarea")control=`<textarea class="form-textarea" id="${id}" name="${f.name}" placeholder="${f.placeholder||""}" ${f.required?"required":""}>${escapeHTML(f.value||"")}</textarea>`;else if(f.type==="select")control=`<select class="form-select" id="${id}" name="${f.name}" ${f.required?"required":""}>${f.options.map(o=>`<option value="${escapeHTML(o)}">${escapeHTML(o)}</option>`).join("")}</select>`;else control=`<input class="form-input" id="${id}" name="${f.name}" type="${f.type||"text"}" value="${escapeHTML(f.value||"")}" placeholder="${f.placeholder||""}" ${f.required?"required":""}>`;return `<div class="modal-field"><label for="${id}">${f.label}</label>${control}</div>`}).join("");$("#modalBackdrop").classList.add("open");$("#modalBackdrop").setAttribute("aria-hidden","false");$("#modalForm").onsubmit=e=>{e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget).entries());onSave(values);closeModal()};setTimeout(()=>$("#modalFields input,#modalFields textarea")?.focus(),80)}
function closeModal(){$("#modalBackdrop").classList.remove("open");$("#modalBackdrop").setAttribute("aria-hidden","true")}
function taskFields(date=dateKey(new Date())){return [{name:"title",label:"What do you need to do?",placeholder:"e.g. Revise quadratic functions",required:true},{name:"subject",label:"Subject",type:"select",options:["Personal",...data.subjects.map(s=>s.name)]},{name:"type",label:"Type",type:"select",options:["Study","Homework","Revision","Exam","Other"]},{name:"date",label:"Date",type:"date",value:date,required:true},{name:"time",label:"Time (optional)",type:"time"}]}
function addTask(date){openModal("Plan a little study step",taskFields(date),v=>{data.tasks.push({id:crypto.randomUUID(),...v,done:false});save();toast("Your task has been added ✿")})}
function addSubject(){openModal("Add a subject",[{name:"name",label:"Subject name",placeholder:"e.g. Mathematics L2",required:true},{name:"category",label:"Category",type:"select",options:["Mathematics","Science","Languages","Humanities","Other"]},{name:"icon",label:"Small symbol",placeholder:"e.g. ✦",value:"✦"},{name:"description",label:"A little description",placeholder:"What will you learn?"}],v=>{data.subjects.push({id:crypto.randomUUID(),...v,color:["#f8e6eb","#e6eff5","#e5f0e5","#eee8f5","#f8eddf"][data.subjects.length%5],progress:0});save();toast("New subject added!")})}
function addGrade(){openModal("Record a result",[{name:"subject",label:"Subject",type:"select",options:data.subjects.map(s=>s.name).concat("Other"),required:true},{name:"assessment",label:"Assessment",placeholder:"e.g. Biology quiz",required:true},{name:"score",label:"Score (%)",type:"number",placeholder:"e.g. 92",required:true},{name:"date",label:"Date",type:"date",value:dateKey(new Date())}],v=>{data.grades.unshift({id:crypto.randomUUID(),...v});save();toast("Result saved. Keep going!")})}
function addNote(){openRichNote()}
function completeTask(id,checked){const t=data.tasks.find(t=>t.id===id);if(t){t.done=checked;save();toast(checked?"One more little win!":"Task moved back to your list.")}}
async function init(){const now=new Date();$("#todayDate").textContent=now.toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});const quotes=["Small progress is still progress. Keep going.","You are allowed to learn one step at a time.","Your effort today is building your tomorrow.","A little consistency goes a long way.","You can do hard things, one page at a time."];$("#dailyQuote").textContent=quotes[now.getDate()%quotes.length];$$("[data-page]").forEach(b=>b.addEventListener("click",()=>setPage(b.dataset.page)));$$("[data-go]").forEach(b=>b.addEventListener("click",()=>setPage(b.dataset.go)));$("#mobileMenu").onclick=()=>$("#sidebar").classList.toggle("open");$("#quickAdd").onclick=()=>addTask();$("#addTaskHome").onclick=()=>addTask();$("#addTaskPage").onclick=()=>addTask();$("#addPlannerTask").onclick=()=>addTask(dateKey(selectedDate));$("#addDayTask").onclick=()=>addTask(dateKey(selectedDate));$("#addSubject").onclick=addSubject;$("#addOutcome").onclick=addOutcome;$("#learningSubject").addEventListener("change",e=>{window.selectedLearningSubject=e.target.value;renderLearning()});$("#addUniversity").onclick=addUniversity;$("#addGrade").onclick=addGrade;bindNoteEditor();$("#addNote").onclick=addNote;$("#prevMonth").onclick=()=>{if(calendarView==="month")calendarMonth.setMonth(calendarMonth.getMonth()-1);else selectedDate.setDate(selectedDate.getDate()-(calendarView==="week"?7:1));renderCalendar()};$("#nextMonth").onclick=()=>{if(calendarView==="month")calendarMonth.setMonth(calendarMonth.getMonth()+1);else selectedDate.setDate(selectedDate.getDate()+(calendarView==="week"?7:1));calendarMonth=new Date(selectedDate);renderCalendar()};$("#todayCalendar").onclick=()=>{selectedDate=new Date();calendarMonth=new Date();renderCalendar()};$$("[data-calendar-view]").forEach(b=>b.onclick=()=>{calendarView=b.dataset.calendarView;calendarMonth=new Date(selectedDate);renderCalendar()});$("#calendarGrid").addEventListener("click",e=>{const b=e.target.closest("[data-date]");if(b){selectedDate=new Date(b.dataset.date+"T12:00:00");calendarMonth=new Date(selectedDate);renderCalendar()}});$$(".filter-chip").forEach(b=>b.onclick=()=>{taskFilter=b.dataset.filter;$$(".filter-chip").forEach(x=>x.classList.toggle("active",x===b));renderTasks()});document.body.addEventListener("change",e=>{if(e.target.matches("[data-task-check]"))completeTask(e.target.dataset.taskCheck,e.target.checked);if(e.target.matches("[data-outcome-status]")){const s=data.subjects.find(x=>x.id===$("#learningSubject").value),o=s?.outcomes?.find(x=>x.id===e.target.dataset.outcomeStatus);if(o){o.status=e.target.value;o.done=e.target.value==="mastered";save();toast("Learning status updated.")}}});document.body.addEventListener("click",e=>{const goLearning=e.target.closest("[data-open-learning]");if(goLearning){window.selectedLearningSubject=goLearning.dataset.openLearning;setPage("learning")}const outcomeRemove=e.target.closest("[data-delete-outcome]");if(outcomeRemove){const s=data.subjects.find(x=>x.id===$("#learningSubject").value);if(s){s.outcomes=(s.outcomes||[]).filter(o=>o.id!==outcomeRemove.dataset.deleteOutcome);save();toast("Outcome removed.")}}const uniRemove=e.target.closest("[data-delete-university]");if(uniRemove){data.universities=(data.universities||[]).filter(u=>u.id!==uniRemove.dataset.deleteUniversity);save();toast("University removed.")}const del=e.target.closest("[data-delete-task]");if(del){data.tasks=data.tasks.filter(t=>t.id!==del.dataset.deleteTask);save();toast("Task removed.")}const ds=e.target.closest("[data-delete-subject]");if(ds){if(confirm("Remove this subject? Existing tasks and grades will stay saved.")){data.subjects=data.subjects.filter(s=>s.id!==ds.dataset.deleteSubject);save();toast("Subject removed.")}}const dg=e.target.closest("[data-delete-grade]");if(dg){data.grades=data.grades.filter(g=>g.id!==dg.dataset.deleteGrade);save();toast("Result removed.")}const dn=e.target.closest("[data-delete-note]");if(dn){data.notes=data.notes.filter(n=>n.id!==dn.dataset.deleteNote);save();toast("Note removed.")}const edit=e.target.closest("[data-edit-note]");if(edit&&!e.target.closest("[data-delete-note]")){const note=data.notes.find(n=>n.id===edit.dataset.editNote);if(note)openRichNote(note)}});$("#noteSearch").addEventListener("input",renderNotes);$("#noteSubjectFilter").addEventListener("change",renderNotes);$("#modalClose").onclick=closeModal;$("#modalCancel").onclick=closeModal;$("#modalBackdrop").addEventListener("click",e=>{if(e.target===$("#modalBackdrop"))closeModal()});document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal()});$("#saveSettings").onclick=()=>{data.profile={name:$("#settingName").value.trim(),school:$("#settingSchool").value.trim(),grade:$("#settingGrade").value.trim()};save();toast("Your details are saved.")};$("#exportData").onclick=()=>{const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="my-study-diary-backup.json";a.click();URL.revokeObjectURL(url);toast("Your backup is ready.")};$("#importData").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const parsed=JSON.parse(await f.text());if(!parsed||typeof parsed!=="object"||!Array.isArray(parsed.subjects)||!Array.isArray(parsed.tasks)||!Array.isArray(parsed.grades||[])||!Array.isArray(parsed.notes||[])||!Array.isArray(parsed.universities||[]))throw Error();data={...structuredClone(initial),...parsed,grades:Array.isArray(parsed.grades)?parsed.grades:[],notes:Array.isArray(parsed.notes)?parsed.notes:[],universities:Array.isArray(parsed.universities)?parsed.universities:[],profile:{...initial.profile,...(parsed.profile&&typeof parsed.profile==="object"?parsed.profile:{})}};save();toast("Backup imported successfully.")}catch{toast("That file doesn't look like a diary backup.")}e.target.value=""};$$(".preset").forEach(b=>b.onclick=()=>{if(timerRunning)return;$$(".preset").forEach(x=>x.classList.toggle("active",x===b));timerSeconds=Number(b.dataset.minutes)*60;updateTimer()});$("#timerStart").onclick=toggleTimer;$("#timerReset").onclick=()=>{clearInterval(timerInterval);timerRunning=false;timerSeconds=Number($(".preset.active").dataset.minutes)*60;$("#timerStart").textContent="Start focus";$("#timerStatus").textContent="A fresh start is always possible.";updateTimer()};renderAll();updateTimer();await initCloudAuth()}
function updateTimer(){$("#timerDisplay").textContent=String(Math.floor(timerSeconds/60)).padStart(2,"0")+":"+String(timerSeconds%60).padStart(2,"0")}
function toggleTimer(){if(timerRunning){clearInterval(timerInterval);timerRunning=false;$("#timerStart").textContent="Resume focus";$("#timerStatus").textContent="Paused. Take your time."}else{timerRunning=true;$("#timerStart").textContent="Pause";$("#timerStatus").textContent="You're doing great. Stay with it.";timerInterval=setInterval(()=>{timerSeconds--;updateTimer();if(timerSeconds<=0){clearInterval(timerInterval);timerRunning=false;const mins=Number($(".preset.active").dataset.minutes);data.focusMinutes+=mins;data.focusToday+=mins;data.focusSessions++;hubDefaults();data.studyLogs.unshift({id:crypto.randomUUID(),subject:"Focus session",date:dateKey(new Date()),minutes:mins,summary:"Completed a focus-room session."});save();$("#timerStart").textContent="Start again";$("#timerStatus").textContent="Lovely work. You completed a focus session!";toast("Focus session complete. Well done!");timerSeconds=mins*60;updateTimer()}},1000)}}

function renderCharts(){
 const bar=$("#subjectBarChart"),pie=$("#taskPieChart"),line=$("#gradeLineChart");if(!bar||!pie||!line)return;
 const totals=data.subjects.map(s=>({name:s.name,done:data.tasks.filter(t=>t.subject===s.name&&t.done).length,total:data.tasks.filter(t=>t.subject===s.name).length}));
 const max=Math.max(1,...totals.map(x=>x.total));
 bar.innerHTML=totals.length?'<div class="bar-chart">'+totals.map((x,i)=>'<div class="bar-row"><span class="bar-label">'+escapeHTML(x.name)+'</span><div class="bar-track"><span style="width:'+Math.max(x.total?4:0,x.total/max*100)+'%;background:'+data.subjects[i].color+'"></span></div><b>'+x.done+'/'+x.total+'</b></div>').join('')+'</div>':empty("Add subjects to see your progress.");
 const done=data.tasks.filter(t=>t.done).length,pending=data.tasks.length-done,pct=data.tasks.length?done/data.tasks.length*100:0;
 pie.innerHTML=data.tasks.length?'<div class="pie-layout"><div class="pie-donut" style="background:conic-gradient(#a9cdb0 0 '+pct+'%,#f2dce4 '+pct+'% 100%)"><div><strong>'+Math.round(pct)+'%</strong><small>completed</small></div></div><div class="pie-legend"><span><i class="legend-dot done-dot"></i>Completed · '+done+'</span><span><i class="legend-dot pending-dot"></i>To do · '+pending+'</span></div></div>':empty("Add tasks to see your task mix.");
 const grades=[...data.grades].filter(g=>Number.isFinite(Number(g.score))).slice(0,8).reverse();
 if(grades.length<2){line.innerHTML=empty("Add at least two results to see your grade trend.");return}
 const pts=grades.map((g,i)=>({x:35+i*(530/(grades.length-1)),y:150-(Math.max(0,Math.min(100,Number(g.score)))*1.25)}));
 line.innerHTML='<svg viewBox="0 0 600 190" role="img" aria-label="Recent grade trend"><path d="M35 25 V150 H565" fill="none" stroke="#eee5e7" stroke-width="2"/><path d="'+pts.map((p,i)=>(i?"L":"M")+p.x+","+p.y).join(" ")+'" fill="none" stroke="#c88ca2" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'+pts.map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="5" fill="#c88ca2"/>').join("")+pts.map((p,i)=>'<text x="'+p.x+'" y="174" text-anchor="middle" font-size="10" fill="#988d98">'+escapeHTML(grades[i].subject.slice(0,9))+'</text>').join("")+'</svg>';
}
let activeNoteTheme="pink",drawing=false,lastPoint=null,editingNoteId=null;
const noteThemes={pink:"#fff8fa",blue:"#f5faff",lilac:"#faf7ff",peach:"#fff8f1",mint:"#f5fbf6"};
function openRichNote(note=null){
 editingNoteId=note?.id||null;$("#editorTitle").value=note?.title||"";
 $("#editorSubject").innerHTML='<option value="General">General</option>'+data.subjects.map(s=>'<option>'+escapeHTML(s.name)+'</option>').join("");$("#editorSubject").value=note?.subject||"General";
 $("#noteContent").innerHTML=note?.body||"";activeNoteTheme=note?.theme||"pink";
 $$(".note-theme").forEach(b=>b.classList.toggle("active",b.dataset.theme===activeNoteTheme));
 $("#notePageColor").value=note?.pageColor||noteThemes[activeNoteTheme];$("#noteWorkspace").style.setProperty("--note-paper",$("#notePageColor").value);
 const canvas=$("#noteCanvas"),ctx=canvas.getContext("2d");ctx.clearRect(0,0,canvas.width,canvas.height);
 if(note?.drawing){const img=new Image();img.onload=()=>ctx.drawImage(img,0,0,canvas.width,canvas.height);img.src=note.drawing}
 setPage("note-editor");
}
function insertImageFile(file){if(!file||!file.type.startsWith("image/"))return;const reader=new FileReader();reader.onload=()=>{document.execCommand("insertHTML",false,'<img src="'+reader.result+'" alt="Note image" style="max-width:100%;height:auto;border-radius:12px">');$("#noteContent").focus()};reader.readAsDataURL(file)}
function setupDrawing(){
 const canvas=$("#noteCanvas"),ctx=canvas.getContext("2d");
 function point(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height}}
 canvas.addEventListener("pointerdown",e=>{drawing=true;lastPoint=point(e);canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener("pointermove",e=>{if(!drawing)return;const p=point(e),type=$("#penType").value;ctx.beginPath();ctx.moveTo(lastPoint.x,lastPoint.y);ctx.lineTo(p.x,p.y);ctx.lineCap="round";ctx.lineJoin="round";ctx.globalCompositeOperation=type==="eraser"?"destination-out":"source-over";ctx.strokeStyle=$("#penColor").value;ctx.lineWidth=Number($("#penSize").value)*(type==="marker"?2.5:type==="pencil"?.65:type==="highlighter"?3:type==="eraser"?5:1);ctx.globalAlpha=type==="highlighter"?.22:type==="pencil"?.55:1;ctx.stroke();ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";lastPoint=p});
 const stop=()=>{drawing=false;lastPoint=null};canvas.addEventListener("pointerup",stop);canvas.addEventListener("pointercancel",stop);$("#clearDrawing").onclick=()=>ctx.clearRect(0,0,canvas.width,canvas.height);
}
function saveRichNote(){
 const title=$("#editorTitle").value.trim(),body=$("#noteContent").innerHTML;if(!title){toast("Please give your note a title.");$("#editorTitle").focus();return}
 const canvas=$("#noteCanvas"),blank=document.createElement("canvas");blank.width=canvas.width;blank.height=canvas.height;const hasDrawing=canvas.toDataURL()!==blank.toDataURL();
 const note={id:editingNoteId||crypto.randomUUID(),title,subject:$("#editorSubject").value,body,theme:activeNoteTheme,pageColor:$("#notePageColor").value,drawing:hasDrawing?canvas.toDataURL("image/png"):"",date:niceDate(dateKey(new Date()),{month:"short",day:"numeric",year:"numeric"})};
 const idx=data.notes.findIndex(n=>n.id===note.id);if(idx>=0)data.notes[idx]={...data.notes[idx],...note};else data.notes.unshift(note);save();setPage("notes");toast("Your note has been saved ✿");
}
function bindNoteEditor(){
 $("#addNote").onclick=()=>openRichNote();$("#backToNotes").onclick=()=>setPage("notes");$("#saveRichNote").onclick=saveRichNote;
 $$(".note-theme").forEach(b=>b.onclick=()=>{activeNoteTheme=b.dataset.theme;$$(".note-theme").forEach(x=>x.classList.toggle("active",x===b));$("#notePageColor").value=noteThemes[activeNoteTheme];$("#noteWorkspace").style.setProperty("--note-paper",noteThemes[activeNoteTheme])});
 $("#notePageColor").oninput=e=>$("#noteWorkspace").style.setProperty("--note-paper",e.target.value);
 $("#fontFamily").onchange=e=>{$("#noteContent").focus();document.execCommand("fontName",false,e.target.value)};
 $("#fontSize").onchange=e=>{$("#noteContent").focus();document.execCommand("fontSize",false,e.target.value)};
 $("#fontColor").oninput=e=>{$("#noteContent").focus();document.execCommand("foreColor",false,e.target.value)};
 $("#highlightColor").oninput=e=>{$("#noteContent").focus();document.execCommand("hiliteColor",false,e.target.value)};
 $$(".editor-toolbar [data-command]").forEach(b=>b.onclick=()=>{$("#noteContent").focus();document.execCommand(b.dataset.command,false,null)});
 $("#addImageToNote").onclick=()=>$("#noteImageInput").click();$("#noteImageInput").onchange=e=>{insertImageFile(e.target.files[0]);e.target.value=""};setupDrawing();
}


function hubDefaults(){["resources","flashcards","mistakes","papers","studyLogs","goals","exams","trash","recent"].forEach(k=>{if(!Array.isArray(data[k]))data[k]=[]})}
function hubModalSelect(){return data.subjects.map(s=>s.name)}
function addHubItem(kind){
 const subjectFields=[{name:"subject",label:"Subject",type:"select",options:hubModalSelect()}];
 const configs={
 resource:{title:"Add a study resource",fields:[{name:"title",label:"Resource title",required:true},{name:"topic",label:"Topic"},{...subjectFields[0]},{name:"url",label:"Link (optional)",placeholder:"https://…"}]},
 flashcard:{title:"Create a flashcard",fields:[{name:"front",label:"Question / prompt",type:"textarea",required:true},{name:"back",label:"Answer",type:"textarea",required:true},...subjectFields]},
 mistake:{title:"Add to your mistake notebook",fields:[{name:"topic",label:"Topic",required:true},...subjectFields,{name:"mistake",label:"What did you find difficult?",type:"textarea",required:true},{name:"correction",label:"Correct method / reminder",type:"textarea"}]},
 paper:{title:"Record a past-paper attempt",fields:[{name:"paper",label:"Paper name",required:true},...subjectFields,{name:"date",label:"Date",type:"date",value:dateKey(new Date())},{name:"score",label:"Score (%)",type:"number",required:true},{name:"topics",label:"Topics to revisit"}]},
 studyLog:{title:"Log a study session",fields:[...subjectFields,{name:"date",label:"Date",type:"date",value:dateKey(new Date())},{name:"minutes",label:"Minutes studied",type:"number",required:true},{name:"summary",label:"What did you study?",type:"textarea"}]},
 goal:{title:"Set an academic goal",fields:[{name:"title",label:"Goal",required:true},...subjectFields,{name:"due",label:"Target date",type:"date"},{name:"details",label:"Small next step",type:"textarea"}]},
 exam:{title:"Add an exam countdown",fields:[{name:"title",label:"Exam",required:true},...subjectFields,{name:"date",label:"Exam date",type:"date",required:true}]}
 };
 const cfg=configs[kind];openModal(cfg.title,cfg.fields,v=>{const key={resource:"resources",flashcard:"flashcards",mistake:"mistakes",paper:"papers",studyLog:"studyLogs",goal:"goals",exam:"exams"}[kind];data[key].unshift({id:crypto.randomUUID(),...v,createdAt:dateKey(new Date()),favorite:false});save();toast("Saved to your study hub.")});
}
function renderWeeklyReport(){
 const today=new Date(),day=today.getDay(),monday=new Date(today);monday.setDate(today.getDate()-(day===0?6:day-1));monday.setHours(0,0,0,0);
 const days=Array.from({length:7},(_,i)=>{const d=new Date(monday);d.setDate(monday.getDate()+i);return dateKey(d)});
 const logs=data.studyLogs.filter(x=>days.includes(x.date));
 const minutes=logs.reduce((sum,x)=>sum+(Number(x.minutes)||0),0);
 const papers=data.papers.filter(x=>days.includes(x.date));
 const completed=data.tasks.filter(x=>x.done&&days.includes(x.date)).length;
 const report=$("#weeklyReport");if(!report)return;
 $("#reportWeekLabel").textContent=niceDate(days[0],{month:"short",day:"numeric"})+" – "+niceDate(days[6],{month:"short",day:"numeric"});
 const byDay=days.map(day=>({minutes:logs.filter(x=>x.date===day).reduce((s,x)=>s+(Number(x.minutes)||0),0)}));
 const max=Math.max(60,...byDay.map(x=>x.minutes));
 const bars=byDay.map((x,i)=>'<div class="weekly-bar-col"><div class="weekly-bar-track"><span style="height:'+Math.max(3,Math.round(x.minutes/max*100))+'%"></span></div><small>'+["M","T","W","T","F","S","S"][i]+'</small><b>'+x.minutes+'m</b></div>').join("");
 report.innerHTML='<div class="weekly-stat"><strong>'+Math.round(minutes/60*10)/10+'h</strong><small>Study logged</small></div><div class="weekly-stat"><strong>'+logs.length+'</strong><small>Study sessions</small></div><div class="weekly-stat"><strong>'+completed+'</strong><small>Tasks completed</small></div><div class="weekly-stat"><strong>'+papers.length+'</strong><small>Past papers</small></div><div class="weekly-bars">'+bars+'</div>';
}
async function uploadStudyResource(file){
 const status=$("#uploadStatus");if(!file)return;
 if(!supabaseClient||!cloudUser||!cloudReady){status.textContent="Log in to your study account before uploading.";toast("Log in to enable file uploads.");return;}
 if(file.size>25*1024*1024){status.textContent="Please choose a file smaller than 25 MB.";toast("This file is too large.");return;}
 const safeName=file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g,"-").slice(-100)||"study-file";
 const path=cloudUser.id+"/"+crypto.randomUUID()+"-"+safeName;status.textContent="Uploading "+file.name+"…";
 try{
  const {error}=await supabaseClient.storage.from("study-library").upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type||"application/octet-stream"});if(error)throw error;
  const {data:publicData}=supabaseClient.storage.from("study-library").getPublicUrl(path);
  data.resources.unshift({id:crypto.randomUUID(),title:file.name,topic:"Uploaded file",subject:"General",url:publicData.publicUrl,storagePath:path,fileName:file.name,fileType:file.type||"File",createdAt:dateKey(new Date()),favorite:false});
  save();status.textContent="Uploaded: "+file.name;toast("File added to your study library.");
 }catch(error){console.error("Study file upload failed",error);status.textContent="Upload failed: "+(error.message||"Please try again.");toast("The file could not be uploaded.");}
}
function trackRecentResource(id){
 const item=data.resources.find(x=>x.id===id);if(!item)return;
 data.recent=(data.recent||[]).filter(x=>x.id!==id);data.recent.unshift({id:item.id,title:item.title,url:item.url,subject:item.subject,openedAt:new Date().toISOString()});data.recent=data.recent.slice(0,12);
 localStorage.setItem(STORE_KEY,JSON.stringify(data));queueCloudSave();
}
function renderHub(){
 hubDefaults();renderWeeklyReport();
 const renderList=(id,items,html,emptyText)=>{const el=$("#"+id);if(el)el.innerHTML=items.length?items.map(html).join(""):empty(emptyText,"✧")};
 renderList("resourceList",data.resources.filter(x=>!x.deleted),x=>'<div class="hub-item"><div><strong>'+escapeHTML(x.title)+'</strong><small>'+escapeHTML(x.subject||"General")+' · '+escapeHTML(x.topic||"Resource")+'</small>'+(x.url?'<a data-open-resource="'+x.id+'" href="'+escapeHTML(x.url)+'" target="_blank" rel="noopener">Open resource ↗</a>':'')+'</div><div class="hub-actions"><button data-fav-resource="'+x.id+'">'+(x.favorite?"★":"☆")+'</button><button data-trash-resource="'+x.id+'">Move to bin</button></div></div>',"Your study resources will appear here.");
 renderList("mistakeList",data.mistakes,x=>'<div class="hub-item"><div><strong>'+escapeHTML(x.topic)+'</strong><small>'+escapeHTML(x.subject)+'</small><p>'+escapeHTML(x.mistake)+'</p>'+(x.correction?'<p class="hub-correction">'+escapeHTML(x.correction)+'</p>':'')+'</div><button data-remove-kind="mistakes" data-remove-id="'+x.id+'">×</button></div>',"No mistakes logged yet.");
 renderList("paperList",data.papers,x=>'<div class="hub-item"><div><strong>'+escapeHTML(x.paper)+'</strong><small>'+escapeHTML(x.subject)+' · '+escapeHTML(x.date)+'</small><p>Score: '+escapeHTML(x.score)+'%'+(x.topics?' · Review: '+escapeHTML(x.topics):"")+'</p></div><button data-remove-kind="papers" data-remove-id="'+x.id+'">×</button></div>',"Your attempts will appear here.");
 renderList("studyLogList",data.studyLogs.slice(0,6),x=>'<div class="hub-item"><div><strong>'+escapeHTML(x.subject)+' · '+escapeHTML(x.minutes)+' min</strong><small>'+escapeHTML(x.date)+'</small><p>'+escapeHTML(x.summary||"Study session")+'</p></div></div>',"Log your first study session.");
 renderList("goalList",data.goals,x=>'<div class="hub-item"><div><strong>'+escapeHTML(x.title)+'</strong><small>'+escapeHTML(x.subject)+' · '+escapeHTML(x.due||"No deadline")+'</small><p>'+escapeHTML(x.details||"")+'</p></div><label class="hub-done"><input type="checkbox" data-goal-done="'+x.id+'" '+(x.done?"checked":"")+'> Done</label></div>',"Set a small academic goal.");
 renderList("examList",data.exams,x=>{const days=Math.ceil((new Date(x.date+"T00:00:00")-new Date(dateKey(new Date())+"T00:00:00"))/86400000);return '<div class="hub-item"><div><strong>'+escapeHTML(x.title)+'</strong><small>'+escapeHTML(x.subject)+' · '+escapeHTML(x.date)+'</small></div><b class="countdown">'+(days<0?"Passed":days===0?"Today":days+" days")+'</b></div>'}, "Add an upcoming exam.");
 const cards=data.flashcards;
 $("#flashcardArea").innerHTML=cards.length?cards.slice(0,1).map(x=>'<div class="flashcard" data-flip-card="'+x.id+'"><small>'+escapeHTML(x.subject)+'</small><strong>'+(x.revealed?escapeHTML(x.back):escapeHTML(x.front))+'</strong><span>Tap to '+(x.revealed?"see question":"reveal answer")+'</span></div><div class="hub-card-controls"><button class="secondary-button" data-next-card="'+x.id+'">Next card</button><button data-remove-kind="flashcards" data-remove-id="'+x.id+'">Delete</button></div><small>'+cards.length+' cards saved</small>'):'<div class="empty-state">Create flashcards for active recall.</div>');
 const recent=[...data.resources.filter(x=>x.favorite).map(x=>({...x,recentLabel:"★ Favourite"})),...(data.recent||[]).map(x=>({...x,recentLabel:"Recently opened"}))].filter((x,i,a)=>a.findIndex(y=>y.id===x.id)===i).slice(0,8);
 renderList("hubRecent",recent,x=>'<div class="hub-item"><div><strong>'+escapeHTML(x.title)+'</strong><small>'+(x.recentLabel||"Recently opened")+'</small></div>'+(x.url?'<a href="'+escapeHTML(x.url)+'" target="_blank" rel="noopener">Open ↗</a>':"")+'</div>',"Favourite resources and recently opened items will appear here.");
 renderList("hubTrash",data.trash,x=>'<div class="hub-item"><div><strong>'+escapeHTML(x.title)+'</strong><small>Deleted resource</small></div><button data-restore-resource="'+x.id+'">Restore</button></div>',"Your recycle bin is empty.");
 const q=$("#hubSearch")?.value.trim().toLowerCase()||"";
 const matches=[...data.resources.map(x=>({...x,kind:"Resource",text:x.title+" "+x.topic+" "+x.subject})),...data.flashcards.map(x=>({...x,kind:"Flashcard",text:x.front+" "+x.back+" "+x.subject})),...data.mistakes.map(x=>({...x,kind:"Mistake",text:x.topic+" "+x.mistake+" "+x.correction})),...data.goals.map(x=>({...x,kind:"Goal",text:x.title+" "+x.details}))].filter(x=>q&&x.text.toLowerCase().includes(q)).slice(0,10);
 $("#hubSearchResults").innerHTML=q?(matches.length?matches.map(x=>'<div class="hub-search-result"><b>'+escapeHTML(x.kind)+'</b> '+escapeHTML(x.title||x.topic||x.front)+'</div>').join(""):empty("No matching study items.")):"";
}
function exportNotes(){const text=data.notes.map(n=>n.title+"\n"+(n.subject||"General")+" · "+(n.date||"")+"\n"+(n.body||"").replace(/<[^>]*>/g," ")+"\n\n").join("---\n\n");const blob=new Blob([text||"No notes saved yet."],{type:"text/plain;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="my-study-notes.txt";a.click();URL.revokeObjectURL(url)}
function bindHub(){
 const bind=(id,kind)=>$("#"+id).onclick=()=>addHubItem(kind);
 bind("addResource","resource");bind("addFlashcard","flashcard");bind("addMistake","mistake");bind("addPaper","paper");bind("addStudyLog","studyLog");bind("addGoal","goal");bind("addExam","exam");
 $("#exportNotes").onclick=exportNotes;$("#hubSearch").oninput=renderHub;$("#uploadResourceFile").onclick=()=>$("#resourceFileInput").click();$("#resourceFileInput").onchange=e=>{uploadStudyResource(e.target.files[0]);e.target.value="";};
 document.body.addEventListener("click",e=>{
  const opened=e.target.closest("[data-open-resource]");if(opened)trackRecentResource(opened.dataset.openResource);
  const fav=e.target.closest("[data-fav-resource]");if(fav){const x=data.resources.find(r=>r.id===fav.dataset.favResource);if(x){x.favorite=!x.favorite;save()}}
  const trash=e.target.closest("[data-trash-resource]");if(trash){const i=data.resources.findIndex(r=>r.id===trash.dataset.trashResource);if(i>=0){data.trash.unshift({...data.resources[i],deleted:true});data.resources.splice(i,1);save();toast("Moved to recycle bin.")}}
  const restore=e.target.closest("[data-restore-resource]");if(restore){const i=data.trash.findIndex(r=>r.id===restore.dataset.restoreResource);if(i>=0){const x=data.trash.splice(i,1)[0];delete x.deleted;data.resources.unshift(x);save()}}
  const remove=e.target.closest("[data-remove-kind]");if(remove){const key=remove.dataset.removeKind;data[key]=data[key].filter(x=>x.id!==remove.dataset.removeId);save()}
  const flip=e.target.closest("[data-flip-card]");if(flip){const x=data.flashcards.find(c=>c.id===flip.dataset.flipCard);if(x){x.revealed=!x.revealed;renderHub()}}
  const next=e.target.closest("[data-next-card]");if(next&&data.flashcards.length){const x=data.flashcards.shift();x.revealed=false;data.flashcards.push(x);save()}
 });
 document.body.addEventListener("change",e=>{if(e.target.matches("[data-goal-done]")){const x=data.goals.find(g=>g.id===e.target.dataset.goalDone);if(x){x.done=e.target.checked;save()}}});
}

document.addEventListener("DOMContentLoaded",()=>{bindHub();init()});