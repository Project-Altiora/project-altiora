"""The pages themselves. Each function returns (path, html) pairs; site.build_pages writes them."""
import datetime, json, os, re, struct

from . import arabic, home, orbit, records as R, sky
from . import team
from .safety import link_kind
from .site import ARROW_SVG, ICON, LOGO, NE_SVG, SECTOR_LABEL, contact_requests_on, crumbs_html, head, layout, on, public_forms
from .util import h, human_date, js_json, parse_date, western

ARROW = ('<svg aria-hidden="true" width="18" height="11" viewBox="0 0 34 20" fill="none" stroke="currentColor" stroke-width="3" '
         'stroke-linecap="round" stroke-linejoin="round"><path d="M2 10h29M23 2l8 8-8 8"/></svg>')
INTERESTS = ['science', 'health', 'technology', 'writing', 'leadership', 'community', 'environment', 'business', 'arts',
             'languages', 'maths', 'law', 'policy']


def ext(url, text, cls='', about='', names=''):
    """A link that leaves the site. Opens in the same tab: visitors keep their back button."""
    if not R.is_url(url):
        return text
    return '<a%s href="%s" rel="noopener noreferrer external"%s>%s<span class="sr-only">%s (official site)</span></a>' % (
        ' class="%s"' % cls if cls else '', h(url), names, text, h(about))


def named(own, name):
    return ' id="%s" aria-labelledby="%s %s"' % (h(own), h(own), h(name))


def can_tell(ctx, text, page='corrections'):
    return text if on(ctx, page) else ''


def country_name(ctx, code):
    c = ctx['cmap'].get(code)
    return c['name'] if c else code


def names(ctx, codes):
    return ', '.join(country_name(ctx, c) for c in codes)


def where_line(ctx, r):
    fmt = r.get('format')
    loc = r.get('location') or {}
    if fmt == 'online':
        return 'Online'
    place = names(ctx, loc.get('countries') or []) or 'Place not stated'
    if loc.get('city'):
        place = loc['city'] + ', ' + place
    return ('In person and online: ' if fmt == 'hybrid' else 'In person: ') + place


def who_line(ctx, r):
    res = r.get('residence') or {}
    if res.get('mode') == 'any':
        s = 'Open to applicants living anywhere'
    elif res.get('mode') == 'list':
        s = 'For people living in ' + names(ctx, res.get('countries') or [])
    else:
        s = 'Where applicants must live is not stated'
    nat = r.get('nationality') or {}
    if nat.get('mode') == 'list':
        s += '; citizenship: ' + names(ctx, nat.get('countries') or [])
    return s


def age_line(r):
    a = r.get('audience') or {}
    lo, hi = a.get('age_min'), a.get('age_max')
    if lo and hi:
        return 'Ages %d to %d' % (lo, hi)
    if lo:
        return 'Age %d and over' % lo
    if hi:
        return 'Up to age %d' % hi
    return 'Age limits not stated'


def money(c):
    if c.get('amount') is not None:
        amt = '{:,}'.format(c['amount']) if isinstance(c['amount'], int) else str(c['amount'])
        return ('%s %s' % (c.get('currency') or '', amt)).strip()
    return ''


COST_SHORT = {'participation': 'tuition or fees', 'travel': 'travel', 'lodging': 'housing', 'materials': 'equipment or materials', 'other': 'some extra costs',
              'visa': 'visa or passport costs', 'tests': 'required tests', 'documents': 'documents', 'device': 'a device or data'}


def cost_line(r):
    d, costs = r['derived'], r.get('costs') or {}
    if d['no_required_spending']:
        return 'Free: no costs to apply or take part'
    pay = [k for k in R.COST_KEYS + R.MORE_COSTS if R.COST_LABEL[k] in d['required_costs']]
    said = ['Free to apply'] if d['no_application_fee'] else []
    if 'application' in pay:
        pay.remove('application')
        fee = money(costs['application'])
        said.append('Application fee' + (': ' + fee if fee else '') + {
            'yes': ' (waiver available)', 'conditional': ' (waiver if you qualify)'}.get(d['fee_waiver'], ''))
    said += ['%s: %s' % (COST_SHORT[k], money(costs[k])) for k in pay if money(costs[k])]
    more = [COST_SHORT[k] for k in pay if not money(costs[k])]
    if more:
        said.append('you pay for ' + ' and '.join([x for x in [', '.join(more[:-1]), more[-1]] if x]))
    if not said:
        return 'Costs not fully stated' if d['unknown_costs'] else 'Covered by the programme'
    line = '; '.join(said + (['other costs not stated'] if d['unknown_costs'] else []))
    return line[:1].upper() + line[1:]


def deadline_text(r):
    return R.deadline_words(r)


def checked_line(r):
    checks = r.get('checks') or {}
    if checks.get('human_checked_on'):
        return 'Last checked %s by a team member.' % human_date(checks['human_checked_on'])
    return 'Last checked %s by the research check against the official website. Not yet checked by a team member.' % (
        human_date(checks.get('research_checked_on')))


def languages(ctx, r):
    out = {}
    for x in r.get('languages') or []:
        text = ' '.join(x.split())
        key = text.casefold()
        code, name = ctx['language_names'].get(key) or ctx['language_names'].get(re.sub(r'^([a-z]{2})[-_]\w+$', r'\1', key)) or (key, text)
        if key:
            out.setdefault(code, name)
    return out


def language_choice(ctx, opps):
    names = {code: name[:1].upper() + name[1:] for r in opps for code, name in languages(ctx, r).items()}
    return dict(sorted(names.items(), key=lambda x: x[1].casefold())) if on(ctx, 'language-filter') else {}


def badges(r, ctx=None):
    d = r['derived']
    label = R.STATUS_LABEL[d['status']]
    countdown = ''
    if ctx and on(ctx, 'deadlines'):
        if d['status'] == 'upcoming' and (r.get('dates') or {}).get('opens'):
            label = 'Opens ' + human_date(r['dates']['opens'])
        if d['deadline_utc']:
            countdown = '<span class="badge" data-countdown hidden></span>'
    out = ['<span class="badge %s" data-status-badge>%s</span>' % (R.STATUS_TONE[d['status']], h(label)), countdown,
           '<span class="badge">%s</span>' % h(R.TYPE_LABEL[r['type']])]
    if d['fully_funded']:
        out.append('<span class="badge ok">Fully funded</span>')
    if d['no_required_spending']:
        out.append('<span class="badge ok">No costs</span>')
    elif d['no_application_fee']:
        out.append('<span class="badge ok">Free to apply</span>')
    if r.get('in_review'):
        out.append('<span class="badge review">Waiting for review</span>')
    return ''.join(out)


def opp_card(ctx, r, prefix):
    url = '%sopportunities/%s/' % (prefix, r['id'])
    return '''<article class="opp" id="o-%(id)s" data-id="%(id)s" data-door="">
<div class="opp-top">%(badges)s</div>
<h3><a href="%(url)s" id="t-%(id)s">%(title)s</a></h3>
<p class="by">%(prov)s</p>
<p class="sum">%(sum)s</p>
<div class="facts-row"><span><b>Who:</b> %(who)s</span><span><b>Age:</b> %(age)s</span><span><b>Where:</b> %(where)s</span><span><b>Cost:</b> %(cost)s</span><span><b>Deadline:</b> <span data-deadline>%(dl)s</span></span></div>
<p class="why" data-why></p>%(checked)s
<div class="opp-actions"><a class="btn small dark" href="%(url)s" id="d-%(id)s" aria-labelledby="d-%(id)s t-%(id)s">Details and how to apply</a><button type="button" class="btn small no-js-hide" data-save aria-pressed="false">Save</button><button type="button" class="btn small no-js-hide" data-compare aria-pressed="false">Compare</button></div>
</article>''' % {'id': h(r['id']), 'badges': badges(r, ctx), 'url': h(url), 'title': h(r['title']), 'prov': h(r['provider']['name']),
                  'sum': h(r['summary']), 'who': h(who_line(ctx, r)), 'age': h(age_line(r)), 'where': h(where_line(ctx, r)),
                  'cost': h(cost_line(r)), 'dl': h(deadline_text(r)),
                  'checked': '\n<p class="checked small">%s</p>' % h(checked_line(r)) if on(ctx, 'deadlines') else ''}


def finder_data(ctx, opps, listed=()):
    """What the finder script needs, and nothing more."""
    rows, here = [], {r['id'] for r in listed}
    for r in opps:
        d, who, when, home = r['derived'], r.get('audience') or {}, r.get('dates') or {}, r.get('residence') or {}
        row = {
            'id': r['id'], 'title': '' if r['id'] in here else r['title'], 'type': r['type'], 'interests': ' '.join(r.get('interests') or []),
            'age_min': who.get('age_min'), 'age_max': who.get('age_max'), 'residence': home.get('mode'), 'countries': home.get('countries') if home.get('mode') == 'list' else None,
            'format': r.get('format'), 'location': (r.get('location') or {}).get('countries'), 'opens': when.get('opens'), 'rolling': bool(when.get('rolling')),
            'search': '%s %s' % (where_line(ctx, r), who_line(ctx, r)), 'funding': (r.get('funding') or {}).get('type'),
            'derived': {k: d[k] for k in ('no_application_fee', 'no_required_spending', 'fee_waiver', 'fully_funded', 'deadline_utc', 'opens_utc', 'status') if d[k]},
        }
        if on(ctx, 'deadlines'):
            row['apply_url'] = r['apply_url']
        if on(ctx, 'language-filter'):
            row['languages'] = list(languages(ctx, r))
        rows.append({k: v for k, v in row.items() if v or k == 'languages'})
    return rows


def countries_data(ctx):
    return [{'code': c['code'], 'name': c['name'], 'aliases': c.get('aliases', [])} for c in ctx['countries']]


def search_scripts(ctx):
    return (['search-words.js'] if on(ctx, 'search-languages') else []) + ['search.js']


def country_options(ctx, selected='', blank='Choose a country'):
    return '<option value="">%s</option>' % h(blank) + ''.join(
        '<option value="%s"%s>%s</option>' % (h(c['code']), ' selected' if c['code'] == selected else '', h(c['name'])) for c in ctx['countries'])


# ---------------------------------------------------------------- opportunities

SEARCH_FIELD = '  <div class="field field-search"><label for="q">Search</label><input type="search" id="q" name="q" dir="auto" placeholder="e.g. science, essay, Egypt" autocomplete="off"></div>\n'


def in_order(ctx):
    if on(ctx, 'deadlines'):
        return sorted(ctx['opps'], key=lambda r: R.urgency(r, ctx['now']))
    return sorted(ctx['opps'], key=lambda r: ({'open': 0, 'rolling': 1, 'upcoming': 2, 'unconfirmed': 3, 'closed': 4}[r['derived']['status']], r['title']))


