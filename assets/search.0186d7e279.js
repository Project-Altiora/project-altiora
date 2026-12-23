/* Shared by Start here and Find opportunities: understands what a visitor types.
   - plural and -ing forms reach the same word (volunteer, volunteers, volunteering)
   - common synonyms map to the listing kinds and cost filters
   - a place name is recognised so the visitor can confirm it as where they live (never as citizenship) */
(function(){
  var KINDS = {
    volunteering:['volunteer','volunteers','volunteering','voluntary','tatawwu','تطوع','voluntariado','voluntario','voluntária','bénévolat','bénévole','relawan','志愿者','志愿','स्वयंसेवा','स्वयंसेवक','স্বেচ্ছাসেবা','স্বেচ্ছাসেবক','رضاکار','رضاکارانہ','волонтёр','волонтёрство'],
    scholarship:['scholarship','scholarships','bursary','bursaries','grant','grants','burs','منحة','منح','beca','becas','bolsa','bolsas','bourse','bourses','beasiswa','奖学金','छात्रवृत्ति','বৃত্তি','وظیفہ','وظائف','اسکالرشپ','стипендия','стипендии'],
    competition:['competition','competitions','contest','contests','olympiad','prize','prizes','challenge','essay','concurso','concursos','concours','lomba','kompetisi','竞赛','比赛','प्रतियोगिता','প্রতিযোগিতা','مسابقة','مقابلہ','конкурс','олимпиада'],
    internship:['internship','internships','intern','interns','placement','work experience','prácticas','pasantía','estágio','estágios','stage','stages','magang','实习','इंटर्नशिप','ইন্টার্নশিপ','تدريب','انٹرنشپ','стажировка'],
    fellowship:['fellowship','fellowships','fellow'],
    course:['course','courses','class','classes','mooc','learn online','study online','curso','cursos','cours','kursus','课程','कोर्स','কোর্স','دورة','دورات','کورس','курс','курсы'],
    programme:['programme','programmes','program','programs','summer school','camp','exchange','programa','programas','项目','कार्यक्रम','কর্মসূচি','برنامج','پروگرام','программа','программы']
  };
  var COSTS = {
    waiver:['fee waiver','fee waivers','waiver','waive','waived','cant afford fee','no money for fee'],
    free:['free','no cost','zero cost','costs nothing','without paying','no money','مجاني','مجانا','gratis','gratuito','gratuita','gratuit','gratuite','免费','मुफ़्त','বিনামূল্যে','مفت','бесплатно'],
    funded:['fully funded','full funding','full scholarship','all expenses paid']
  };
  function fold(s){
    return String(s||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[\u064B-\u065F]/g,'')
      .replace(/[‘’'\u00AD\u2060]/g,'').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
  }
  function stem(w){
    if(w.length>5&&/ings$/.test(w))return w.slice(0,-4);
    if(w.length>4&&/ing$/.test(w))return w.slice(0,-3);
    if(w.length>4&&/ies$/.test(w))return w.slice(0,-3)+'y';
    if(w.length>3&&/s$/.test(w)&&!/ss$/.test(w))return w.slice(0,-1);
    return w;
  }
  // Chinese has no spaces between words, and Arabic joins "the" to the word, so both are looked for inside words
  var HAN=/\p{Script=Han}/u, INSIDE=/[\p{Script=Han}\p{Script=Arabic}]/u;
  function words(s){return fold(s).split(' ').filter(Boolean).map(stem)}
  function hasPhrase(text, phrase){var p=fold(phrase);return HAN.test(p)?fold(text).indexOf(p)>-1:(' '+fold(text)+' ').indexOf(' '+fold(phrase)+' ')>-1}
  /* Read a query: which kinds and cost wishes it names, which place it mentions, and what words are left. */
  function understand(q, countries){
    var out={kinds:[],costs:[],place:null,rest:[]}, f=fold(q), used={};
    Object.keys(COSTS).forEach(function(k){COSTS[k].forEach(function(p){if(hasPhrase(f,p)){if(out.costs.indexOf(k)<0)out.costs.push(k);fold(p).split(' ').forEach(function(w){used[w]=1})}})});
    Object.keys(KINDS).forEach(function(k){KINDS[k].forEach(function(p){if(hasPhrase(f,p)){if(out.kinds.indexOf(k)<0)out.kinds.push(k);fold(p).split(' ').forEach(function(w){used[w]=1})}})});
    (countries||[]).some(function(c){
      var names=[c.name].concat(c.aliases||[]);
      for(var i=0;i<names.length;i++){if(hasPhrase(f,names[i])){out.place=c;fold(names[i]).split(' ').forEach(function(w){used[w]=1});return true}}
    });
    Object.keys(used).forEach(function(u){if(HAN.test(u))f=f.split(u).join(' ')});
    out.rest=f.split(' ').filter(function(w){return w&&!used[w]&&['in','for','the','a','an','of','to','i','want','me','my','and','find','near','with','some','any','looking','am'].indexOf(w)<0}).map(stem);
    return out;
  }
  function matches(text, rest){
    if(!rest.length)return true;
    var hay=' '+words(text).join(' ')+' ';
    return rest.every(function(w){return hay.indexOf((INSIDE.test(w)?'':' ')+w)>-1});
  }
  window.AltioraSearch={fold:fold,stem:stem,words:words,understand:understand,matches:matches,KINDS:KINDS};
})();
