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
    funded:['fully funded','full funding','full scholarship','all expenses paid']
  };
  function digits(s){return String(s==null?'':s).replace(/[\u0660-\u0669\u06F0-\u06F9]/g,function(c){return String.fromCharCode(48+(c.charCodeAt(0)&15))})}
  function fold(s){
    return digits(s||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[\u064B-\u065F]/g,'')
      .replace(/[‘’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  }
  function stem(w){
    if(w.length>5&&/ings$/.test(w))return w.slice(0,-4);
    if(w.length>4&&/ing$/.test(w))return w.slice(0,-3);
    if(w.length>4&&/ies$/.test(w))return w.slice(0,-3)+'y';
    if(w.length>3&&/s$/.test(w)&&!/ss$/.test(w))return w.slice(0,-1);
    return w;
  }
  function words(s){return fold(s).split(' ').filter(Boolean).map(stem)}
  function hasPhrase(text, phrase){return (' '+fold(text)+' ').indexOf(' '+fold(phrase)+' ')>-1}
  /* Read a query: which kinds and cost wishes it names, which place it mentions, and what words are left. */
  function understand(q, countries){
    var out={kinds:[],costs:[],place:null,rest:[]}, f=fold(q), used={};
    Object.keys(COSTS).forEach(function(k){COSTS[k].forEach(function(p){if(hasPhrase(f,p)){if(out.costs.indexOf(k)<0)out.costs.push(k);fold(p).split(' ').forEach(function(w){used[w]=1})}})});
    Object.keys(KINDS).forEach(function(k){KINDS[k].forEach(function(p){if(hasPhrase(f,p)){if(out.kinds.indexOf(k)<0)out.kinds.push(k);fold(p).split(' ').forEach(function(w){used[w]=1})}})});
    (countries||[]).some(function(c){
      var names=[c.name].concat(c.aliases||[]);
      for(var i=0;i<names.length;i++){if(hasPhrase(f,names[i])){out.place=c;fold(names[i]).split(' ').forEach(function(w){used[w]=1});return true}}
    });
    out.rest=f.split(' ').filter(function(w){return w&&!used[w]&&['in','for','the','a','an','of','to','i','want','me','my','and','find','near','with','some','any','looking','am'].indexOf(w)<0}).map(stem);
    return out;
  }
  function matches(text, rest){
    if(!rest.length)return true;
    var hay=' '+words(text).join(' ')+' ';
    return rest.every(function(w){return hay.indexOf(' '+w)>-1});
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