def finder_page(ctx, assets, mode):
    route = 'volunteer/' if mode == 'volunteer' else 'opportunities/'
    prefix = '../'
    opps = in_order(ctx)
    shown = [r for r in opps if mode != 'volunteer' or r['type'] == 'volunteering']
    spoken = language_choice(ctx, shown)
    types = ''.join('<label class="check"><input type="checkbox" name="type" value="%s"%s> %s</label>' % (
        t, ' checked' if mode == 'volunteer' and t == 'volunteering' else '', R.TYPE_PLURAL[t]) for t in R.OPP_TYPES if mode != 'volunteer' or t == 'volunteering')
    title = 'Volunteer' if mode == 'volunteer' else ctx['mods']['opportunities']['title']
    lede = ('Remote and local roles, with the minimum age and who supervises shown for each. Roles for adults only are marked, never hidden in the small print.'
            if mode == 'volunteer' else
            'Programmes, scholarships, competitions, internships, courses and volunteering. Every cost is spelled out, and every listing links to the official page.')
    high = mode != 'volunteer'
    cards = ''
    if not shown and not high:
        cards = ('<div class="empty"><h3>No listings are published yet.</h3><p>The team checks each listing before it appears here.'
                 '%s</p></div>' % (' You can still use the official directories in <a href="%shelp/#directories">Find local help</a>.' % prefix if directories(ctx) else ''))
    elif shown:
        cards = ''.join(opp_card(ctx, r, prefix) for r in shown)
    vol_paths = ''
    if mode == 'volunteer':
        vol_paths = '''<div class="section"><div class="wrap"><h2 class="h3">Four ways to volunteer</h2><ul class="prose">
<li><b>Join a local organisation.</b> We do not list local roles yet. Use the volunteering directory your city or school publishes, and check the minimum age and who supervises.</li>
<li><b>Volunteer remotely.</b> The listings below are online roles. Most need you to be 18 or over.</li>
<li><b>Help Altiora.</b> Altiora is not taking volunteers right now. Openings appear here only when someone is actually reading applications.</li>
<li><b>Start your own project.</b> %s</li></ul></div></div>''' % (
            'Use <a href="../start-a-project/">Start a local project</a> to plan one on a zero budget.' if on(ctx, 'planner')
            else 'A free planning tool is being checked by the team and will appear here.')
    tell = can_tell(ctx, '  <p class="small" style="margin-top:8px">Know of an opportunity that could benefit our community? We welcome '
                    '<a href="%scorrections/">suggestions and corrections</a>.</p>\n' % prefix)
    kept = ('  <p class="small muted" style="margin-top:24px">Saved listings stay in this browser only, on this device. Nothing is sent to us. '
            '<button type="button" class="link-btn no-js-hide" id="forget">Delete what this site saved</button></p>\n')
    waiting = ('<div class="waiting"><h2>Our team is currently researching and reviewing opportunities for our global database.</h2>'
               '<p>Check back as we continue to expand our directory.</p></div>')
    top = head(title, lede, crumbs=(('Home', '../'), ('Start here', '../start/') if on(ctx, 'start') else ('Home', ''), (title, '')), eyebrow='Opportunity',
               title_html=re.sub(r'(\w+)$', r'<em>\1</em>', h(title)) if high else None, extra=sky.night(shown, prefix, waiting) if high else '', night=high) + vol_paths
    if high and not shown:
        return route + 'index.html', layout(ctx, assets, route, title, top + '\n<div class="wrap">\n%s%s</div>' % (tell, kept), description=lede,
                                             scripts=['finder.js'], sector='opportunity', active='opportunities', over=True, styles=['finder.css', 'sky.css'])
    body = '''
<div class="wrap"><div class="finder">
<div class="side"><form class="filters" id="filters" role="search" aria-label="Filter listings" action="" method="get">
%(search)s  <div class="pair"><div class="field"><label for="live">Where do you live? <small>Optional. Used only to show what you can apply for.</small></label><select id="live" name="live">%(countries)s</select></div>
  <div class="field"><label for="age">Your age <small>Optional</small></label><input type="text" id="age" name="age" maxlength="3" inputmode="numeric"></div></div>
  <div class="field" id="own-link" hidden><button type="button" class="link-btn" id="own-copy">Copy a link with your age and country</button>
    <span class="small" id="own-said" role="status"></span><input type="text" id="own-text" aria-labelledby="own-copy" readonly hidden></div>
  <fieldset class="field"><legend>Where it happens</legend>
    <label class="check"><input type="radio" name="where" value="" checked> Anywhere</label>
    <label class="check"><input type="radio" name="where" value="online"> Online only</label>
    <label class="check"><input type="radio" name="where" value="near"> In the country I live in</label>
  </fieldset>%(language)s
  %(kind_filter)s
  <fieldset class="field"><legend>Cost</legend>
    <label class="check"><input type="checkbox" name="cost" value="free"> No costs at all</label>
    <label class="check"><input type="checkbox" name="cost" value="noappfee"> Free to apply</label>
    <label class="check"><input type="checkbox" name="cost" value="waiver"> Fee waiver offered</label>
    <label class="check"><input type="checkbox" name="cost" value="funded"> Fully funded</label>
  </fieldset>
  <label class="check"><input type="checkbox" name="open" value="1"> Open now or all year</label>
  <div class="ends no-js-hide"><button type="reset" class="link-btn" id="reset">Clear all filters</button>%(again)s</div>
  <p class="small muted js-hide">Filters need JavaScript. Every listing is shown below.</p>
</form>
<a class="btn dark" href="#found" id="tally"></a><a class="btn small" href="#filters" id="up">Filters</a></div>
<div>
  <p class="sr-only" id="said" role="status"></p>
  <div class="found" id="found"><p id="count" tabindex="-1">%(n)d listing%(s)s</p>
  <label class="no-js-hide small"><span class="word" id="sort-word">Sort</span> <select id="sort" name="sort" aria-labelledby="sort-word"><option value="">Open first</option><option value="deadline">Closing soonest</option><option value="az">A to Z</option></select></label>
  <button type="button" class="btn small filters-toggle" aria-controls="filters" aria-expanded="false" id="filters-toggle">Filters</button></div>%(silent)s
  <div id="now" aria-live="polite"></div>
  <div id="suggest" class="suggest" hidden></div>
  <h2 class="sr-only">Listings</h2>
  <div class="cards" id="cards">%(cards)s</div>
  <div id="empty" class="empty" hidden></div>
  <div class="tray" id="tray" hidden><span class="glass" aria-hidden="true"><i></i></span><span id="tray-text"></span><button type="button" class="unfold" id="tray-open" aria-expanded="false" aria-controls="tray-more" aria-labelledby="tray-text"></button><span class="btns" id="tray-more"><button type="button" class="btn small" id="show-saved">Show saved</button>%(saved_ics)s<button type="button" class="btn small" id="show-compare">Compare</button><button type="button" class="btn small" id="clear-saved">Clear saved</button></span></div>
  <dialog id="compare-box" aria-labelledby="compare-h"><div class="compare-top"><h2 class="h3" id="compare-h">Compare</h2><button type="button" class="btn small" id="compare-close">Close</button></div><div class="table-wrap" id="compare-table"></div></dialog>
  <div class="notes">
%(kept)s%(tell)s  </div></div>
</div></div>''' % {'search': '' if high else SEARCH_FIELD, 'countries': country_options(ctx, blank='Prefer not to say'), 'kind_filter': ('<input type="hidden" name="type" value="volunteering">' if mode == 'volunteer'
                               else '<fieldset class="field"><legend>Kind</legend>%s</fieldset>' % types), 'n': len(shown),
                   's': '' if len(shown) == 1 else 's', 'cards': cards, 'pre': prefix, 'tell': tell, 'kept': kept, 'again': '<a class="link-btn" href="#q" id="again">%sSearch</a>' % sky.GLASS if high else '',
                   'saved_ics': '<button type="button" class="btn small" id="saved-ics" hidden>Add saved deadlines to my calendar</button>' if on(ctx, 'deadlines') else '',
                   'language': '\n  <div class="field"><label for="language">Language it runs in</label><select id="language" name="language"><option value="">Any language</option>%s</select></div>' % ''.join(
                       '<option value="%s">%s</option>' % (h(code), h(name)) for code, name in spoken.items()) if spoken else '',
                   'silent': '\n  <p class="small muted" id="language-note" role="status" style="margin-top:12px" hidden></p>' if spoken else ''}
    data = {'mode': mode, 'opps': finder_data(ctx, opps, shown), 'aliases': {c['code']: c['aliases'] for c in ctx['countries'] if c.get('aliases')},
            'learn': on(ctx, 'learn'), 'planner': on(ctx, 'planner'), 'prefix': prefix, 'deadlines': on(ctx, 'deadlines'), 'directories': directories(ctx), 'tide': assets['tide']}
    if spoken:
        data['languages'] = spoken
    return route + 'index.html', layout(ctx, assets, route, title, top + body + need_now(ctx, prefix), description=lede, scripts=search_scripts(ctx) + ['deadlines.js'] + (['sky.js'] if high else []) + ['finder.js'],
                                         data=data, sector='opportunity', active='opportunities' if high else 'volunteer', over=high, styles=['finder.css'] + (['sky.css'] if high else []))


def plain(key, value, missing=False):
    return value


def small(text):
    return '<br><span class="small">%s</span>' % h(text) if text else ''


COST_WORD = {'none': 'None', 'required': 'You pay', 'unknown': 'Not stated by the provider', 'covered': 'Covered by the programme',
             'not-applicable': 'Does not apply'}
COST_TONE = {'none': 'ok', 'covered': 'ok', 'required': 'bad', 'unknown': 'warn', 'not-applicable': ''}


def cost_rows(r, show=plain, more=False):
    rows = []
    for k in R.COST_KEYS + (R.MORE_COSTS if more else []):
        c = (r.get('costs') or {}).get(k) or {}
        st = c.get('status') or 'unknown'
        word = 'Needed' if st == 'required' and k in R.NEEDED else 'Not stated' if k in R.MORE_COSTS and not c.get('status') else COST_WORD[st]
        if st == 'required' and money(c):
            word += ': ' + money(c)
        rows.append('<tr><th scope="row">%s</th><td>%s</td></tr>' % (R.COST_LABEL[k], show(
            'costs.' + k, '<span class="badge %s">%s</span>%s' % (COST_TONE[st], h(word), small(c.get('notes'))), st == 'unknown')))
    if more:
        paid, nothing = r.get('payment'), r['derived']['no_required_spending']
        rows.append('<tr><th scope="row">%s</th><td>%s</td></tr>' % (R.PAYMENT_LABEL, show(
            'payment', h(paid or ('Nothing to pay' if nothing else 'Not stated')), not paid and not nothing)))
    return ''.join(rows)


ROLE_ROWS = (('Organised by', 'organizer'), ('What you do', 'tasks'), ('Supervision', 'supervision'), ('Permission needed', 'permission'),
             ('Time', 'schedule'), ('Access needs', 'access_needs'))


