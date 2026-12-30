/* Shared by Start here and Find opportunities: understands what a visitor types.
   - plural and -ing forms reach the same word (volunteer, volunteers, volunteering)
   - common synonyms map to the listing kinds and cost filters
   - a place name is recognised so the visitor can confirm it as where they live (never as citizenship) */
(function(){
  var KINDS = {
    volunteering:['volunteer','volunteers','volunteering','voluntary','tatawwu','تطوع'],
    scholarship:['scholarship','scholarships','bursary','bursaries','grant','grants','burs','منحة','منح'],
    competition:['competition','competitions','contest','contests','olympiad','prize','prizes','challenge','essay'],
    internship:['internship','internships','intern','interns','placement','work experience'],
    fellowship:['fellowship','fellowships','fellow'],
    course:['course','courses','class','classes','mooc','learn online','study online'],
    programme:['programme','programmes','program','programs','summer school','camp','exchange']
  };
  var COSTS = {
    waiver:['fee waiver','fee waivers','waiver','waive','waived','cant afford fee','no money for fee'],
    free:['free','no cost','zero cost','costs nothing','without paying','no money','مجاني','مجانا'],
    noappfee:['free to apply','free application','free applications','no application fee','no application fees','without an application fee','without application fees','no fee to apply','apply for free','free entry','free to enter','no entry fee','no entry fees'],
    funded:['fully funded','full funding','full scholarship','all expenses paid']
  };
  var ABROAD = {
    kinds:{
      volunteering:['voluntariado','voluntario','voluntária','bénévolat','bénévole','relawan','志愿者','志愿','स्वयंसेवा','स्वयंसेवक','স্বেচ্ছাসেবা','স্বেচ্ছাসেবক','رضاکار','رضاکارانہ','волонтёр','волонтёрство'],
      scholarship:['beca','becas','bolsa','bolsas','bourse','bourses','beasiswa','奖学金','छात्रवृत्ति','বৃত্তি','وظیفہ','اسکالرشپ','стипендия','стипендии'],
      competition:['concurso','concursos','concours','lomba','kompetisi','竞赛','比赛','प्रतियोगिता','প্রতিযোগিতা','مسابقة','مقابلہ','конкурс','олимпиада'],
      internship:['prácticas','pasantía','estágio','estágios','magang','实习','इंटर्नशिप','ইন্টার্নশিপ','تدريب','انٹرنشپ','стажировка'],
      course:['curso','cursos','cours','kursus','课程','कोर्स','কোর্স','دورة','دورات','کورس','курс','курсы'],
      programme:['programa','programas','项目','कार्यक्रम','কর্মসূচি','برنامج','پروگرام','программа','программы']
    },
    costs:{free:['gratis','gratuito','gratuita','gratuit','gratuite','免费','मुफ़्त','বিনামূল্যে','مفت','бесплатно']}
  };
  var HERE = {fr:{internship:['stage','stages']}, ur:{scholarship:['وظائف']}};
  function digits(s){return String(s==null?'':s).replace(/[\u0660-\u0669\u06F0-\u06F9]/g,function(c){return String.fromCharCode(48+(c.charCodeAt(0)&15))})}
  function fold(s){
    return digits(s||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[\u064B-\u065F]/g,'')
      .replace(/[‘’'\u00AD\u2060]/g,'').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
  }
  function stem(w){
    if(w.length>5&&/ings$/.test(w))return w.slice(0,-4);
    if(w.length>4&&/ing$/.test(w))return w.slice(0,-3);
    if(w.length>4&&/ies$/.test(w))return w.slice(0,-3)+'y';
    if(w.length>3&&/s$/.test(w)&&!/ss$/.test(w))return w.slice(0,-1);
    return w;
  }
  function words(s){return fold(s).split(' ').filter(Boolean).map(stem)}
  var HAN = /\p{Script=Han}/u, INSIDE = /[\p{Script=Han}\p{Script=Arabic}]/u;
  function each(groups, use){Object.keys(groups).forEach(function(k){groups[k].forEach(function(p){use(p,k)})})}
  function apart(f, countries){
    if(!HAN.test(f))return f;
    var known=[];
    function keep(p){if(HAN.test(p))known.push(fold(p))}
    [ABROAD.kinds,ABROAD.costs].forEach(function(g){each(g,keep)});
    countries.forEach(function(c){[c.name].concat(c.aliases||[]).forEach(keep)});
    known.sort(function(a,b){return b.length-a.length});
    return f.replace(new RegExp(known.join('|'),'gu'),' $& ').replace(/ +/g,' ').trim();
  }
  var SMALL = ['in','for','the','a','an','of','to','i','want','me','my','and','find','near','with','some','any','looking','am'];
  var ARABIC = /[\u0600-\u06FF]/, AL = '\u0627\u0644', LL = '\u0644\u0644', BL = '\u0628\u0644', WA = '\u0648', APART = /['\u2018\u2019\u02BC]/g;
  function arabic(w){return w.replace(/\u0640/g,'').replace(/\u0629/g,'\u0647').replace(/\u0649/g,'\u064A')}
  function core(w){return w.length>4&&w.slice(0,2)===AL?{w:w.slice(2),the:true}:{w:w,the:false}}
  function forms(w){
    var heads=w.length>3&&w[0]===WA?[w,w.slice(1)]:[w], all=[];
    heads.forEach(function(h){
      all.push(core(h));
      if(h.length>4&&h.slice(0,2)===LL)all.push({w:h.slice(2),the:true});
      if(h.length>3&&BL.indexOf(h[0])>-1)all.push(core(h.slice(1)));
    });
    return all;
  }
  function phrase(text, lang){return fold(lang==='ar'?arabic(text):text.replace(APART,' ')).split(' ').map(core)}
  function reader(q, list, lang){
    if(lang==='ar')return list.map(function(w,i){return {i:i,is:forms(arabic(w))}});
    var cut={}, out=[];
    String(q).replace(/(^|[^\p{L}\p{N}])((?:[ldjsnmtc]|qu)['\u2018\u2019\u02BC])(?=[\p{L}\p{N}])([\p{L}\p{N}'\u2018\u2019\u02BC]+)/giu,function(all,before,head,tail){cut[fold(head+tail)]=[fold(head),fold(tail)]});
    list.forEach(function(w,i){(cut[w]||[w]).forEach(function(x){out.push({i:i,is:[{w:x,the:false}]})})});
    return out;
  }
  function spots(read, words, exact){
    var out=[];
    for(var p=0;p+words.length<=read.length;p++){
      if(words.every(function(t,k){return read[p+k].is.some(function(f){return f.w===t.w&&!(exact&&f.the&&!t.the)})}))out.push([p,p+words.length]);
    }
    return out;
  }
  function inside(a, b){return a[0]>=b[0]&&a[1]<=b[1]&&a[1]-a[0]<b[1]-b[0]}
  var known=null;
  function other(){
    if(known)return known;
    var given=window.AltioraWords||{languages:{},countries:{}}, english={};
    [KINDS,COSTS].forEach(function(g){each(g,function(p){english[fold(p)]=1})});
    known=Object.keys(given.languages).map(function(lang){
      var L=given.languages[lang], unsure={};
      (L.unsure||[]).forEach(function(p){unsure[fold(p)]=1});
      function group(g){var all=[];Object.keys(g||{}).forEach(function(k){g[k].forEach(function(p){if(lang==='ar'||!english[fold(p)])all.push({is:k,words:phrase(p,lang),sure:!unsure[fold(p)]})})});return all}
      function plain(l){return (l||[]).map(function(p){return phrase(p,lang)})}
      var places={};
      Object.keys(given.countries).forEach(function(code){places[code]=(given.countries[code][lang]||[]).map(function(n){return {words:phrase(n,lang),sure:!unsure[fold(n)]}})});
      function said(g){var all={};each(g||{},function(p){all[lang==='ar'?arabic(fold(p)):fold(p)]=1});return all}
      return {lang:lang,has:{kinds:said(L.kinds),costs:said(L.costs)},kinds:group(L.kinds),costs:group(L.costs),words:group(L.words),notKinds:plain((L.not||{}).kinds),notPlaces:plain((L.not||{}).places),small:plain(L.small_words),places:places};
    });
    return known;
  }
  function listen(q, list, L, countries){
    var read=reader(q,list,L.lang), sure=false, eaten=[], got={kinds:[],costs:[],words:[],places:[],gone:{}};
    function blocked(not){var b=[];not.forEach(function(p){spots(read,p).forEach(function(s){b.push(s)})});return b}
    function free(s, b){return !b.some(function(x){return s[0]<x[1]&&x[0]<s[1]})}
    var noKinds=blocked(L.notKinds), noPlaces=blocked(L.notPlaces);
    ['kinds','costs','words'].forEach(function(g){
      var hits=[];
      L[g].forEach(function(p){spots(read,p.words).forEach(function(s){if(g!=='kinds'||free(s,noKinds))hits.push({s:s,is:p.is,sure:p.sure})})});
      got[g]=hits.filter(function(x){return !hits.some(function(y){return inside(x.s,y.s)})&&!(g==='words'&&!free(x.s,eaten))});
      got[g].forEach(function(x){eaten.push(x.s);sure=sure||x.sure;x.at=[];for(var i=x.s[0];i<x.s[1];i++)x.at.push(read[i].i)});
    });
    countries.forEach(function(c){(L.places[c.code]||[]).forEach(function(n){spots(read,n.words,true).forEach(function(s){
      if(!free(s,noPlaces))return;
      var at=[];for(var i=s[0];i<s[1];i++)at.push(read[i].i);
      got.places.push({c:c,at:at,s:s,sure:n.sure}); sure=sure||n.sure;
    })})});
    L.small.forEach(function(p){spots(read,p).forEach(function(s){if(free(s,eaten))eaten.push(s)})});
    var placed=got.places.map(function(p){return p.s}), whole=true;
    list.forEach(function(w,i){
      var parts=[];read.forEach(function(r,p){if(r.i===i)parts.push(p)});
      function in_(spans){return function(p){return spans.some(function(s){return p>=s[0]&&p<s[1]})}}
      if(parts.every(in_(eaten)))got.gone[i]=true;
      if(!parts.every(in_(eaten.concat(placed))))whole=false;
    });
    return sure||L.lang==='ar'||(whole&&(got.kinds.length||got.costs.length||got.places.length))?got:null;
  }
  /* Read a query: which kinds and cost wishes it names, which place it mentions, and what words are left. */
  function understand(q, countries){
    var out={kinds:[],costs:[],place:null,rest:[],without:'',minus:{},unread:false}, list=apart(fold(q),countries||[]).split(' ').filter(Boolean), used={}, gone={}, more=[], places=[], named={costs:{},kinds:{}};
    function add(to, k){if(to.indexOf(k)<0)to.push(k)}
    var langs=other(), both=langs.some(function(L){return L.lang==='ar'});
    var plain=list.map(function(w,i){return {i:i,is:[{w:w,the:false}]}}), foreign=false;
    var here=typeof document==='undefined'?'':document.documentElement.lang;
    [['costs',COSTS],['kinds',KINDS]].forEach(function(g){
      var hits=[], name=g[0];
      function look(p, k, abroad){
        var said=fold(p).split(' ');
        if(abroad?langs.some(function(L){return L.has[name][L.lang==='ar'?arabic(said.join(' ')):said.join(' ')]}):both&&ARABIC.test(p))return;
        spots(plain,said.map(function(w){return {w:w}})).forEach(function(s){hits.push({is:k,said:said,s:s,abroad:abroad})});
      }
      each(g[1],function(p,k){look(p,k)});
      each(ABROAD[name],function(p,k){look(p,k,true)});
      if(name==='kinds'&&HERE[here])each(HERE[here],function(p,k){look(p,k,true)});
      hits.forEach(function(x){
        if(name==='costs'&&hits.some(function(y){return inside(x.s,y.s)}))return;
        add(out[name],x.is); x.said.forEach(function(w){used[w]=1}); for(var i=x.s[0];i<x.s[1];i++)named[name][i]=1;
        if(x.abroad)foreign=true;
      });
    });
    (countries||[]).forEach(function(c){[c.name].concat(c.aliases||[]).forEach(function(n){
      spots(plain,fold(n).split(' ').map(function(w){return {w:w}})).forEach(function(s){var at=[];for(var i=s[0];i<s[1];i++)at.push(i);places.push({c:c,at:at})});
    })});
    langs.forEach(function(L){
      var got=listen(q,list,L,countries||[]); if(!got)return;
      ['kinds','costs'].forEach(function(g){got[g].forEach(function(x){add(out[g],x.is);x.at.forEach(function(i){named[g][i]=1})})}); got.words.forEach(function(x){add(more,x.is)});
      places=places.concat(got.places); Object.keys(got.gone).forEach(function(i){gone[i]=1});
      if(L.lang!=='ar')foreign=true;
    });
    var typed=(String(q).match(/[\p{L}\p{N}\p{M}'\u2018\u2019\u02BC]+/gu)||[]).filter(fold);
    if(typed.length!==list.length)typed=list;
    ['costs','kinds'].forEach(function(g){out.minus[g]=Object.keys(named[g]).length?typed.filter(function(w,i){return !named[g][i]}).join(' '):q});
    function span(p){return [p.at[0],p.at[p.at.length-1]+1]}
    places=places.filter(function(p){return !places.some(function(x){return inside(span(p),span(x))})});
    (countries||[]).some(function(c){
      var here=places.filter(function(p){return p.c===c}); if(!here.length)return false;
      out.place=c; var words={};
      here[0].at.forEach(function(i){words[list[i]]=1;gone[i]=1});
      list.forEach(function(w,i){if(words[w])used[w]=1});
      var names=[c.name].concat(c.aliases||[]).map(fold).join(' ').split(' ');
      out.without=typed.filter(function(w,i){return !words[list[i]]&&names.indexOf(list[i])<0}).join(' ');
      return true;
    });
    var left=list.filter(function(w,i){return !used[w]&&!gone[i]&&SMALL.indexOf(w)<0});
    out.unread=left.some(function(w){return foreign||ARABIC.test(w)});
    out.rest=left.concat(more).map(stem);
    return out;
  }
  function matches(text, rest){
    if(!rest.length)return true;
    var hay=' '+words(text).join(' ')+' ';
    return rest.every(function(w){return hay.indexOf((INSIDE.test(w)?'':' ')+w)>-1});
  }
  var URGENT = new RegExp(' (?:' + [
    '(?:suicid|sucid|suisid|suicde|suacid|unaliv)\\w*', 'kms', 'kill(?:ing)? my ?self', 'kill me', '(?:end|ending|take|taking) my (?:own )?life', 'end(?:ing)? it all',
    '(?:want|wants|wanna|going|need|ready|wish)(?: to| i)? (?:die|be dead|was dead|were dead|could die)', '(?:dont|do not) (?:want to|wanna) (?:live|be alive|be here|exist|wake up)',
    'no reason to live', 'better off dead', 'self ?(?:harm|injur|mutilat)\\w*', '(?:cut|cutting|hurt|hurting|harm|harming|burn|burning) my ?self',
    'depress\\w*', 'depresed', 'depresion', 'abuse[drs]?', 'abusers', 'abusing', 'abusive', 'rape[ds]?', 'raping', 'molest\\w*', 'sexual(?:ly)? (?:assault|harass|violen)\\w*',
    '(?:domestic|family) violence', '(?:being|am|im|get|getting|got|was) (?:bullied|beaten|abused|assaulted|blackmailed|threatened|groomed|harassed)', 'sextort\\w*', 'overdos\\w*',
    'emergenc(?:y|ies)', 'emergancy', 'ambulance', 'hot ?lines?', 'help ?lines?', 'crisis (?:line|lines|text|support|centre|center)', 'in crisis', 'help now', 'panic attacks?', '[ie]nti(?:h|7)ar',
    '\\S*انتحار\\S*', '\\S*نتحر\\S*', '\\S*(?:قتل|موت|انهي|اذي|اوذي|وذي|جرح|اضر|انهاء|اعور) (?:نفسي|حالي|روحي|حياتي)', '(?:اريد|اود|عايز|عايزه|عاوز|عاوزه|بدي|ابي|ابغي|ابغا|ودي|نفسي|اتمني) (?:ان )?(?:اموت|الموت|موت)',
    '(?:لا|ما|مش|مو) (?:اريد|عايز|عايزه|عاوز|عاوزه|بدي|ابي|ابغي|ودي) (?:ان )?(?:اعيش|الحياه|العيش)', '\\S*(?:ايذاء|اذيه|اذي) (?:ال)?(?:نفس|ذات)\\S*', '\\S*(?:اكتياب|مكتيب)\\S*',
    '\\S*(?:اساءه|اعتداء|تحرش|اغتصاب|اغتصب|ابتزاز|يبتز|طواري)\\S*', '(?:ال)?عنف (?:ال)?(?:اسري|منزلي|جنسي)', '\\S*(?:يضربني|تضربني|يضربوني|يعنفني)', '(?:ال|لل)?خط(?:وط)? (?:ال)?(?:ساخن|ساخنه|نجده|مساعده)', '(?:ال)?(?:اسعاف|نجده)'
  ].join('|') + ') ');
  function urgent(q){
    return URGENT.test(' ' + fold(q).replace(/\u0640/g,'').replace(/\u0629/g,'\u0647').replace(/\u0649/g,'\u064A') + ' ');
  }
  function needNow(box, show, place){
    var t=document.getElementById('need-now'), key=show ? 'now-'+(place ? place.code : '') : '';
    if(!box||!t||box.getAttribute('data-shown')===key)return;
    box.setAttribute('data-shown',key); box.innerHTML='';
    if(!show)return;
    var copy=t.content.cloneNode(true), list=copy.querySelector('[data-now]');
    if(list){
      [].forEach.call(list.children,function(li){if(!place||li.getAttribute('data-country')!==place.code)li.hidden=true});
      if(!list.querySelector(':scope > :not([hidden])'))list.remove();
    }
    box.appendChild(copy);
  }
  window.AltioraSearch={digits:digits,urgent:urgent,needNow:needNow,fold:fold,stem:stem,words:words,understand:understand,matches:matches,KINDS:KINDS};
})();
