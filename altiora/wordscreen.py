import re
import unicodedata

HANDLE = 'a social media name or an invitation to one'
EMAIL = 'an email address written out in words'
AGE = 'an age next to a school'
WORD = 'a word an editor looks at first'

STRONG = set('''fuck fucks fucked fucker fuckers fucking fuckin motherfucker motherfuckers motherfucking shit shits shitty bullshit bitch
bitches bastard bastards asshole assholes arsehole arseholes dick dicks dickhead dickheads pussy cunt cunts slut sluts whore whores wanker
wankers twat porn porno nude nudes blowjob dildo boobs tits milf nigger niggers nigga niggas faggot faggots retard retards retarded
onlyfans fck fcked fcking fuk fuking phuck fuq'''.split())
PLAIN = set('''ass wtf omfg lmfao stfu gtfo kys fag fags sex sexy nazi nazis kill suicide drugs cocaine weed casino betting crypto forex giveaway cashapp
a7a khawal 5awal 3ars metnak metnaka manyak manyook sharmouta sharmota sharmoota sharmuta'''.split())
ARABIC_ALONE = set('كس زب نيك'.split())
ARABIC = set('''كسم كسمك كسمكم كسختك طيز طيزك طيزي زبي زبك انيك ينيك نيكني منيوك منيك متناك متناكه متناكين شرموط شرموطه شراميط عرص معرص
عرصات قحبه قحاب خول خولات لبوه عاهره عاهرات خرا احا ديوث سكس بورنو'''.split())
ARABIC_PREFIX = re.compile('^[وف]?(?:يا|[بلك])?(?:ال)?')
SPACED = [re.compile(r'(?<!\w)%s(?!\w)' % r'[\s._\-]+'.join(w)) for w in ('fuck', 'shit', 'bitch', 'cunt', 'pussy', 'nude')]
PHRASES = [re.compile(r'\bk[ou]s+ ?[ou]m+[aeiy]?k\b'), re.compile(r'(?<!\w)(?:ابن|بنت|ولد|اولاد|ولاد) (?:ال)?(?:كلب|كلاب|حرام)(?!\w)'),
           re.compile(r'(?<!\w)(?:يلعن|ينعل) (?:ابو|ابوك|دين|دينك|امك|ام|شكلك|ربك)(?!\w)'),
           re.compile(r'\b(?:sell|sells|selling|sold|buy|buys|buying) [^.!?\n]{0,40}\bdrugs\b')]
TOPIC = '(?:race|gender|age|religion|colou?r|disability|ethnicity|nationality|origin|belief)'
ORDINARY = [re.compile(p) for p in (
    r'\bsuicide (?:prevention|awareness|rates?|research|helplines?|hotlines?)\b', r'\b(?:prevent|preventing|against) suicide\b',
    r'\b(?:to|from|by|against|without|prevent(?:ing)?|(?:ab|mis)?use of|effects of|dangers of|risks of) '
    r'(?:(?:alcohol|tobacco|smoking) (?:and|or) )?(?:illegal |illicit |hard )?drugs\b',
    r'\b(?:new|affordable|essential|generic|prescription|medical|psychiatric|cancer|life[ -]saving|anti-?[a-z]{3,}) drugs\b',
    r'\bdrugs (?:(?:and|or) (?:alcohol|tobacco) )?(?:awareness|prevention|education|abuse|misuse|addiction|policy|research|trials?|testing|discovery|development|safety'
    r'|work|act|affect|(?:are|were|get) (?:discovered|developed|designed|tested|approved|made|studied))\b',
    r'\bkill (?:(?:the|all|most|harmful|infected|cancer|tumou?r|more|than|over|about|up|to|\d[\d.,]*|million|billion) ){0,4}'
    r'(?:bacteria|germs|virus(?:es)?|microbes|pathogens|cells|fungi|parasites|pests|mosquitoe?s|millions|thousands|time|people (?:every|each|a|per) year)\b',
    r'\bnazi (?:germany|regime|era|rule|occupation|persecution|party|ideology|propaganda|camps?)\b',
    r'\bsex (?:education|equality|discrimination|differences|ratios?|chromosomes?|determination|hormones?)\b', r'\ben retard\b', r'\bmoby[ -]dick\b',
    TOPIC + r',? (?:and |or )?sex\b', r'\bsex,? (?:and |or )?' + TOPIC)]
LOOKALIKE = str.maketrans({'1': 'i', '!': 'i', '0': 'o', '3': 'e', '4': 'a', '@': 'a', '5': 's', '$': 's', '7': 't'})