def listing_head(ctx, r, crumbs=(), show=plain, beside=''):
    return head(r['title'], show('summary', h(r['summary']), not r['summary']), crumbs=crumbs, eyebrow=R.TYPE_LABEL[r['type']],
                title_html=show('title', h(r['title']), not r['title']), beside=beside)


def listing_body(ctx, r, show=plain, onward=''):
    """The listing as its public page lays it out. show(key, html, missing) sees every value on the page on its way out: the public
    page leaves each as it is, and the listing editor (listing_desk.py) marks it, so both come from this one template."""
    d = r['derived']
    dates = r.get('dates') or {}
    f = r.get('funding') or {}
    fw = r.get('fee_waiver') or {}
    checks = r.get('checks') or {}
    a = r.get('audience') or {}
    res, nat = r.get('residence') or {}, r.get('nationality') or {}
    ics = '<a class="btn small" href="deadline.ics" download>Add the deadline to my calendar</a>' if d['deadline_utc'] else ''
    funding_word = {'full': 'Fully funded', 'partial': 'Partly funded', 'none': 'No funding', 'unknown': 'Not stated'}[f.get('type', 'unknown')]
    covers = ', '.join(f.get('covers') or [])
    paid = {'upfront': 'paid before you need it', 'direct': 'paid directly by the programme', 'reimbursement': 'paid back after you spend it',
            'unknown': ''}.get(f.get('paid_as') or 'unknown', '')
    waiver = {'yes': 'Yes', 'conditional': 'If you qualify', 'no': 'No', 'unknown': 'Not stated', 'not-applicable': 'No fee to waive'}[fw.get('available', 'unknown')]
    v = r.get('volunteer')
    vol = '<div class="panel"><h2>The role</h2><table class="kv"><tbody>%s</tbody></table></div>' % ''.join(
        '<tr><th scope="row">%s</th><td>%s</td></tr>' % (label, show('volunteer.' + k, h(v.get(k) or 'not stated'), not v.get(k)))
        for label, k in ROLE_ROWS) if v else ''
    minor_note = ''
    if a.get('age_min') and a['age_min'] >= 18:
        minor_note = '<p class="notice warn"><b>For adults only.</b> You must be %d or over. Under 18? %s</p>' % (
            a['age_min'], 'See <a href="../../volunteer/">volunteering</a> for other routes%s.' % (
                ' or plan your own with <a href="../../start-a-project/">Start a local project</a>' if on(ctx, 'planner') else ''))
    facts = [e.get('fact') or 'this' for e in r.get('evidence') or []]
    which = lambda i: facts[i] + (', quote %d' % facts[:i + 1].count(facts[i]) if facts.count(facts[i]) > 1 else '')
    evidence = ''.join('<li>%s: &ldquo;%s&rdquo; (%s)</li>' % (h((e.get('fact') or '').capitalize()), h(e.get('quote') or ''), ext(e.get('url'), 'source', about=' for ' + which(i)))
                       for i, e in enumerate(r.get('evidence') or []))
    human = checks.get('human_checked_on')
    check_line = ('Checked by a team member on %s.' % human_date(human)) if human else \
        'Checked against the official website on %s. Not yet checked by a team member.' % human_date(checks.get('research_checked_on'))
    status_note = {'closed': '<p class="notice bad" data-status-note><b>This round has closed.</b> Check the official page for the next one.</p>',
                   'unconfirmed': '<p class="notice warn" data-status-note><b>The next dates have not been announced.</b> Check the official page before you plan around it.</p>',
                   'upcoming': '<p class="notice warn" data-status-note><b>Applications are not open yet.</b> They open on %s.</p>' % human_date(dates.get('opens'))}.get(d['status'], '')
    review = '<p class="notice warn"><b>Waiting for review.</b> This listing is in the preview build only.</p>' if r.get('in_review') else ''
    nat_word = h({'any': 'Any', 'list': names(ctx, nat.get('countries') or []), 'unknown': 'Not stated separately',
                  'same-as-residence': 'Same as where you live'}.get(nat.get('mode'), 'Not stated'))
    money_word = h(funding_word) + (h(' (covers %s)' % covers) if covers else '') + (
        h(', ' + paid) if paid and f.get('type') in ('full', 'partial') else '') + small(f.get('notes'))
    opens, starts = human_date(dates.get('opens')), human_date(dates.get('starts'))
    return '''
<div class="wrap"><div class="detail">
<div>
  <div class="opp-top" style="margin-bottom:18px">%(badges)s</div>
  %(review)s%(status_note)s%(minor)s
  <div class="btns" style="margin-top:0">%(apply)s%(ics)s</div>
  <p class="small muted" style="margin-top:10px">You apply on %(prov)s&rsquo;s own website. Altiora does not take applications or fees.</p>
  <h2 class="h3" style="margin-top:40px">Who can apply</h2>
  <table class="kv"><tbody>
   <tr><th scope="row">Where you live</th><td>%(who)s</td></tr>
   <tr><th scope="row">Citizenship</th><td>%(nat)s</td></tr>
   <tr><th scope="row">Age</th><td>%(age)s</td></tr>
   <tr><th scope="row">Where it happens</th><td>%(where)s</td></tr>
   <tr><th scope="row">Time it takes</th><td>%(commit)s</td></tr>
   <tr><th scope="row">Languages</th><td>%(langs)s</td></tr>
   <tr><th scope="row">Accessibility</th><td>%(access)s</td></tr>
  </tbody></table>
  <h2 class="h3" style="margin-top:40px">What it costs</h2>
  <table class="kv"><tbody>%(costs)s
   <tr><th scope="row">Funding</th><td>%(funding)s</td></tr>
   <tr><th scope="row">Fee waiver</th><td>%(waiver)s</td></tr>
  </tbody></table>
  <p class="small muted" style="margin-top:10px">&ldquo;Not stated&rdquo; means the official page does not say%(unread)s. Ask the provider before you rely on it being free.</p>
  <h2 class="h3" style="margin-top:40px">Dates</h2>
  <table class="kv"><tbody>
   <tr><th scope="row">Deadline</th><td>%(deadline)s</td></tr>
   <tr><th scope="row">Opens</th><td>%(opens)s</td></tr>
   <tr><th scope="row">Starts</th><td>%(starts)s</td></tr>
   <tr><th scope="row">Notes</th><td>%(dnotes)s</td></tr>
  </tbody></table>
</div>
<aside>
  %(vol)s
  <div class="panel"><h2>Run by</h2><p>%(provlink)s</p></div>
  <div class="panel"><h2>How we checked this</h2><p class="small">%(check)s</p>%(evidence)s
   <p class="small" style="margin-top:12px">Next check due by %(next)s.%(tell)s</p></div>
</aside>%(onward)s
</div></div>''' % {
        'onward': onward,
        'badges': show('type', badges(r, ctx)), 'review': review, 'status_note': status_note, 'minor': minor_note,
        'apply': show('apply_url', ext(r['apply_url'], 'Go to the official application ' + ARROW, 'btn solid')), 'ics': ics, 'prov': h(r['provider']['name']),
        'who': show('residence', h(who_line(ctx, r)) + small(res.get('notes')), res.get('mode') not in ('any', 'list')),
        'nat': show('nationality', nat_word + small(nat.get('notes')), nat.get('mode') not in ('any', 'list', 'same-as-residence')),
        'age': show('audience', h(age_line(r)) + small(a.get('notes')), not a.get('age_min') and not a.get('age_max')),
        'where': show('location', h(where_line(ctx, r)), r.get('format') != 'online' and not (r.get('location') or {}).get('countries')),
        'commit': show('commitment', h(r.get('commitment') or 'Not stated'), not r.get('commitment')),
        'langs': show('languages', h(', '.join(languages(ctx, r).values()) or 'Not stated'), not languages(ctx, r)),
        'access': show('accessibility', h(r.get('accessibility') or 'Not stated'), not r.get('accessibility')),
        'costs': cost_rows(r, show, on(ctx, 'student-costs')), 'funding': show('funding', money_word, f.get('type', 'unknown') == 'unknown'),
        'waiver': show('fee_waiver', h(waiver) + small(fw.get('notes')), fw.get('available', 'unknown') == 'unknown'),
        'unread': ', or that nobody has looked yet' if on(ctx, 'student-costs') else '',
        'deadline': show('deadline', '<span data-deadline>%s</span><span class="small" data-local-time></span>' % h(deadline_text(r)),
                         not dates.get('deadline') and not dates.get('rolling')),
        'opens': show('opens', h(opens or 'Not stated'), not opens), 'starts': show('starts', h(starts or 'Not stated'), not starts),
        'dnotes': show('dates.notes', h(dates.get('notes') or '—'), not dates.get('notes')),
        'vol': vol, 'provlink': show('provider', ext(r['provider'].get('url') or r['source_url'], h(r['provider']['name'])), not r['provider'].get('name')),
        'check': h(check_line), 'evidence': show('evidence', '<ul class="evidence">%s</ul>' % evidence if evidence else '', not evidence),
        'next': show('next_check_by', h(human_date(checks.get('next_check_by')) or 'not set'), not checks.get('next_check_by')),
        'tell': can_tell(ctx, ' <a href="../../corrections/?ref=%s">Report something out of date</a>' % h(r['id']))}


def pager(opps, at):
    def way(rel, word, i):
        known = 0 <= i < len(opps)
        return '<a rel="%s" aria-label="%s"%s>%s</a>' % (rel, word, ' href="../%s/"' % h(opps[i]['id']) if known else ' role="link" aria-disabled="true"', ARROW_SVG)
    return '<nav class="pager" aria-label="Listings"%s>%s<span><span aria-hidden="true">%d / %d</span><span class="sr-only">Listing %d of %d</span></span>%s</nav>' % (
        ' hidden' if len(opps) < 2 else '', way('prev', 'Previous', at - 1), at + 1, len(opps), at + 1, len(opps), way('next', 'Next', at + 1))


def onward(ctx, opps, at):
    last = at + 1 == len(opps)
    row = '<a class="row-link"%s><span><small>%s</small><strong>%s</strong><span>%s</span></span>%s</a>'
    follows = opps[at if last else at + 1]
    return '\n<div class="onward rows">%s%s</div>' % (
        row % (' rel="next" data-door="" href="../%s/"%s' % (h(follows['id']), ' hidden' if last else ''), 'Next', h(follows['title']), h(follows['provider']['name']), ARROW_SVG),
        row % (' href="../" data-all%s' % ('' if last else ' hidden'), 'Show all', h(ctx['mods']['opportunities']['title']), '%d listing%s' % (len(opps), '' if len(opps) == 1 else 's'), ARROW_SVG))


