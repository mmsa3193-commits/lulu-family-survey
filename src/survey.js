
let questions=[
["هل شاهدتم الفيديو مع ابنتكم؟","نعم، كاملًا","شاهدنا جزءًا منه","لم نشاهده معًا"],
["ماذا فعلتم بعد المشاهدة؟","اخترنا درسًا وراجعناه","اخترنا درسًا ولم نبدأ بعد","لم نختر درسًا"],
["كيف بدا قلق ابنتكم من الاختبارات بعد المشاهدة مقارنة بما قبلها؟","قلّ","بقي كما كان","زاد","لم أتمكن من الملاحظة"],
["كيف تغيّرت رغبتها في المراجعة بعد المشاهدة؟","زادت","بقيت كما كانت","قلّت","لم أتمكن من الملاحظة"],
["ما مدى رضاكم عن الفيديو؟","راضٍ جدًا","راضٍ","محايد","غير راضٍ","غير راضٍ إطلاقًا"],
["هل لديكم اقتراح للمرة القادمة؟"],
["ما الذي حال دون المشاهدة معًا؟","تعذّر فتح الرابط","لم يتوفر وقت","لم يصلنا الفيديو","سبب آخر"]]
let a={},i=0,q=document.getElementById('q'),busy=false
const bg=['#daf2e7','#fff0c8','#fbe2e7','#dfedfc','#eee5fa'],icons=['🌿','🌼','🌷','🦋','⭐']
function go(n){i+=n;draw();q.scrollIntoView({block:'nearest'})}
function choose(k,j,el){
 if(busy)return
 busy=true;el.setAttribute('aria-pressed','true');el.lastElementChild.textContent='✓'
 if(k===0 && (j===2)!==(a[0]===2))a={5:a[5]}
 a[k]=j;setTimeout(()=>{busy=false;go(1)},300)
}
function draw(){
 let seq=a[0]===2?[0,6,5]:[0,1,2,3,4,5],k=seq[i]
 if(k===undefined){q.innerHTML='<h2>شكرًا لمشاركتكم 🌷</h2>تم إرسال إجاباتكم وحفظها في قسم التجربة.<br><button onclick="rid=crypto.randomUUID();a={};go(-i)">تجربة من جديد</button>';return}
 let [title,...opts]=questions[k]
 q.innerHTML='<small>'+(i===0?'اضغطوا على إجابة للانتقال تلقائيًا':k===5?'آخر خطوة':'السؤال '+(i+1).toLocaleString('ar-SA')+' من '+seq.length.toLocaleString('ar-SA'))+'</small><div class="track">'+seq.map((v,j)=>'<i class="'+(j<=i?'on':'')+'"></i>').join('')+'</div><h2>'+title+'</h2>'+
 (k===5?'<textarea rows="3" maxlength="300" placeholder="يمكنكم ترك الخانة فارغة. نرجو عدم ذكر أسماء." oninput="a[5]=this.value"></textarea><small>الاقتراح اختياري. يمكنكم الإرسال دون كتابة.</small><button style="width:100%;margin:12px 0;font-weight:bold" onclick="send(this)">إرسال الإجابات</button><p role="alert"></p>':
 opts.map((o,j)=>'<button class="choice" aria-pressed="'+(a[k]===j)+'" style="--bg:'+bg[j]+'" onclick="choose('+k+','+j+',this)"><i aria-hidden="true">'+icons[j]+'</i>'+o+'<span aria-hidden="true">'+(a[k]===j?'✓':'‹')+'</span></button>').join(''))+
 (i?'<button class="back" onclick="if(!busy)go(-1)">السابق</button>':'')
 if(k===5)q.querySelector('textarea').value=a[5]||''
}
let rid=crypto.randomUUID()
async function send(btn){
 if(busy)return;busy=true
 q.querySelectorAll('button,textarea').forEach(b=>b.disabled=true)
 btn.textContent='جارٍ الإرسال…'
 try{
 let r=await fetch('/submit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:rid,a})})
 if(!r.ok||!(await r.json()).saved)throw Error()
 go(1)
 }catch{q.querySelectorAll('button,textarea').forEach(b=>b.disabled=false);btn.textContent='إعادة الإرسال';q.querySelector('p').textContent='تعذر تأكيد الحفظ. تحققوا من الاتصال ثم حاولوا مجددًا.'}finally{busy=false}
}
const lock=document.querySelector('#lockbox'),code=document.querySelector('#codebox'),note=document.querySelector('#notice')
function admin(){if(!busy){code.value='';note.textContent='';lock.showModal();code.focus()}}
lock.onclose=()=>code.value=''
document.querySelector('#gate').onsubmit=e=>{e.preventDefault();unlock().catch(()=>note.textContent='تعذر الاتصال، حاولي مجددًا')}
async function unlock(){
 let pin=code.value.replace(/[٠-٩]/g,x=>'٠١٢٣٤٥٦٧٨٩'.indexOf(x));code.value=''
 let r=await fetch('/results',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pin})})
 if(!lock.open)return
 if(r.status===422){note.textContent='كلمة المرور غير صحيحة';code.focus();return}
 lock.close()
 if(r.status===401){location.href='/signin-with-chatgpt?returnTo=/';return}if(!r.ok){alert('هذه الصفحة خاصة بحساب الإدارة');return}
 let rows=await r.json(),m=document.querySelector('main')
 m.innerHTML='<button onclick="location.reload()">الاستبانة</button><button onclick="admin()">تحديث</button><h1>لوحة الإدارة</h1><b>ردود التجربة فقط · '+rows.length+'</b><p>لا تدخل في نتائج الأسر.</p>'
 for(let k of [0,1,2,3,4,6,5]){
 let box=document.createElement('article'),v=rows.map(a=>a[k]).filter(x=>x!==undefined&&x!=='')
 box.innerHTML='<h2>'+questions[k][0]+'</h2>'
 if(!v.length)box.append('لا توجد إجابات بعد')
 else if(k===5)for(let x of v){let p=document.createElement('p');p.textContent=x;box.append(p)}
 else questions[k].slice(1).forEach((o,j)=>{let n=v.filter(x=>x===j).length;box.innerHTML+='<div>'+o+' · '+n+' من '+v.length+'</div><progress style="width:100%;accent-color:#145650" value="'+n+'" max="'+v.length+'"></progress>'})
 m.append(box)
 }
 m.append('استبانة لولو • نسخة تطوير تجريبية');scrollTo(0,0)
}
draw()
const botEl=id=>document.getElementById(id)
function makePlan(){
 const times=[[2,4,3,1],[3,6,4,2],[5,12,9,4]][botEl('minutes').selectedIndex]
 const task=[
 ['اختاروا سطرين من كتابها وتوقّعوا موضوعهما من العنوان.','اقرؤوا بالتناوب واشرحوا كلمة جديدة بمثال.','تروي ما قرأت ثم تكتب كلمة من الذاكرة.','قارنوا الكلمة بالكتاب وامدحوا ما أتقنته.'],
 ['اختاروا مهارة واحدة وابدؤوا بمثال سهل.','مثّلوا المسألة بأقلام ثم دعوها ترسم الحل.','تجرّب مسألة مشابهة وتشرح كيف عرفت الإجابة.','تحققوا من الحل معًا وحدّدوا خطوة نجحت فيها.']
 ][botEl('subject').selectedIndex]
 botEl('planResult').textContent=task.map((s,k)=>times[k].toLocaleString('ar-SA')+' د • '+s).join('\n')+(times[0]===5?'\nيمكن تقسيم الوقت إلى جلستين، مع استراحة بينهما خارج وقت المذاكرة.':'')
}
botEl('askBot').onsubmit=e=>{e.preventDefault();answerBot(e.target.querySelector('input').value)}
function answerBot(x){
 const q=x.replace(/[أإآ]/g,'ا').replace(/[ً-ْ]/g,'')
 const m=q.match(/لغتي|قراء|املاء|رياضيات|حساب|جمع|طرح|مذاكر|خطة|خطه|راجع|مراجعة/)
 let reply=''
 if(/قران|اسلام|توحيد|فقه|تسميع|مواد الاختبار|وش المواد/.test(q))reply="الاختبارات في لغتي والرياضيات فقط. ما فيه اختبار في الدراسات الإسلامية أو القرآن الكريم."
 else if(/قلق|خوف|خاف|توتر|تبكي/.test(q))reply='جرّبوا قول «خلّينا نحل سؤالًا سهلًا سوا، والغلط فرصة نتعلّم». اتركوها تختار البداية، وشجّعوا محاولتها بعيدًا عن المقارنة.'
 else if(/نسي|تنسى|تتشتت|تشتت|تركيز|تركز|تمل/.test(q))reply='خلّوا أمامها كتابًا وقلمًا فقط. اختاروا سؤالًا واحدًا، وبعد خمس دقائق اطلبوا منها تشرح لكم الفكرة كأنها المعلمة، ثم خذوا استراحة قصيرة.'
 else if(/تشغيل|يفتح|يشتغل|الصوت|صوت|رابط/.test(q))reply='اضغطوا تشغيل وسط الفيديو وارفعوا صوت الجهاز. إذا تعذّر التشغيل، استخدموا رابط النافذة الأخرى أسفل الفيديو، ثم عودوا للإجابة هنا.'
 else if(/ما شاهد|ما شف|لم نشاهد/.test(q))reply='اختاروا «لم نشاهده معًا»، ثم حدّدوا السبب. يساعدنا هذا في تسهيل وصول الفيديو إليكم.'
 else if(/الهدف|الاثر|راينا|رايكم|ليش|فائده|فائدة/.test(q))reply='عدد الرسائل يوضح كم أسرة وصلنا إليها بالإرسال. أنتم تخبروننا ماذا حدث بعده، حتى نعرف ما نكرره وما نغيّره في المراجعة القادمة.'
 else if(/اسم|خصوص|بيانات/.test(q))reply='لا نطلب أسماء أو أرقامًا. نرجو عدم ذكر بيانات شخصية في الاقتراحات.'
 else if(/ارسال|ارسل|استبان|تعبئ|اجاوب|اكتب/.test(q))reply='اختاروا الإجابات بالضغط عليها. في آخر خطوة يمكن ترك الاقتراح فارغًا، ثم الضغط على «إرسال الإجابات» وانتظار تأكيد الحفظ.'
 else if(m){let n=botEl('subject');n.selectedIndex=/رياضيات|حساب|جمع|طرح/.test(q)?1:0;botEl('minutes').selectedIndex=/30|٣٠|نصف ساع/.test(q)?2:/15|١٥|ربع ساع/.test(q)?1:0;botEl('plans').open=true;makePlan();reply='جهزت لكم خطة بالأسفل. يمكنكم تعديل المادة والمدة ثم ضغط «اعرضي الخطة».'}
 else if(/مدرستي|الفيديو|مدته/.test(q))reply='أُرسل الفيديو عبر منصة مدرستي، ومدته دقيقة و٤٦ ثانية. يمكنكم مشاهدته أسفل هذه البطاقة.'
 else reply='ما عندي إجابة دقيقة لهذا السؤال. جرّبوا أحد الأسئلة أعلاه، أو تواصلوا مع المعلمة عبر مدرستي للاستفسارات الخاصة.'
 botEl('luluReply').textContent=reply
}

const au=document.querySelector('#talkAudio'),panel=document.querySelector('#helpLulu'),movie=document.querySelector('video'),pb=document.querySelector('#playVoice')
function startVoice(){movie.pause();au.play().catch(()=>pb.textContent='تشغيل صوت لولو')}
function openLulu(){panel.showModal();au.currentTime=0;startVoice()}
pb.onclick=()=>au.paused?startVoice():au.pause()
au.onplaying=()=>pb.textContent='إيقاف مؤقت'
au.onpause=()=>pb.textContent='متابعة الصوت'
au.onended=()=>pb.textContent='إعادة الاستماع'
panel.onclose=()=>au.pause()
movie.onplay=()=>au.pause()