CHAT = r'(?:whats ?app|telegram|snap ?chat|viber|wechat|botim)'
NAMED = r'(?:instagram|insta|ig|tik ?tok|discord|messenger|facebook|fb|kik|twitch|skype|bereal|snap|%s)' % CHAT
ANY_APP = r'(?:signal|threads|twitter|%s)' % NAMED
SHORT = r'(?:ig|sc|dc|tg|tt|wa|fb)'
NAME_AFTER = r'\s*[:=]\s*@?\w[\w.]{1,30}(?=\s*(?:$|[,;|/()!?\n]|\.(?:\s|$)|and\b))'
NOT_A_NAME = r'(?!\s+(?:decisions?|judge?ments?|photos?|bots?|apps?|clone|stud(?:y|ies)|research|project|addiction|use|ads?)\b)'
ASK = r'(?:add|dm|pm|message|msg|text|follow|find|reach|contact|hit|call|write|ping|catch|connect|chat|talk|join)'
APP_AR = ('(?:ال)?(?:انستا(?:[غجقك]رام)?|انست[غجقك]رام|سناب(?: ?شات)?|ديسكورد|واتس(?: ?اب)?|واتساب|ت[يل]+[غجق]رام|تيك ?توك|فيس ?بوك|ماسنجر|فايبر)')
ASK_AR = ('(?:حسابي|حسابنا|تابعو?ني|تابعونا|ضيفو?ني|اضفني|اضيفوني|كلمو?ني|راسلو?ني|راسلونا|تواصل(?:وا)? مع(?:ي|نا)|انضم(?:وا)?|رقمي|يوزري|اضافتي)')
GROUP_AR = '(?:جروب|قروب|سيرفر|مجموعه|مجموعتنا|قناه|قناتنا|قناتي)'
MINE_AR = '(?:سنابي|انستا?[غجقك]رامي|انستتي|انستاتي|واتسابي|ديسكوردي|ت[يل]+[غجق]رامي)'
HANDLES = [re.compile(p) for p in (
    r'(?<![\w@./])@[^\W\d][\w.]{1,40}', r'@\s+[^\W\d]\w*[_\d]\w*', r'\b\w{2,32}#\d{4}\b',
    r'\b(?:discord\.gg|t\.me|wa\.me|chat\.whatsapp|linktr\.ee)\b', r'\b(?:tiktok|instagram|snapchat|facebook|twitter)\.com/',
    r'(?<![\w/.])(?:%s|%s)%s' % (NAMED, SHORT, NAME_AFTER), r'(?<![\w/.])(?:ig|insta|instagram|snap|snapchat|discord|telegram|kik|sc|tg)(?:\s*[-–—]\s*|\s+)@?[^\W\d]\w*[\d_.]\w+',
    r'(?<![\w/.])(?:ig|insta|instagram|snapchat|discord|telegram)\s*[-–—]\s*@?\w[\w.]{1,30}(?=\s*(?:$|[,;|/()!?\n]))',
    r'\b(?:ig|insta)\s*-\s*@', r'\bmy\s+(?:\w+\s+)?%s\b%s' % (NAMED, NOT_A_NAME), r'\bmy\s+(?:sc|tg|ig)\b',
    r'\bour\s+(?:\w+\s+)?%s\s+(?:is|at|page|server|group|channel|handle|username)\b' % NAMED,
    r'\b%s\s+(?:\w+\s+){0,2}?(?:me|us|my|our)\b[^.!?\n]{0,30}\b%s\b' % (ASK, ANY_APP), r'\bjoin\b[^.!?\n]{0,30}\b%s\b' % NAMED,
    r'\b%s\s+(?:me|us)\b' % NAMED, r'\bon\s+%s\s+(?:at|as|under)\b' % NAMED, r'\b(?:on|via|through|over)\s+%s\b' % CHAT,
    r"\b(?:i'?m|i am|we'?re|we are)\s+(?:also\s+)?on\s+%s\b" % NAMED,
    r'\b(?:dm|pm|text|add) me\b', r'\bmy dms?\b', r'\bdms? (?:are )?open\b', r'\bhmu\b', r'\bhit me up\b', r'\blink in (?:my )?bio\b',
    '%s[^.!?\n]{0,30}?(?<!\\w)[بعل]?%s' % (ASK_AR, APP_AR), r'(?<!\w)%s\s*[:=@\-]\s*\S+' % APP_AR,
    r'(?<!\w)%s(?!\w)' % MINE_AR, r'(?<!\w)%s\s+(?:(?:علي|في)\s+)?%s' % (GROUP_AR, APP_AR), r'(?<!\w)%s\s+@?(?!%s\b)[a-z][\w.]{2,}' % (APP_AR, ANY_APP))]

TLD = '(?:com|org|net|edu|gov|info|me|io|co|uk|qa|eg|ae|sa|fr)'
EMAILS = [re.compile(p) for p in (
    r'\w\s*[\[({<]\s*(?:at|@)\s*[\])}>]\s*\w', r'(?<![\w.])[\w.]{1,64}\s+at\s+[\w-]+(?:\s+dot\s+[\w-]+)*\s+dot\s+%s\b' % TLD,
    r'(?<![\w.])[\w.]{1,64}\s*(?:\bat\b|@)\s*(?:gmail|googlemail|hotmail|protonmail)(?=\s*(?:$|[.,;!)/\n]|dot\b|com\b|and\b))', r'\w_at_\w', r'\w+[._\d]\w*\s+at\s+(?:outlook|yahoo|icloud|proton|live)\b',
    r'(?<![\w.])[\w.]{1,64}\s*@\s*[\w-]+\s*(?:\.|\bdot\b)\s*%s\b' % TLD, 
    r'\bmy (?:gmail|hotmail|e-?mail)\s*(?:is\b|:|=)\s*(?!(?:on|in|at|below|above|shown|public|private|hidden|not|always|the|here|there)\b)\w',
    r'(?<!\w)ات\s+\S+\s+(?:دوت|نقطه)', r'(?:جيميل|هوتميل)\s+(?:دوت|نقطه)')]