def opp_detail(ctx, assets, r):
    route = 'opportunities/%s/' % r['id']
    d = r['derived']
    dates = r.get('dates') or {}
    opps = in_order(ctx)
    at = opps.index(r)
    body = listing_head(ctx, r, (('Home', '../../'), (ctx['mods']['opportunities']['title'], '../'), (r['title'], '')), beside=pager(opps, at)) + listing_body(ctx, r, onward=onward(ctx, opps, at))
    body += '\n<script src="../../%s"></script>' % assets['pager.js']
    data = {'deadline_utc': d['deadline_utc'], 'opens_utc': d['opens_utc'], 'status': d['status'], 'opens': dates.get('opens'),
            'rolling': bool(dates.get('rolling')), 'deadlines': on(ctx, 'deadlines')}
    return route + 'index.html', layout(ctx, assets, route, r['title'], body, description=r['summary'], scripts=['deadlines.js', 'detail.js'], data=data,
                                         sector='opportunity', active='opportunities', styles=['listing.css'])


def ics(ctx, r):
    inst = r['derived']['deadline_utc']
    stamp = ctx['today'].strftime('%Y%m%dT000000Z')
    start = inst.replace('-', '').replace(':', '')
    def fold(line):
        out, line = [], line.encode('utf-8')
        while len(line) > 74:
            cut = 74
            while (line[cut] & 0xC0) == 0x80:
                cut -= 1
            out.append(line[:cut].decode('utf-8'))
            line = b' ' + line[cut:]
        out.append(line.decode('utf-8'))
        return '\r\n'.join(out)
    esc = lambda s: s.replace('\\', '\\\\').replace(';', '\\;').replace(',', '\\,').replace('\n', '\\n')
    lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Project Altiora//Opportunities//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
             'BEGIN:VEVENT', 'UID:%s-deadline@project-altiora' % r['id'], 'DTSTAMP:' + stamp, 'DTSTART:' + start, 'DURATION:PT15M',
             'SUMMARY:' + esc('Deadline: ' + r['title']),
             'DESCRIPTION:' + esc('Apply on the official site: %s\nCheck the official page before you rely on this date.' % r['apply_url']),
             'URL:' + r['apply_url']]
    if on(ctx, 'deadlines'):
        lines += ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc('A week left: ' + r['title']), 'TRIGGER:-P7D', 'END:VALARM']
    lines += ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc('3 days left: ' + r['title']), 'TRIGGER:-P3D',
              'END:VALARM', 'END:VEVENT', 'END:VCALENDAR']
    return '\r\n'.join(fold(l) for l in lines) + '\r\n'


# ---------------------------------------------------------------- start hub

STILL_CHECKING = 'We are still checking services. See what to do if you need help now.'
NEED_HELP = '<b>Need help now?</b> Contact your local emergency services or an adult you trust.'


def cost_kinds(d):
    return [k for k, yes in (('free', d['no_required_spending']), ('noappfee', d['no_application_fee']),
                             ('waiver', d['fee_waiver'] in ('yes', 'conditional')), ('funded', d['fully_funded'])) if yes]


def search_index(ctx):
    items = []
    for r in ctx['opps']:
        items.append({'type': 'opportunity', 'kind': r['type'], 'title': r['title'], 'summary': r['summary'], 'costs': cost_kinds(r['derived']),
                      'url': 'opportunities/%s/' % r['id'], 'words': ' '.join([r['provider']['name']] + (r.get('interests') or [])),
                      'countries': ((r.get('residence') or {}).get('countries') or []) + ((r.get('location') or {}).get('countries') or [])})
    for r in ctx['help']:
        if r.get('sensitive'):
            continue  # sensitive services are reached through Find local help, not a shared search box
        items.append({'type': 'help', 'kind': r['need'], 'title': r['name'], 'summary': r.get('what_it_offers', ''),
                      'url': 'help/', 'words': r.get('provider', ''), 'countries': [r['country']] if r['country'] != 'GLOBAL' else []})
    for key, a in ctx['areas'].items():
        items.append({'type': 'programme', 'kind': a['sector'], 'title': a['title'], 'summary': a['mission'], 'url': 'programmes/%s/' % a['slug'],
                      'words': ' '.join([a.get('primary_focus') or a['flagship']] + [x['name'] for x in a['initiatives']] + a.get('short', '').split()), 'countries': []})
    for m in ctx['modules']:
        if m['on'] and m.get('route') and not m['route'].startswith('account/'):   # signed-in pages describe themselves to editors
            items.append({'type': 'page', 'kind': m['type'], 'title': m['title'], 'url': m['route'],
                          'summary': STILL_CHECKING if m['id'] == 'help' and not ctx['help'] else m.get('summary', ''),
                          'words': '', 'countries': []})
    for a in ctx['apps'] if on(ctx, 'apps') else []:
        items.append({'type': 'app', 'kind': a.get('pillar'), 'title': a['title'], 'summary': a.get('summary', ''), 'url': a.get('url', ''),
                      'words': '', 'countries': []})
    return items


def directories(ctx):
    return any(r['country'] == 'GLOBAL' for r in ctx['help'])


def need_now(ctx, prefix):
    if not on(ctx, 'help'):
        return ''
    near = [r for need in ('emergency', 'wellbeing') for r in ctx['help'] if r['need'] == need and r['country'] != 'GLOBAL']
    rows = ''.join('<li data-country="%s"><b>%s</b><ul class="routes">%s</ul></li>' % (
        h(r['country']), h(r['name']), ''.join(route_html(c) for c in r.get('contact_routes') or [])) for r in near)
    return '''<template id="need-now"><div class="emergency"><p>%s<br>
<a href="%shelp/">Find local help</a>%s</p>%s</div></template>''' % (
        NEED_HELP, prefix, ': services and official directories we have checked.' if directories(ctx) and any(r['country'] != 'GLOBAL' for r in ctx['help']) else '',
        '<ul class="now-list" data-now>%s</ul>' % rows if rows else '')


def start_page(ctx, assets):
    tasks = [('opportunities', 'opportunity', ctx['mods']['opportunities']['title'], 'Programmes, scholarships, competitions and courses, with costs spelled out.'),
             ('volunteer', 'opportunity', 'I want to volunteer', 'Remote roles and ways to help locally, with age rules shown.'),
             ('help', 'health', 'Find local help', 'Checked services and official directories. Nothing you choose is saved.' if ctx['help'] else STILL_CHECKING),
             ('learn', 'knowledge', 'Learn for free', 'Printable one-page guides you can use offline.'),
             ('planner', 'opportunity', 'Start a local project', 'A one-page plan for a zero-budget team.')]
    tiles = ''.join('<a class="task" data-sector="%s" href="../%s"><strong>%s</strong><span>%s</span>%s</a>' % (
        s, h(ctx['mods'][m]['route']), h(t), h(d), NE_SVG) for m, s, t, d in tasks if on(ctx, m))
    apps = ''
    if on(ctx, 'apps') and ctx['apps']:
        groups = {}
        for a in ctx['apps']:
            groups.setdefault(a.get('pillar'), []).append(a)
        apps = '<div class="section"><div class="wrap"><h2 class="h2">Apps &amp; projects</h2>' + ''.join(
            '<h3 class="h3" style="margin-top:20px">%s</h3>' % SECTOR_LABEL.get(p, p) + ''.join(
                '<p class="result"><small>%s</small><strong>%s</strong><span>%s</span></p>' % (h(a.get('programme', '')), ext(a['url'], h(a['title'])) if a.get('url') else h(a['title']), h(a.get('summary', '')))
                for a in items) for p, items in groups.items()) + '</div></div>'
    body = '''<div class="start-hero">%s<div class="wrap"><div class="starter">
<h1 class="page-title">What would<br>help you <em>today?</em></h1>
<p class="lede">Search Altiora or choose where to start. No account needed.</p>
<form id="ask" class="ask" role="search" action="../opportunities/" method="get">
<label for="ask-q" class="sr-only">Search Altiora</label>
<input type="search" id="ask-q" name="q" dir="auto" placeholder="Search Altiora" autocomplete="off">
<button type="submit" aria-label="Search">%s</button></form>
<p id="ask-count" class="sr-only" role="status"></p>
<div id="ask-now"></div>
<div id="ask-suggest" class="suggest"></div>
<div id="ask-results" class="results" aria-label="Search results" role="region"></div>
<div class="tasks">%s</div>
<p class="small" style="margin-top:18px">Want to know who we are? Meet the <a href="../team/">team</a> or read <a href="../about/">about Altiora</a>.</p>
</div></div></div>%s%s''' % (light_picture(assets, 'start', '../', '<img class="art" src="%s" alt="" width="1280" height="720" fetchpriority="high" data-decoration>'),
                     ICON('<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>'), tiles, need_now(ctx, '../'), apps)
    data = {'index': search_index(ctx), 'countries': countries_data(ctx), 'prefix': '../', 'learn': on(ctx, 'learn')}
    return 'start/index.html', layout(ctx, assets, 'start/', 'Start here', body, description='What would help you today? Search opportunities, help and programmes.',
                                      scripts=search_scripts(ctx) + ['start.js'], data=data, active='start')


# ---------------------------------------------------------------- help

def route_html(c):
    t, v = c.get('type'), c.get('value', '')
    note = (' <span class="small muted">%s</span>' % h(c['note'])) if c.get('note') else ''
    shown = arabic.number(h(v)) if R.NUMBER.fullmatch(western(v)) else h(v)
    href = {'phone': R.phone_href(v), 'text': R.phone_href(v, 'sms:'), 'email': 'mailto:' + v}.get(t)
    if t != 'in_person' and not href and R.is_url(v):
        way = ext(v, h(v.replace('https://', '').rstrip('/')))
    else:
        way = '<a href="%s">%s</a>' % (h(href), shown) if href else '<span>%s</span>' % shown
    return '<li><span class="small muted">%s</span> %s%s</li>' % (h(R.ROUTES.get(t, R.ROUTES['in_person'])), way, note)