YEARS = r'(?:1\d|[6-9]|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)'
RANGE = r'(?!\s*(?:-|–|—|\+|to\b|and (?:over|above|older|up)|or (?:over|above|older|under|younger)))'
MINE = [re.compile(p) for p in (
    r"(?:\bi'?m|\bi am|\bmy age is)\s+(?:a\s+)?%s(?=\s*(?:$|[,.;!)&]|and\b|at\b|in\b|now\b|years?\b|yrs?\b|yo\b|y/o\b|-))" % YEARS, 'عمري\\s+%s' % YEARS)]
AGES = MINE + [re.compile(p) for p in (
    r'(?<!was )(?<!was only )(?<!school is )(?<!college is )(?<!academy is )(?<!club is )(?<![\d–-])\b%s[\s-]*(?:years?|yrs?)[\s-]*old\b%s' % (YEARS, RANGE), r'\b%s\s*(?:yo|y/o)\b' % YEARS,
    r'(?<!since )(?<!from )(?<!at )(?<!by )(?<!the )\baged?\s*:?\s*%s\b%s' % (YEARS, RANGE), r'\b(?:just )?turn(?:ed|ing) %s\b' % YEARS,
    '(?<!منذ )(?<!خلال )(?<!لمده )(?<!\\d)%s\\s*(?:سنه|سنوات|عاما?|سنين)(?!\\w)' % YEARS)]
SCHOOLS = re.compile(r'\b(?:school|college|academy|lycee|sixth form)\b|مدرسه|مدرستي|كليه|اكاديميه|ثانويه')
NEAR = 90
LONGEST = 60


def normal(text):
    t = unicodedata.normalize('NFKD', unicodedata.normalize('NFKC', str(text or ''))).replace('ـ', '')
    t = ''.join(':' if unicodedata.category(c) == 'So' and c not in '©®' else c
                for c in t if unicodedata.category(c) not in ('Cf', 'Mn', 'Sk'))
    t = ''.join(str(unicodedata.digit(c)) if c.isdigit() and unicodedata.digit(c, None) is not None else c for c in t).casefold()
    t = t.replace('’', "'").replace('ß', 'ss')
    t = re.sub('[أإآٱ]', 'ا', t).replace('ى', 'ي').replace('ة', 'ه')
    return re.sub(r'\S{%d}(?=\S)' % LONGEST, r'\g<0> ', t)


def shorten(word):
    return {re.sub(r'(.)\1{2,}', r'\1', word), re.sub(r'(.)\1{2,}', r'\1\1', word)}


def masked(token):
    if '*' not in token or re.match(r'^[a-e*+]+$', token) or not re.match(r'^\w', token):
        return False
    exact = re.compile('^%s$' % ''.join('.' if c == '*' else re.escape(c) for c in token))
    loose = re.compile('^%s$' % re.sub(r'\*+', r'\\w{1,4}', token)) if len(re.findall(r'\w', token)) > 1 and re.match(r'^[\w*]+$', token) else exact
    return any(exact.match(w) or loose.match(w) for w in STRONG | {w for w in ARABIC if len(w) > 2})


def bad(token):
    core = token.strip('.,;:?"\'()[]{}«»،؛؟…')
    plain = re.sub(r'[^\w]', '', core)
    looks = re.sub(r'[^\w]', '', core.translate(LOOKALIKE)) if re.search(r'[a-z]', core) else plain
    forms = shorten(plain)
    if forms & (STRONG | PLAIN | ARABIC | ARABIC_ALONE) or shorten(looks) & STRONG:
        return True
    return ARABIC_PREFIX.sub('', plain) in ARABIC or masked(core)


def flag_words(text):
    whole = t = normal(text)
    for p in ORDINARY:
        t = p.sub(' ', t)
    found = {x.strip('.,;:?"\'()[]{}«»،؛؟…') for x in t.split() if bad(x)}
    found |= {m.group() for p in SPACED + PHRASES for m in p.finditer(whole)}
    return sorted(found)


def age_near_school(t, listing):
    schools = [m.span() for m in SCHOOLS.finditer(t)]
    return any(s[0] - m.end() <= NEAR and m.start() - s[1] <= NEAR
               for p in (MINE if listing else AGES) for m in p.finditer(t) for s in schools)


def reasons(text, listing=False):
    t = normal(text)
    out = [HANDLE] if any(p.search(t) for p in HANDLES) else []
    if any(p.search(t) for p in EMAILS):
        out.append(EMAIL)
    if age_near_school(t, listing):
        out.append(AGE)
    if flag_words(text):
        out.append(WORD)
    return out