def help_card(ctx, r):
    meta = []
    if r.get('audience'):
        meta.append('<span class="badge warn">Only for %s</span>' % h(r['audience']))
    if r.get('cost') == 'free':
        meta.append('<span class="badge ok">Free</span>')
    if r.get('in_review'):
        meta.append('<span class="badge review">Waiting for review</span>')
    langs = ', '.join(languages(ctx, r).values())
    checked = (r.get('checks') or {})
    return '''<article class="service" data-country="%(c)s" data-need="%(n)s"%(quiet)s>
<div class="opp-top">%(meta)s</div>
<h3 style="margin-top:6px" id="name-%(id)s">%(name)s</h3>
<p class="small muted">%(prov)s · %(area)s</p>
<p style="margin-top:6px">%(what)s</p>
<ul class="routes">%(routes)s</ul>
<p class="small" style="margin-top:8px">%(elig)s%(hours)s%(langs)s</p>
<p class="small muted" style="margin-top:6px">From %(src)s, checked %(when)s.%(tell)s</p>
</article>''' % {'id': h(r['id']), 'c': h(r['country']), 'n': h(r['need']), 'quiet': ' data-without-call' if on(ctx, 'help-without-call') and R.without_call(r) else '', 'meta': ''.join(meta), 'name': h(r['name']), 'prov': h(r.get('provider', '')),
                  'area': h(r.get('service_area', '')), 'what': h(r.get('what_it_offers', '')), 'routes': ''.join(route_html(c) for c in r.get('contact_routes') or []),
                  'elig': ('Who it is for: %s. ' % h(r['eligibility'])) if r.get('eligibility') and r['eligibility'] != 'not stated' else '',
                  'hours': ('Hours: %s. ' % h(r['hours'])) if r.get('hours') else '', 'langs': ('Languages: %s.' % h(langs)) if langs else '',
                  'src': ext(r['source_url'], 'the official page', names=named('from-' + r['id'], 'name-' + r['id'])), 'when': h(human_date(checked.get('human_checked_on') or checked.get('research_checked_on'))),
                  'tell': can_tell(ctx, ' <a href="../corrections/?ref=%s"%s>Report a problem</a>' % (h(r['id']), named('tell-' + r['id'], 'name-' + r['id'])))}


def help_page(ctx, assets):
    recs = ctx['help']
    covered = sorted({r['country'] for r in recs if r['country'] != 'GLOBAL'})
    needs = [n for n in R.NEEDS if n not in ('directory',)]
    local = ''.join(help_card(ctx, r) for r in sorted(recs, key=lambda r: (r['country'], R.NEEDS.index(r['need']), r['name'])) if r['country'] != 'GLOBAL')
    glob = ''.join(help_card(ctx, r) for r in recs if r['country'] == 'GLOBAL')
    opts = '<option value="">All countries we cover</option>' + ''.join('<option value="%s">%s</option>' % (c, h(country_name(ctx, c))) for c in covered) + \
           '<option value="other">Somewhere else</option>'
    need_opts = '<option value="">Any kind of help</option>' + ''.join('<option value="%s">%s</option>' % (n, h(R.NEED_LABEL[n])) for n in needs)
    tell = can_tell(ctx, '<p style="margin-top:10px">Know a service we should list? <a href="../corrections/">Suggest it</a>. We check it '
                         'against its official page first.</p>')
    where = ' <a href="#directories">See the official directories</a>' if glob else ''
    quiet = ('\n <label class="check"><input type="checkbox" data-help-quiet> Show only services I can reach without a voice call</label>'
             if on(ctx, 'help-without-call') and any(R.without_call(r) for r in recs if r['country'] != 'GLOBAL') else '')
    checked = '''
<form class="help-pick" autocomplete="off" onsubmit="return false" aria-label="Choose what to show">
 <div class="field"><label for="hc">Country</label><select id="hc" data-help-country>%s</select></div>
 <div class="field"><label for="hn">Kind of help</label><select id="hn" data-help-need>%s</select></div>%s
</form>
<p id="help-count" class="small muted" style="margin-top:12px" aria-live="polite"></p>
<div class="section" id="local"><h2 class="h2">Services we have checked</h2>
<p class="small muted" style="margin-top:8px">We list a service only when its own website, or a government or UN page, publishes the contact details. Coverage today: %s.</p>
<div id="help-list">%s</div>
<p id="help-none" class="notice" hidden><span>We have not checked a service for that choice yet.</span>%s</p></div>''' % (
        opts, need_opts, quiet, h(', '.join(country_name(ctx, c) for c in covered)), local, where) if local else ''
    everywhere = '''
<div class="section" id="directories"><h2 class="h2">Directories for everywhere</h2>
<p class="small muted" style="margin-top:8px">Run by recognised organisations.%s</p>%s</div>''' % (
        ' Use them when we have nothing local for you.' if local else '', glob) if glob else ''
    nothing = '' if recs else '''
<p class="notice warn">%s</p>''' % NEED_HELP
    lede = ('Pick a country and the kind of help you need. Your choices stay on this page: they are not saved, not added to the address, and not sent to us.'
            if local else 'Official directories, each checked by a team member before it appears here.' if glob
            else STILL_CHECKING)
    body = head('Find local help', lede, crumbs=(('Home', '../'), ('Find local help', '')), eyebrow='Health') + '''<div class="wrap narrow">
<div class="emergency" role="note"><p><b>In danger right now?</b> Call your local emergency number. Altiora is an education project, not an emergency or medical service, and cannot send help.</p></div>%s
<div class="section"><h2 class="h3">Learning about it, not support</h2><p>Altiora&rsquo;s own pages explain health topics in plain language. They are general education, not professional advice: %s.</p>
%s</div>
</div>''' % (nothing + checked + everywhere, ', '.join('<a href="../programmes/%s/">%s</a>' % (h(a['slug']), h(a['title'])) for a in ctx['areas'].values() if a['sector'] == 'health'), tell)
    return 'help/index.html', layout(ctx, assets, 'help/', 'Find local help', body,
                                     description=lede, scripts=['help.js'], sector='health', active='help')


# ---------------------------------------------------------------- team

FACES = 32_000
GROUPS = {'founder': 'Founder', 'executive': 'Executives', 'head': 'Heads', '': 'Team members'}


def member_extra(ctx, p, key):
    """Activities and the contact a member chose to show. The email address itself is never in the page: the
    Show email button asks the server for it (only when member accounts are switched on)."""
    out = ''
    acts = [a for a in p.get('activities') or [] if isinstance(a, str) and a.strip()]
    if acts:
        out += '<ul class="member-acts">%s</ul>' % ''.join('<li><bdi dir="auto">%s</bdi></li>' % h(a) for a in acts[:8])
    links = [(ln['url'], link_kind(ln['url'])[0]) for ln in p.get('links') or [] if isinstance(ln, dict) and link_kind(ln.get('url'))[0]]
    if links:
        out += '<p class="member-links">%s</p>' % ' '.join(
            '<a href="%s" rel="nofollow noopener noreferrer"%s>%s</a>' % (h(url), named('web-%d-%s' % (n, key), 'name-' + key),
                                                                            h('Website' if kind == 'website' else kind))
            for n, (url, kind) in enumerate(links[:4], 1))
    if on(ctx, 'accounts'):
        btns = ''
        if p.get('email_shown'):
            btns += '<button type="button" class="btn small" data-show-email="%s"%s>Show email</button>' % (h(p['id']), named('email-' + key, 'name-' + key))
        if contact_requests_on(ctx) and p.get('contact_open'):
            btns += '<button type="button" class="btn small" data-contact="%s"%s>Ask to contact</button>' % (h(p['id']), named('ask-' + key, 'name-' + key))
        if btns:
            out += '<div class="member-actions">%s<p class="small" data-member-msg aria-live="polite"></p></div>' % btns
    return out


def avatar(ctx, asset, p, prefix, tag='div', side=72):
    root = os.path.dirname(ctx['src'])
    url = lambda name: prefix + h(asset(os.path.join(root, p[name])))
    small, full = 'photo_small' if p.get('photo_small') else 'photo', 'photo' if p.get('photo') else 'photo_small'
    picture = p.get(small) and '<img src="%s" alt="" width="%d" height="%d" loading="lazy" decoding="async" data-decoration>' % (url(small), side, side)
    return '<%s class="avatar"%s><span aria-hidden="true">%s</span>%s</%s>' % (
        tag, ' data-full="%s"' % url(full) if picture else '', h(p['name'][:1]), picture or '', tag)


def member_card(ctx, asset, p, again=0):
    key = p['id'] + ('.%d' % (again + 1) if again else '')
    works = [ctx['areas'][k]['title'] for k in team.works_in(p, ctx['areas'])] if p.get('roles') else []
    return '''<article class="member" %(own)s="%(id)s"><div class="member-top">%(pic)s<div><h3 id="name-%(key)s" dir="auto">%(name)s</h3>%(works)s</div></div>
%(statement)s%(bio)s%(extra)s%(review)s</article>''' % {
        'own': 'data-person' if again else 'id', 'id': h(p['id']), 'key': h(key), 'pic': avatar(ctx, asset, p, '../'), 'name': h(p['name']), 'extra': member_extra(ctx, p, key),
        'works': '<ul class="works">%s</ul>' % ''.join('<li>%s</li>' % h(t) for t in works) if works else '',
        'statement': '<p class="statement" dir="auto">&ldquo;%s&rdquo;</p>' % h(p['statement']) if p.get('statement') else '',
        'bio': '<p dir="auto">%s</p>' % h(p['bio']) if p.get('bio') else '',
        'review': '<span class="badge review">Profile waiting for review</span>' if p.get('in_review') else ''}


def team_groups(ctx, asset, shown):
    out, cards = '', {}
    for k, who in team.groups(shown, ctx['areas']):
        rows = ''
        for p in who:
            rows += member_card(ctx, asset, p, cards.get(p['id'], 0))
            cards[p['id']] = cards.get(p['id'], 0) + 1
        name = 'group.%s' % (k.split('/')[-1] or 'others')
        out += '<section class="section group"%s aria-labelledby="%s"><div class="wrap split"><h2 class="h2" id="%s">%s</h2><div class="team">%s</div></div></section>' % (
            '' if out else ' id="everyone"', name, name, h(GROUPS[k] if k in GROUPS else ctx['areas'][k]['title']), rows)
    return out


def team_page(ctx, assets, asset):
    """Everyone with an approved profile, in the groups and the order altiora/team.py gives."""
    words = ctx['team_words']
    shown = [p for p in ctx['team'] if p.get('profile')]
    people = team_groups(ctx, asset, shown)
    above = ('', '')
    if shown:
        weight = lambda p: os.path.getsize(os.path.join(os.path.dirname(ctx['src']), p.get('photo_small') or p['photo'])) if p.get('photo_small') or p.get('photo') else 0
        title = lambda k: GROUPS[k] if k in GROUPS else ctx['areas'][k]['title']
        said = lambda k: [title(k)] + [x.strings.get(title(k), title(k)) for x in ctx['languages']]
        above = orbit.orbits(team.groups(shown, ctx['areas']), ctx['areas'], said, lambda p: avatar(ctx, asset, p, '../', 'span'), weight, FACES)
    video = ''
    if on(ctx, 'team-video') and ctx['clips']:
        c = ctx['clips'][0]
        root = os.path.dirname(ctx['src'])
        if c.get('file'):
            src = asset(os.path.join(root, c['file']))
            poster = asset(os.path.join(root, c['poster'])) if c.get('poster') else ''
            track = asset(os.path.join(root, c['captions'])) if c.get('captions') else ''
            video = '''<div class="section"><h2 class="h2">Meet the team</h2><div class="video-box"><video controls preload="none" playsinline%s>
<source src="../%s" type="video/mp4">%s</video><details style="margin-top:10px"><summary>Read the transcript</summary><p class="prose">%s</p></details></div></div>''' % (
                ' poster="../%s"' % h(poster) if poster else '', h(src),
                '<track kind="captions" srclang="en" label="English" src="../%s" default>' % h(track) if track else '', h(c.get('transcript', '')))
    note = words['introductions']
    contact = home.rich(words['enquiries']).replace('<em>', '<a href="../contact/">').replace('</em>', '</a>') if on(ctx, 'contact') else ''
    waiting = '' if shown else '<p class="muted">Introductions appear here once each member has written and approved their own.</p>'
    lede = ' '.join(h(x) for x in words['intro'])
    listed = '<a class="everyone" href="#everyone"><span>Show as a list</span> <span aria-hidden="true">&darr;</span></a>' if above[0] else ''
    body = head('Team', lede, title_html=home.rich(words['headline']), crumbs=(('Home', '../'), ('Team', '')), eyebrow='Who we are', extra=listed + ''.join(above), night=bool(above[0])) + people + (
        '<div class="wrap">%s</div>' % video if video else '') + psection(h(note['title']), '<p>%s</p>%s%s' % (h(note['text']), waiting, '<p>%s</p>' % contact if contact else ''), 'intros')
    scripts = (['orbit.js'] if above[0] else []) + ['team.js'] + (['member.js'] if on(ctx, 'accounts') and any(p.get('email_shown') for p in shown) else [])
    if contact_requests_on(ctx) and any(p.get('contact_open') for p in shown):
        scripts.append('contact.js')
    return 'team/index.html', layout(ctx, assets, 'team/', 'Team', body, description=' '.join(words['intro']), active='team', over=bool(above[0]), styles=['team.css'],
                                     scripts=scripts, data={'api': '../api/'} if on(ctx, 'accounts') else None)


# ---------------------------------------------------------------- contact and simple pages

TEMPLATES = [
    ('general', 'A general question', 'Hello Project Altiora team,\n\nI have a question about: \n\n[Your question]\n\nThank you,\n[Your first name]'),
    ('partner', 'Partnerships', 'Hello Project Altiora team,\n\nI am writing from [organisation] about working together on [idea].\n\n[What you have in mind, and how to reach you]\n\nThank you,\n[Your name]'),
    ('volunteer', 'Volunteering with Altiora', 'Hello Project Altiora team,\n\nI would like to help with [programme or skill]. I am [age range, e.g. under 18 / 18 or over] and can give about [hours] a week.\n\nThank you,\n[Your first name]'),
    ('correction', 'A mistake or something out of date', 'Hello Project Altiora team,\n\nOn this page: [paste the address]\nThis is wrong or out of date: [what]\nThe official source says: [link to the official page]\n\nThank you'),
    ('listing', 'Suggest a listing', 'Hello Project Altiora team,\n\nPlease consider listing: [name]\nOfficial page: [link]\nWho it is for: [age, where they live]\nCost: [fees, if any]\nDeadline: [date and time zone]\n\nThank you'),
]


def contact_page(ctx, assets):
    c = ctx['site'].get('contact') or {}
    email = c.get('email')
    socials = [s for s in ctx['site'].get('socials') or [] if s.get('url') and s.get('checked_on')]
    if email:
        where = '<p class="notice ok">Write to <a href="mailto:%s"><b>%s</b></a>. %s</p>' % (h(email), h(email), h(c.get('response_note') or ''))
    else:
        where = '<p class="notice ok">Write to us with %s.</p>' % ' or '.join(
            '<a href="../forms/%s/"><b>%s</b></a>' % (h(f['id']), h(f['title'])) for f in public_forms(ctx['forms']))
    who = ('<div class="section" id="who"><h2 class="h3">Who runs this site</h2><p>%s is a youth-led project founded by %s.%s</p></div>' % (
        h(ctx['site']['name']), h(home.words(ctx)['letter']['name']),
        ' The people behind it are on the <a href="../team/">Team page</a>.' if on(ctx, 'team') else ''))
    soc = ''
    if socials:
        soc = '<div class="section"><h2 class="h3">Find us on</h2><ul class="routes">%s</ul></div>' % ''.join(
            '<li><span class="small muted">%s</span> %s</li>' % (h(s['network']), ext(s['url'], h(s.get('handle') or s['url']))) for s in socials)
    tpl = ''.join('''<div class="section" id="%(id)s"><h2 class="h3" id="h-%(id)s">%(t)s</h2>
<label class="sr-only" for="t-%(id)s">Message template: %(t)s</label><textarea id="t-%(id)s" readonly rows="%(rows)d">%(body)s</textarea>
<div class="btns" style="margin-top:10px"><button type="button" class="btn small no-js-hide" data-copy-from="t-%(id)s" aria-describedby="h-%(id)s">Copy this message</button>%(mail)s</div></div>''' % {
        'id': k, 't': h(t), 'body': h(b), 'rows': sum(1 + len(x) // 42 for x in b.split('\n')), 'mail': '<a class="btn small" href="mailto:%s?subject=%s" aria-describedby="h-%s">Open in my email app</a>' % (h(email), h(t), k) if email else ''}
        for k, t, b in TEMPLATES)
    body = head('Contact', 'Questions, partnerships, volunteering, corrections and listing suggestions.', crumbs=(('Home', '../'), ('Contact', '')),
                eyebrow='Get in touch') + '<div class="wrap narrow">%s%s%s<p class="small muted" style="margin-top:16px">Please do not send personal or medical details. Altiora cannot give individual advice. If you need help now, see <a href="../help/">Find local help</a>.</p>%s</div>' % (where, who, soc, tpl)
    return 'contact/index.html', layout(ctx, assets, 'contact/', 'Contact', body, description='How to reach Project Altiora.', scripts=['copy.js'], active='contact')


def simple(ctx, assets, mid, title, lede, prose, eyebrow=''):
    route = ctx['mods'][mid]['route']
    body = head(title, lede, crumbs=(('Home', '../'), (title, '')), eyebrow=eyebrow) + '<div class="wrap narrow prose" style="padding-bottom:40px">%s</div>' % prose
    return route + 'index.html', layout(ctx, assets, route, title, body, description=lede, active=mid)


def about_prose(ctx):
    return '''<h2 class="h3">What you can use today</h2>
<ul><li><a href="../opportunities/">%s</a>: real listings from official providers, with every cost spelled out.</li>
<li><a href="../help/">Find local help</a>: %s.</li></ul>
<h2 class="h3">How listings are checked</h2>
<p>Every listing comes from the provider&rsquo;s own website. We record the page we read, quote it, and note the date. A listing shows &ldquo;checked by a team member&rdquo; only after a person on the team has opened the official page and confirmed it. Anything the provider does not say stays &ldquo;not stated&rdquo;; we never guess that something is free.</p>
<p>We recheck each listing before its &ldquo;next check&rdquo; date and after its deadline.%s</p>
<h2 class="h3">What Altiora is not</h2>
<p>%s</p>
<p>Altiora does not take applications or fees for anything it lists, and it is not paid to list anything.</p>''' % (h(ctx['mods']['opportunities']['title']), 'services and official directories we have checked' if ctx['help'] else 'we are still checking services', can_tell(
        ctx, ' If you find a mistake, <a href="../corrections/">tell us</a>.'), h(ctx['site'].get('disclaimer', '')))


def about_built(ctx):
    """How Project Altiora is built: one purpose, three foundations, four programmes. From the old home page."""
    cols = ''.join('<div data-sector="%s"><h3><i></i>%s</h3><ul>%s</ul></div>' % (
        k, h(v), ''.join('<li><a href="../programmes/%s/">%s</a></li>' % (h(a['slug']), h(a['title'])) for a in ctx['areas'].values() if a['sector'] == k))
        for k, v in SECTOR_LABEL.items())
    return '''<section class="section" aria-labelledby="h-built"><div class="wrap">
<h2 class="h2" id="h-built">How Project Altiora is <em>built</em></h2>
<p class="tier"><b>1</b>Why we exist</p>
<p class="mission plain" style="margin-top:8px">Empowering young people through equitable access to health, knowledge and opportunity.</p>
<p class="tier"><b>2</b>Our pillars <span aria-hidden="true">&middot;</span> <b>3</b>What we actually do</p>
<div class="built">%s</div>
<p style="margin-top:18px"><a class="textlink" href="../programmes/">What we do%s</a></p>
</div></section>''' % (cols, ARROW_SVG)


def about_page(ctx, assets, asset):
    lede = 'A youth-led project for equitable access to health, knowledge and opportunity.'
    body = (head('About Altiora', lede, crumbs=(('Home', '../'), ('About Altiora', '')), eyebrow='About', title_html='About <em>Altiora</em>')
            + about_built(ctx) + '<div class="section"><div class="wrap">%s</div></div>' % home.letter(ctx, lambda path: asset(path, '../'), ' data-decoration')
            + '<section class="section"><div class="wrap narrow prose">%s</div></section>' % about_prose(ctx))
    return 'about/index.html', layout(ctx, assets, 'about/', 'About Altiora', body, description=lede, active='about', styles=['letter.css'])


LEGAL_PAGES = ('privacy', 'terms', 'cookies')


def legal_text(ctx, text, prefix='../'):
    """One piece of text from content/legal.json: **bold**, [words](page/) and the organisation's safety line."""
    out = h(text.replace('{disclaimer}', ctx['site'].get('disclaimer', '')))
    out = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', out)
    built = {m['route'] for m in ctx['modules'] if m['on'] and m.get('route')}   # a page that is switched off gets no link
    return re.sub(r'\[([^\]]+)\]\(([a-z-]+/)\)', lambda m: '<a href="%s%s">%s</a>' % (prefix, m[2], m[1]) if m[2] in built else m[1], out)


def legal_prose(ctx, page):
    """The Privacy, Terms or Cookies page from content/legal.json. While the site's own statistics are on, their
    approved wording (content/analytics-privacy.json) takes the place of the section marked statistics."""
    legal, out, w = ctx['legal'], [], ctx.get('analytics_privacy')
    own = on(ctx, 'analytics') and w
    said = {'cloudflare': bool(legal.get('cloudflare_measurement')), 'contact': on(ctx, 'contact')}

    def shown(x):
        only = isinstance(x, dict) and x.get('only') or ''
        return not only or said[only.removeprefix('no-')] != only.startswith('no-')

    for s in legal[page]['sections']:
        if not shown(s):
            continue
        title, body = s.get('heading'), s['body']
        if s.get('slot') == 'statistics' and own:
            title, body = w['heading'], [w['intro'], w['items'][:-1], w['items'][-1]]
        if title:
            out.append('<h2 class="h3"%s>%s</h2>' % (' id="%s"' % h(s['id']) if s.get('id') else '', h(title)))
        words = lambda x: legal_text(ctx, x['text'] if isinstance(x, dict) else x)
        for part in filter(shown, body):
            out.append('<ul>%s</ul>' % ''.join('<li>%s</li>' % words(x) for x in part if shown(x)) if isinstance(part, list) else '<p>%s</p>' % words(part))
    out.append('<p class="small muted">Last updated on %s.</p>' % h(human_date(legal['updated'])))
    return '\n'.join(out)


def accessibility_prose(ctx):
    return '''<p>We want everyone to be able to use Altiora, including people using a screen reader, a keyboard, a slow connection or an older phone.</p>
<h2 class="h3">What we do</h2>
<ul><li>Pages can be read without JavaScript; search, filters, saving, forms and accounts need it.</li><li>Every control can be reached and used with a keyboard, and focus is always visible.</li>
<li>Text and controls meet WCAG 2.2 AA contrast, and buttons and menu links are at least 44 pixels tall on a phone.</li>
<li>Motion is reduced when your device asks for less motion.</li>
<li>Videos, when we add them, have captions and a transcript, and never play sound by themselves.</li></ul>
<h2 class="h3">Known issues</h2>
<ul><li>The site can be read in eleven languages. The translations were made with AI and are waiting for a person to check them. Listings, team profiles and the legal pages are in English.</li></ul>
%s''' % can_tell(ctx, '<h2 class="h3">Tell us about a barrier</h2><p>Use the <a href="../contact/#correction">contact page</a> and say which page and what got in the way. '
                      'We aim to fix barriers before other changes.</p>', 'contact')


def corrections_prose(ctx):
    return '''<p>Found a listing that has closed, a phone number that does not work, or something we got wrong? Thank you: this is how the site stays accurate.</p>
<div id="ref-box" class="notice" hidden></div>
<h2 class="h3">What to send</h2>
<ul><li>The page address (or the listing&rsquo;s name).</li><li>What is wrong or out of date.</li><li>A link to the official page that shows the right information, if you have one.</li></ul>
<p>Use the &ldquo;mistake or something out of date&rdquo; template on the <a href="../contact/#correction">contact page</a>, or the &ldquo;suggest a listing&rdquo; one for something new.</p>
<h2 class="h3">What happens next</h2>
<p>A team member checks the official page. If the listing is wrong, we correct it or take it down, and update its &ldquo;checked&rdquo; date. We never publish your message or your details.</p>'''


def not_found(ctx, assets):
    body = head('Page not found', 'This page does not exist, or it has moved.', eyebrow='404') + \
        '<div class="wrap"><div class="btns"><a class="btn solid" href="/">Go to the home page</a>%s</div></div>' % (
            '<a class="btn" href="/start/">Start here</a>' if on(ctx, 'start') else '')
    return '404.html', layout(ctx, assets, '', 'Page not found', body, noindex=True, prefix='/')


def sitemap(ctx, routes):
    base = ctx['site'].get('base_url', '').rstrip('/') + '/'
    routes = [r for r in [''] + routes if not r.startswith(('forms/', 'account/'))]
    urls = ''.join('<url><loc>%s%s%s</loc></url>' % (h(base), c, h(r)) for c in [''] + [l.code + '/' for l in ctx['languages']] for r in routes)
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">%s</urlset>\n' % urls


# ---------------------------------------------------------------- What we do and the four programme pages

# The home page's words for each foundation (src/home.html, its Health, Knowledge and Opportunity views).
ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI']


def programme_url(a, prefix):
    return '%sprogrammes/%s/' % (prefix, a['slug'])


def sector_programmes(ctx, k):
    return [a for a in ctx['areas'].values() if a['sector'] == k]


def light_picture(assets, name, prefix, img):
    url, small = assets.get('art:' + name), assets.get('light:' + name)
    if not url:
        return ''
    return '<picture>%s%s</picture>' % ('<source srcset="%s%s" type="image/avif" data-decoration>' % (prefix, h(small)) if small else '', img % (prefix + h(url)))


DARK_TOPS = ('aerial', 'portrait', 'sphere')


def art(assets, name, prefix, alt='', eager=False):
    return light_picture(assets, name, prefix, '<img src="%%s" alt="%s" width="719" height="900" decoding="async"%s data-decoration>' % (
        h(alt), ' fetchpriority="high"' if eager else ' loading="lazy"'))


LATE = '''<script>(function(){
var late=[].slice.call(document.querySelectorAll('[data-late]'));
if(!window.IntersectionObserver)return late.forEach(function(e){e.classList.add('near')});
var watch=function(margin){var seen=new IntersectionObserver(function(all){all.forEach(function(x){if(x.isIntersecting){x.target.classList.add('near');seen.unobserve(x.target)}})},{rootMargin:margin});late.forEach(function(e){seen.observe(e)})};
watch('0px');
addEventListener('scroll',function(){watch('300px')},{once:true,passive:true});
})()</script>'''


def known_for(a):
    return ('Primary focus', a['primary_focus']) if a.get('primary_focus') else ('Flagship initiative', a['flagship'])


def door(assets, a):
    return ' data-door="%s"' % h(assets.get('light:' + a.get('art', ''), ''))


def programme_row(assets, a, prefix):
    return '<a class="row-link"%s href="%s"><span><small>%s</small><strong>%s</strong><span>%s</span></span>%s</a>' % (
        door(assets, a), h(programme_url(a, prefix)), h(SECTOR_LABEL[a['sector']]), h(a['title']), h(known_for(a)[1]), ARROW_SVG)


def programme_entry(assets, a, prefix):
    return '''<article class="programme"%s data-late>%s<div>
<h3><a href="%s"><span>%s</span>%s</a></h3>
<p class="known"><small>%s</small><span>%s</span></p>
<p>%s</p>
<h4>Core initiatives</h4>
<ol>%s</ol></div></article>''' % (
        door(assets, a), light_picture(assets, a.get('art', '') + '-small', prefix, '<img src="%s" alt="" width="440" height="550" loading="lazy" decoding="async" data-decoration>'),
        h(programme_url(a, prefix)), h(a['title']), ARROW_SVG, *map(h, known_for(a)), h(a['mission']), ''.join('<li>%s</li>' % h(x['name']) for x in a['initiatives']))


def legacy_script(ctx):
    """Old addresses were hashes on the programmes page (programmes/#health/health-medical) or on the old
    home page, which the home page now sends here. This moves them to the page that covers them now.
    A foundation (#health) is a section of this page, so it stays here. Without JavaScript every old
    address stays on What we do, which links to every programme."""
    to = {k: 'programmes/%s/' % a['slug'] for k, a in ctx['areas'].items()}
    for old, v in ctx['legacy'].items():
        to[old] = 'programmes/%s/' % ctx['areas'][v['to']]['slug']
    to['scholars'] = 'team/' if on(ctx, 'team') else ''
    to['team'] = to['scholars']
    to['start'] = 'start/' if on(ctx, 'start') else ''
    return '''<script>(function(){
function resolve(){
  var to=%s,k=location.hash.replace(/^#\\/?/,'').split('#');
  if(!k[0]||!Object.hasOwn(to,k[0])||!to[k[0]])return;
  location.replace('../'+to[k[0]]+location.search+(k[1]?'#'+k[1]:''));
}
addEventListener('hashchange',resolve);
resolve();
})()</script>''' % js_json({k: v for k, v in to.items() if v is not None})


def programmes_index(ctx, assets):
    prefix = '../'
    groups = ''
    for k, label in SECTOR_LABEL.items():
        words = home.words(ctx)[k]
        entries = ''.join(programme_entry(assets, a, prefix) for a in sector_programmes(ctx, k))
        tools = ''.join('<a class="btn" href="%s%s">%s%s</a>' % (prefix, h(m['route']), h(m['title']), NE_SVG)
                        for m in ctx['modules'] if m['on'] and m.get('route') and 'sector:' + k in m.get('home_links', []))
        groups += '''<section class="section" data-sector="%(k)s" id="%(k)s" aria-labelledby="h-%(k)s"><div class="wrap split">
<div class="pillar"><p class="eyebrow">%(n)d programme%(s)s</p><h2 class="h2" id="h-%(k)s" style="margin-top:12px">%(label)s</h2>
<p class="h3" style="margin-top:clamp(10px,1.6vh,18px)">%(ask)s</p>
<p class="lede" style="font-size:clamp(17px,1.2vw,21px);margin-top:12px">%(words)s</p>%(tools)s</div>
<div class="programmes">%(entries)s</div></div></section>''' % {
            'k': k, 'label': h(label), 'n': len(sector_programmes(ctx, k)), 's': '' if len(sector_programmes(ctx, k)) == 1 else 's',
            'ask': home.rich(' '.join(words['question'])), 'words': home.rich(words['text']), 'entries': entries,
            'tools': '<div class="btns">%s</div>' % tools if tools else ''}
    body = '''<div class="prog-hero"><div class="art">%(art)s</div><div class="text">%(crumb)s
<h1 class="page-title">What we <em>do</em></h1>
<p class="lede">Explore how our international community is addressing inequalities in health, knowledge and opportunity through four dedicated programmes.</p>
<div class="rows" style="margin-top:clamp(22px,4vh,40px)">%(all)s</div></div></div>
<section class="section"><div class="wrap"><p class="mission plain">Our three pillars guide four interconnected programmes, each addressing a distinct barrier to equitable access through specialised initiatives and international collaboration.</p></div></section>
%(groups)s''' % {'art': art(assets, 'aerial', prefix, eager=True), 'crumb': crumbs_html((('Home', '../'), ('What we do', ''))),
                 'all': ''.join('<a class="row-link programme-link"%s href="%s"><small>%s</small><strong>%s</strong>%s</a>' % (
                     door(assets, a), h(programme_url(a, prefix)), h(SECTOR_LABEL[a['sector']]), h(a['title']), ARROW_SVG)
                     for a in ctx['areas'].values()),
                 'groups': groups}
    return 'programmes/index.html', layout(ctx, assets, 'programmes/', 'What we do', body + LATE + legacy_script(ctx),
                                           description='The four programmes of Project Altiora, under Health, Knowledge and Opportunity.', active='programmes', styles=['programmes.css'], over='aerial' in DARK_TOPS)


def psection(title, inner, sid, cls=''):
    return '<section class="section%s" aria-labelledby="h-%s"><div class="wrap split"><h2 class="h2" id="h-%s">%s</h2><div class="prose">%s</div></div></section>' % (
        cls, sid, sid, title, inner)


def bullet_list(items, cls=''):
    return '<ul%s>%s</ul>' % (' class="%s"' % cls if cls else '', ''.join('<li>%s</li>' % h(i) for i in items))


def planned(x):
    if x.get('course'):
        return '<div class="planned course"><ul class="figures">%s</ul><ol class="lessons">%s</ol></div>' % (
            ''.join('<li><b>%s</b> %s</li>' % (h(n), h(of)) for n, of in x['course']['figures']),
            ''.join('<li><b>%02d</b><span>%s</span></li>' % (i + 1, h(t)) for i, t in enumerate(x['course']['lessons'])))
    if not x.get('items'):
        return ''
    return '<div class="planned">%s%s</div>' % ('<h4>%s</h4>' % h(x['list_title']) if x.get('list_title') else '', bullet_list(x['items']))


def initiative(i, x):
    return '''<article class="initiative%s"><h3><small>Initiative <b>%s</b></small><span>%s</span></h3>%s%s</article>''' % (
        ' wide' if x.get('course') else '' if x.get('items') else ' short', ROMAN[i], h(x['name']),
        '<p class="intro">%s</p>' % h(x['intro']) if x.get('intro') else '', planned(x))


def audience(a):
    if isinstance(a['audience'][0], str):
        return psection('Who we’re here for', ''.join('<p class="lede">%s</p>' % h(x) for x in a['audience']), 'who')
    return '''<section class="section" aria-labelledby="h-who"><div class="wrap"><h2 class="h2" id="h-who">Who we’re here for</h2>
<dl class="audience">%s</dl></div></section>''' % ''.join('<div><dt>%s</dt><dd>%s</dd></div>' % (h(who), h(text)) for who, text in a['audience'])


def joining(ctx, a, prefix):
    partner = '%scontact/#partner' % prefix if on(ctx, 'contact') else ''
    if a.get('collaboration'):
        title, text, items = 'Collaboration', a['collaboration']['text'], a['collaboration']['items']
        way = '<p class="way"><a class="btn" href="%s">Connect with us%s</a></p>' % (partner, ARROW_SVG) if partner else ''
    elif a.get('needed'):
        title, text, items = 'What would help', 'The programme’s proposal lists what it still needs:', a['needed']
        way = '<p class="way">If you can help with any of these, <a href="%s">get in touch</a>.</p>' % partner if partner else ''
    else:
        return ''
    return '''<section class="section join" aria-labelledby="h-join"><div class="wrap"><h2 class="h2" id="h-join">%s</h2>
<p class="lede">%s</p>
%s%s</div></section>''' % (title, h(text), bullet_list(items), way)


def programme_page(ctx, assets, asset, a):
    route = programme_url(a, '')
    prefix = '../../'
    k = a['sector']
    if a.get('primary_focus'):
        facts = '<dl class="facts focus"><div><dt>Primary focus</dt><dd>%s</dd></div></dl>' % h(a['primary_focus'])
    else:
        said = [('Pillar', '<i></i>' + h(SECTOR_LABEL[k])), ('Also serves', h(' and '.join(SECTOR_LABEL[x] for x in a.get('secondary', [])))), ('Flagship initiative', h(a.get('flagship', '')))]
        facts = '<dl class="facts">%s</dl>' % ''.join('<div><dt>%s</dt><dd>%s</dd></div>' % x for x in said if x[1])
    about = ''.join('<p%s>%s</p>' % ('' if i else ' class="lede"', h(p)) for i, p in enumerate(a['description']))
    steps = '''<section class="section" aria-labelledby="h-steps"><div class="wrap"><h2 class="h2" id="h-steps">How it will happen</h2><ol class="steps">%s</ol></div></section>''' % ''.join(
        '<li><b><span>%d</span>%s</b>%s</li>' % (i + 1, h(t), h(d)) for i, (t, d) in enumerate(a['implementation'])) if a.get('implementation') else ''
    impact = psection('Intended impact', ''.join('<p class="mission">%s</p>' % h(p) if i == 0 else '<p>%s</p>' % h(p) for i, p in enumerate(a['impact'])), 'impact') if a.get('impact') else ''
    # scholars with an approved profile whose interests belong to this programme
    people = []
    for p in ctx['team']:
        if p.get('profile') and any(f.get('programme') == a['key'] for f in p.get('focus', [])):
            people.append('<a href="%steam/#%s">%s<span dir="auto">%s</span></a>' % (prefix, h(p['id']), avatar(ctx, asset, p, prefix, 'span', 52), h(p['name'])))
    people_html = psection('The scholars', '<p>Scholars whose interests sit in this programme. Open a name to read their profile.</p><div class="people">%s</div>' % ''.join(people), 'people') if people and on(ctx, 'team') else ''
    apps = ''
    if on(ctx, 'apps'):
        mine = [x for x in ctx['apps'] if x.get('programme') == a['key'] and x.get('title')]
        if mine:
            apps = psection('Apps from this programme', ''.join('<div class="panel"><h3 class="h3">%s</h3><p>%s</p>%s%s</div>' % (
                h(x['title']), h(x.get('summary', '')), '<p class="small">Cost: %s. What it collects: %s.</p>' % (h(x.get('cost') or 'not stated'), h(x.get('data_it_collects') or 'not stated')),
                '<p><a class="textlink" href="%s">Open the app<span class="sr-only"> %s</span>%s</a></p>' % (h(x['url']), h(x['title']), NE_SVG) if x.get('url') else '') for x in mine), 'apps')
    listed, way = '', ''
    if on(ctx, 'help') and k == 'health':
        listed = ' <a href="%shelp/">Find local help</a> lists checked services and official directories.' % prefix if ctx['help'] else ''
        way = '' if listed else '<div class="btns"><a class="btn" href="%shelp/">Find local help%s</a></div>' % (prefix, NE_SVG)
    care = '<p class="notice"><b>Please note.</b> %s%s%s</p>%s' % (h(a['caveat']) + ' ' if a.get('caveat') else '', h(ctx['site'].get('disclaimer', '')), listed, way)
    credit = '<p class="credit">The audience, plan and needs on this page come from the official proposal by %s.</p>' % h(a['credit']) if a.get('credit') else ''
    others = [x for x in ctx['areas'].values() if x['key'] != a['key']]
    body = '''<div class="prog-hero"><div class="art">%(art)s</div><div class="text">%(crumb)s
<p class="eyebrow">%(sector)s</p>
<h1 class="page-title">%(title)s</h1>
<h2 class="eyebrow">Our mission</h2>
<p class="aim">%(mission)s</p>
%(facts)s</div></div>
%(about)s
%(who)s
<section class="section" aria-labelledby="h-ini"><div class="wrap"><h2 class="h2" id="h-ini">Core initiatives</h2><div class="initiatives">%(ini)s</div></div></section>
%(steps)s%(impact)s%(join)s%(people)s%(apps)s
<section class="section"><div class="wrap split"><div>%(care)s%(credit)s</div>
<div><h2 class="h3 others">More programmes</h2><div class="rows">%(others)s</div></div></div></section>''' % {
        'art': art(assets, a.get('art', ''), prefix, eager=True), 'crumb': crumbs_html((('Home', prefix), ('What we do', prefix + 'programmes/'), (a['title'], ''))),
        'sector': h(SECTOR_LABEL[k]), 'title': h(a['title']), 'mission': h(a['mission']), 'facts': facts,
        'about': psection('About the programme', about, 'about'), 'who': audience(a), 'ini': ''.join(initiative(i, x) for i, x in enumerate(a['initiatives'])),
        'steps': steps, 'impact': impact, 'join': joining(ctx, a, prefix), 'people': people_html, 'apps': apps, 'care': care, 'credit': credit,
        'others': ''.join(programme_row(assets, x, prefix) for x in others)}
    return route + 'index.html', layout(ctx, assets, route, a['title'], body, description=a['mission'], sector=k, active='programmes', night=k == 'opportunity', over=a.get('art') in DARK_TOPS, styles=['programmes.css'])


def programme_pages(ctx, assets, asset):
    yield programmes_index(ctx, assets)
    for a in ctx['areas'].values():
        yield programme_page(ctx, assets, asset, a)


def root_icons():
    """/favicon.ico and /apple-touch-icon.png, which browsers and phones ask for at the site root whatever the
    page says. Both are the official tab icon (src/media/logo/icon.png): the .ico holds the same PNG, which every
    current browser reads."""
    with open(os.path.join(LOGO, 'icon.png'), 'rb') as f:
        data = f.read()
    w, hgt = struct.unpack('>II', data[16:24])
    bits = {2: 24, 6: 32}.get(data[25], 32)
    ico = struct.pack('<HHH', 0, 1, 1) + struct.pack('<BBBBHHII', w % 256, hgt % 256, 0, 0, 1, bits, len(data), 22) + data
    return [('favicon.ico', ico), ('apple-touch-icon.png', data)]


def all_pages(ctx, assets, asset, extra=()):
    from . import extras
    out, routes = [], []

    def add(pair):
        out.append(pair)
        if pair[0].endswith('index.html'):
            routes.append(pair[0][:-len('index.html')])
        return pair
    if on(ctx, 'start'):
        add(start_page(ctx, assets))
    if on(ctx, 'opportunities'):
        add(finder_page(ctx, assets, 'opportunities'))
        for r in ctx['opps']:
            add(opp_detail(ctx, assets, r))
            if r['derived']['deadline_utc']:
                out.append(('opportunities/%s/deadline.ics' % r['id'], ics(ctx, r)))
    if on(ctx, 'volunteer') and on(ctx, 'opportunities'):
        add(finder_page(ctx, assets, 'volunteer'))
    if on(ctx, 'help'):
        add(help_page(ctx, assets))
    if on(ctx, 'team'):
        add(team_page(ctx, assets, asset))
    if on(ctx, 'contact'):
        add(contact_page(ctx, assets))
    if on(ctx, 'about'):
        add(about_page(ctx, assets, asset))
    for mid in LEGAL_PAGES:
        if on(ctx, mid):
            words = ctx['legal'][mid]
            add(simple(ctx, assets, mid, words['title'], words['lede'], legal_prose(ctx, mid)))
    if on(ctx, 'accessibility'):
        add(simple(ctx, assets, 'accessibility', 'Accessibility', 'How we make the site work for everyone%s.' % can_tell(ctx, ', and how to tell us when it does not', 'contact'), accessibility_prose(ctx)))
    if on(ctx, 'corrections'):
        p = simple(ctx, assets, 'corrections', 'Corrections & reports', 'Tell us about an outdated listing or a mistake.', corrections_prose(ctx))
        add((p[0], p[1].replace('</main>', '</main>\n<script src="../%s" defer></script>' % assets['corrections.js'])))
    for pair in programme_pages(ctx, assets, asset):
        add(pair)
    for pair in extras.pages(ctx, assets):
        add(pair)
    for pair in extra:
        add(pair)
    out.append(not_found(ctx, assets))
    out.extend(root_icons())
    out.append(('search-index.json', json.dumps({'items': search_index(ctx)}, ensure_ascii=False)))
    if not ctx['preview']:
        out.append(('sitemap.xml', sitemap(ctx, routes)))
        out.append(('robots.txt', 'User-agent: *\nDisallow: /src/\nDisallow: /content/\nSitemap: %ssitemap.xml\n' % ctx['site'].get('base_url', '/')))
    else:
        out.append(('robots.txt', 'User-agent: *\nDisallow: /\n'))
    return out
