"""The pages themselves. Each function returns (path, html) pairs; site.build_pages writes them."""
import datetime, json, os

from . import records as R
from .site import SECTOR_LABEL, head, layout, on
from .util import h, human_date, js_json, parse_date

ARROW = ('<svg aria-hidden="true" width="18" height="11" viewBox="0 0 34 20" fill="none" stroke="currentColor" stroke-width="3" '
         'stroke-linecap="round" stroke-linejoin="round"><path d="M2 10h29M23 2l8 8-8 8"/></svg>')
INTERESTS = ['science', 'health', 'technology', 'writing', 'leadership', 'community', 'environment', 'business', 'arts',
             'languages', 'maths', 'law', 'policy']


def ext(url, text, cls=''):
    """A link that leaves the site. Opens in the same tab: visitors keep their back button."""
    return '<a%s href="%s" rel="noopener noreferrer external">%s<span class="sr-only"> (official site)</span></a>' % (
        ' class="%s"' % cls if cls else '', h(url), text)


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


def cost_line(r):
    d = r['derived']
    if d['no_required_spending']:
        return 'Free: no costs to apply or take part'
    app = (r.get('costs') or {}).get('application') or {}
    if app.get('status') == 'required':
        s = 'Application fee' + (': ' + money(app) if money(app) else '')
        if d['fee_waiver'] in ('yes', 'conditional'):
            s += ' (waiver %s)' % ('available' if d['fee_waiver'] == 'yes' else 'if you qualify')
        return s
    if d['no_application_fee'] and d['unknown_costs']:
        return 'Free to apply; other costs not stated'
    if d['no_application_fee']:
        return 'Free to apply'
    return 'Costs not fully stated'


def deadline_text(r):
    dates = r.get('dates') or {}
    dl = dates.get('deadline')
    if dl:
        return '%s, %s (%s time)' % (human_date(dl['date']), dl.get('time') or '23:59', dl['tz'].split('/')[-1].replace('_', ' '))
    if dates.get('rolling'):
        return 'No deadline: open all year'
    return 'Not announced yet'


def badges(r):
    d = r['derived']
    out = ['<span class="badge %s" data-status-badge>%s</span>' % (R.STATUS_TONE[d['status']], R.STATUS_LABEL[d['status']]),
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
    return '''<article class="opp" id="o-%(id)s" data-id="%(id)s">
<div class="opp-top">%(badges)s</div>
<h3><a href="%(url)s">%(title)s</a></h3>
<p class="by">%(prov)s</p>
<p class="sum">%(sum)s</p>
<div class="facts-row"><span><b>Who:</b> %(who)s</span><span><b>Age:</b> %(age)s</span><span><b>Where:</b> %(where)s</span><span><b>Cost:</b> %(cost)s</span><span><b>Deadline:</b> <span data-deadline>%(dl)s</span></span></div>
<p class="why" data-why></p>
<div class="opp-actions"><a class="btn small dark" href="%(url)s">Details and how to apply</a><button type="button" class="btn small no-js-hide" data-save="%(id)s" aria-pressed="false">Save</button><button type="button" class="btn small no-js-hide" data-compare="%(id)s" aria-pressed="false">Compare</button></div>
</article>''' % {'id': h(r['id']), 'badges': badges(r), 'url': h(url), 'title': h(r['title']), 'prov': h(r['provider']['name']),
                  'sum': h(r['summary']), 'who': h(who_line(ctx, r)), 'age': h(age_line(r)), 'where': h(where_line(ctx, r)),
                  'cost': h(cost_line(r)), 'dl': h(deadline_text(r))}


def finder_data(ctx, opps):
    """What the finder script needs, and nothing more."""
    rows = []
    for r in opps:
        rows.append({
            'id': r['id'], 'title': r['title'], 'provider': r['provider']['name'], 'type': r['type'], 'summary': r['summary'],
            'interests': r.get('interests') or [], 'age_min': (r.get('audience') or {}).get('age_min'),
            'age_max': (r.get('audience') or {}).get('age_max'), 'residence': r.get('residence'),
            'nationality_mode': (r.get('nationality') or {}).get('mode'), 'format': r.get('format'),
            'location': (r.get('location') or {}).get('countries') or [], 'opens': (r.get('dates') or {}).get('opens'),
            'rolling': bool((r.get('dates') or {}).get('rolling')), 'derived': r['derived'], 'cost': cost_line(r),
            'deadline': deadline_text(r), 'where': where_line(ctx, r), 'who': who_line(ctx, r), 'age': age_line(r),
            'funding': (r.get('funding') or {}).get('type'), 'review': r.get('in_review', False),
        })
    return rows


def countries_data(ctx):
    return [{'code': c['code'], 'name': c['name'], 'aliases': c.get('aliases', [])} for c in ctx['countries']]


def country_options(ctx, selected='', blank='Choose a country'):
    return '<option value="">%s</option>' % h(blank) + ''.join(
        '<option value="%s"%s>%s</option>' % (h(c['code']), ' selected' if c['code'] == selected else '', h(c['name'])) for c in ctx['countries'])


# ---------------------------------------------------------------- opportunities

def finder_page(ctx, assets, mode):
    route = 'volunteer/' if mode == 'volunteer' else 'opportunities/'
    prefix = '../'
    opps = sorted(ctx['opps'], key=lambda r: ({'open': 0, 'rolling': 1, 'upcoming': 2, 'unconfirmed': 3, 'closed': 4}[r['derived']['status']], r['title']))
    shown = [r for r in opps if mode != 'volunteer' or r['type'] == 'volunteering']
    types = ''.join('<label class="check"><input type="checkbox" name="type" value="%s"%s> %s</label>' % (
        t, ' checked' if mode == 'volunteer' and t == 'volunteering' else '', R.TYPE_PLURAL[t]) for t in R.OPP_TYPES)
    title = 'Volunteer' if mode == 'volunteer' else 'Find opportunities'
    lede = ('Remote and local roles, with the minimum age and who supervises shown for each. Roles for adults only are marked, never hidden in the small print.'
            if mode == 'volunteer' else
            'Programmes, scholarships, competitions, internships, courses and volunteering. Every cost is spelled out, and every listing links to the official page.')
    if not shown:
        cards = ('<div class="empty"><h3>No listings are published yet.</h3><p>The team checks each listing before it appears here. '
                 'You can still use the official directories in <a href="%shelp/">Find local help</a>.</p></div>' % prefix)
    else:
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
    body = head(title, lede, crumbs=(('Home', '../'), ('Start here', '../start/') if on(ctx, 'start') else ('Home', ''), (title, '')), eyebrow='Opportunity') + vol_paths + '''
<div class="wrap"><div class="finder">
<form class="filters" id="filters" role="search" aria-label="Filter listings" action="" method="get">
  <div class="field field-search"><label for="q">Search</label><input type="search" id="q" name="q" dir="auto" placeholder="e.g. science, essay, Egypt" autocomplete="off"></div>
  <div class="field"><label for="live">Where do you live? <small>Optional. Used only to show what you can apply for.</small></label><select id="live" name="live">%(countries)s</select></div>
  <div class="field"><label for="age">Your age <small>Optional</small></label><input type="number" id="age" name="age" min="8" max="99" inputmode="numeric"></div>
  <fieldset class="field"><legend>Where it happens</legend>
    <label class="check"><input type="radio" name="where" value="" checked> Anywhere</label>
    <label class="check"><input type="radio" name="where" value="online"> Online only</label>
    <label class="check"><input type="radio" name="where" value="near"> In the country I live in</label>
  </fieldset>
  <fieldset class="field"><legend>Kind</legend>%(types)s</fieldset>
  <fieldset class="field"><legend>Cost</legend>
    <label class="check"><input type="checkbox" name="cost" value="free"> No costs at all</label>
    <label class="check"><input type="checkbox" name="cost" value="noappfee"> Free to apply</label>
    <label class="check"><input type="checkbox" name="cost" value="waiver"> Fee waiver offered</label>
    <label class="check"><input type="checkbox" name="cost" value="funded"> Fully funded</label>
  </fieldset>
  <label class="check"><input type="checkbox" name="open" value="1"> Open now or all year</label>
  <div class="btns no-js-hide" style="margin-top:0"><button type="reset" class="link-btn" id="reset">Clear all filters</button></div>
  <p class="small muted js-hide">Filters need JavaScript. Every listing is shown below.</p>
</form>
<div>
  <div class="found"><p id="count" aria-live="polite">%(n)d listing%(s)s</p>
  <label class="no-js-hide small">Sort <select id="sort" name="sort"><option value="">Open first</option><option value="deadline">Closing soonest</option><option value="az">A to Z</option></select></label>
  <button type="button" class="btn small filters-toggle" aria-controls="filters" aria-expanded="false" id="filters-toggle">More filters</button></div>
  <div id="suggest" class="suggest" hidden></div>
  <div class="cards" id="cards">%(cards)s</div>
  <div id="empty" class="empty" hidden></div>
  <div class="tray" id="tray" hidden><span id="tray-text"></span><span class="btns" style="margin:0"><button type="button" class="btn small" id="show-saved">Show saved</button><button type="button" class="btn small" id="show-compare">Compare</button><button type="button" class="btn small" id="clear-saved">Clear saved</button></span></div>
  <dialog id="compare-box" aria-labelledby="compare-h" style="max-width:min(960px,96vw);border:0;border-radius:20px;padding:24px"><h2 class="h3" id="compare-h">Compare</h2><div class="table-wrap" id="compare-table"></div><div class="btns"><button type="button" class="btn small" id="compare-close">Close</button></div></dialog>
  <p class="small muted" style="margin-top:24px">Saved listings stay in this browser only, on this device. Nothing is sent to us. <button type="button" class="link-btn no-js-hide" id="forget">Delete what this site saved</button></p>
  <p class="small" style="margin-top:8px">Know an opening we should list, or found a mistake? <a href="%(pre)scorrections/">Tell us</a>.</p>
</div>
</div></div>''' % {'countries': country_options(ctx, blank='Prefer not to say'), 'types': types, 'n': len(shown),
                   's': '' if len(shown) == 1 else 's', 'cards': cards, 'pre': prefix}
    data = {'mode': mode, 'opps': finder_data(ctx, opps), 'countries': countries_data(ctx),
            'learn': on(ctx, 'learn'), 'planner': on(ctx, 'planner'), 'prefix': prefix}
    return route + 'index.html', layout(ctx, assets, route, title, body, description=lede, scripts=['search.js', 'finder.js'],
                                         data=data, sector='opportunity', active='volunteer' if mode == 'volunteer' else 'opportunities')


def cost_rows(r):
    rows = []
    for k in R.COST_KEYS:
        c = (r.get('costs') or {}).get(k) or {}
        st = c.get('status', 'unknown')
        word = {'none': 'None', 'required': 'You pay', 'unknown': 'Not stated by the provider', 'covered': 'Covered by the programme',
                'not-applicable': 'Does not apply'}[st]
        if st == 'required' and money(c):
            word += ': ' + money(c)
        tone = {'none': 'ok', 'covered': 'ok', 'required': 'bad', 'unknown': 'warn', 'not-applicable': ''}[st]
        rows.append('<tr><th scope="row">%s</th><td><span class="badge %s">%s</span>%s</td></tr>' % (
            R.COST_LABEL[k], tone, h(word), '<br><span class="small">%s</span>' % h(c['notes']) if c.get('notes') else ''))
    return ''.join(rows)


def opp_detail(ctx, assets, r):
    route = 'opportunities/%s/' % r['id']
    d = r['derived']
    dates = r.get('dates') or {}
    f = r.get('funding') or {}
    fw = r.get('fee_waiver') or {}
    checks = r.get('checks') or {}
    ics = ''
    if d['deadline_utc']:
        ics = '<a class="btn small" href="deadline.ics" download>Add the deadline to my calendar</a>'
    funding_word = {'full': 'Fully funded', 'partial': 'Partly funded', 'none': 'No funding', 'unknown': 'Not stated'}[f.get('type', 'unknown')]
    covers = ', '.join(f.get('covers') or [])
    paid = {'upfront': 'paid before you need it', 'direct': 'paid directly by the programme', 'reimbursement': 'paid back after you spend it',
            'unknown': ''}.get(f.get('paid_as') or 'unknown', '')
    waiver = {'yes': 'Yes', 'conditional': 'If you qualify', 'no': 'No', 'unknown': 'Not stated', 'not-applicable': 'No fee to waive'}[fw.get('available', 'unknown')]
    vol = ''
    v = r.get('volunteer')
    if v:
        vol = '<div class="panel"><h2>The role</h2><table class="kv"><tbody>%s</tbody></table></div>' % ''.join(
            '<tr><th scope="row">%s</th><td>%s</td></tr>' % (k, h(v.get(f2) or 'not stated')) for k, f2 in
            (('Organised by', 'organizer'), ('What you do', 'tasks'), ('Supervision', 'supervision'), ('Permission needed', 'permission'),
             ('Time', 'schedule'), ('Access needs', 'access_needs')))
    minor_note = ''
    a = r.get('audience') or {}
    if a.get('age_min') and a['age_min'] >= 18:
        minor_note = '<p class="notice warn"><b>For adults only.</b> You must be %d or over. Under 18? %s</p>' % (
            a['age_min'], 'See <a href="../../volunteer/">volunteering</a> for other routes%s.' % (
                ' or plan your own with <a href="../../start-a-project/">Start a local project</a>' if on(ctx, 'planner') else ''))
    evidence = ''.join('<li>%s: &ldquo;%s&rdquo; (%s)</li>' % (h(e.get('fact', '').capitalize()), h(e.get('quote', '')), ext(e.get('url') or r['source_url'], 'source'))
                       for e in r.get('evidence') or [])
    human = checks.get('human_checked_on')
    check_line = ('Checked by a team member on %s.' % human_date(human)) if human else \
        'Checked against the official website on %s. Not yet checked by a team member.' % human_date(checks.get('research_checked_on'))
    status_note = {'closed': '<p class="notice bad"><b>This round has closed.</b> Check the official page for the next one.</p>',
                   'unconfirmed': '<p class="notice warn"><b>The next dates have not been announced.</b> Check the official page before you plan around it.</p>',
                   'upcoming': '<p class="notice warn"><b>Applications are not open yet.</b> They open on %s.</p>' % human_date(dates.get('opens'))}.get(d['status'], '')
    review = '<p class="notice warn"><b>Waiting for review.</b> This listing is in the preview build only.</p>' if r.get('in_review') else ''
    body = head(r['title'], h(r['summary']), crumbs=(('Home', '../../'), ('Find opportunities', '../'), (r['title'], '')),
                eyebrow=R.TYPE_LABEL[r['type']]) + '''
<div class="wrap"><div class="detail">
<div>
  <div class="opp-top" style="margin-bottom:18px">%(badges)s</div>
  %(review)s%(status_note)s%(minor)s
  <div class="btns" style="margin-top:0">%(apply)s%(ics)s</div>
  <p class="small muted" style="margin-top:10px">You apply on %(prov)s&rsquo;s own website. Altiora does not take applications or fees.</p>
  <h2 class="h3" style="margin-top:40px">Who can apply</h2>
  <table class="kv"><tbody>
   <tr><th scope="row">Where you live</th><td>%(who)s%(resnote)s</td></tr>
   <tr><th scope="row">Citizenship</th><td>%(nat)s</td></tr>
   <tr><th scope="row">Age</th><td>%(age)s%(agenote)s</td></tr>
   <tr><th scope="row">Where it happens</th><td>%(where)s</td></tr>
   <tr><th scope="row">Time it takes</th><td>%(commit)s</td></tr>
   <tr><th scope="row">Languages</th><td>%(langs)s</td></tr>
   <tr><th scope="row">Accessibility</th><td>%(access)s</td></tr>
  </tbody></table>
  <h2 class="h3" style="margin-top:40px">What it costs</h2>
  <table class="kv"><tbody>%(costs)s
   <tr><th scope="row">Funding</th><td>%(funding)s%(covers)s%(paid)s%(fnote)s</td></tr>
   <tr><th scope="row">Fee waiver</th><td>%(waiver)s%(wnote)s</td></tr>
  </tbody></table>
  <p class="small muted" style="margin-top:10px">&ldquo;Not stated&rdquo; means the official page does not say. Ask the provider before you rely on it being free.</p>
  <h2 class="h3" style="margin-top:40px">Dates</h2>
  <table class="kv"><tbody>
   <tr><th scope="row">Deadline</th><td><span data-deadline>%(deadline)s</span><span class="small" data-local-time></span></td></tr>
   <tr><th scope="row">Opens</th><td>%(opens)s</td></tr>
   <tr><th scope="row">Starts</th><td>%(starts)s</td></tr>
   <tr><th scope="row">Notes</th><td>%(dnotes)s</td></tr>
  </tbody></table>
</div>
<aside>
  %(vol)s
  <div class="panel"><h2>Run by</h2><p>%(provlink)s</p></div>
  <div class="panel"><h2>How we checked this</h2><p class="small">%(check)s</p><ul class="evidence">%(evidence)s</ul>
   <p class="small" style="margin-top:12px">Next check due by %(next)s. <a href="../../corrections/?ref=%(id)s">Report something out of date</a></p></div>
</aside>
</div></div>''' % {
        'badges': badges(r), 'review': review, 'status_note': status_note, 'minor': minor_note,
        'apply': ext(r['apply_url'], 'Go to the official application ' + ARROW, 'btn solid'), 'ics': ics, 'prov': h(r['provider']['name']),
        'who': h(who_line(ctx, r)), 'resnote': '<br><span class="small">%s</span>' % h(r['residence']['notes']) if (r.get('residence') or {}).get('notes') else '',
        'nat': h({'any': 'Any', 'list': names(ctx, (r.get('nationality') or {}).get('countries') or []), 'unknown': 'Not stated separately',
                  'same-as-residence': 'Same as where you live'}.get((r.get('nationality') or {}).get('mode'), 'Not stated'))
               + ('<br><span class="small">%s</span>' % h(r['nationality']['notes']) if (r.get('nationality') or {}).get('notes') else ''),
        'age': h(age_line(r)), 'agenote': '<br><span class="small">%s</span>' % h(a['notes']) if a.get('notes') else '',
        'where': h(where_line(ctx, r)), 'commit': h(r.get('commitment') or 'Not stated'),
        'langs': h(', '.join(r.get('languages') or []) or 'Not stated'), 'access': h(r.get('accessibility') or 'Not stated'),
        'costs': cost_rows(r), 'funding': h(funding_word), 'covers': h(' (covers %s)' % covers) if covers else '',
        'paid': h(', ' + paid) if paid and f.get('type') in ('full', 'partial') else '', 'fnote': '<br><span class="small">%s</span>' % h(f['notes']) if f.get('notes') else '',
        'waiver': h(waiver), 'wnote': '<br><span class="small">%s</span>' % h(fw['notes']) if fw.get('notes') else '',
        'deadline': h(deadline_text(r)), 'opens': h(human_date(dates.get('opens')) or 'Not stated'), 'starts': h(human_date(dates.get('starts')) or 'Not stated'),
        'dnotes': h(dates.get('notes') or '—'), 'vol': vol, 'provlink': ext(r['provider'].get('url') or r['source_url'], h(r['provider']['name'])),
        'check': h(check_line), 'evidence': evidence, 'next': h(human_date(checks.get('next_check_by')) or 'not set'), 'id': h(r['id'])}
    data = {'deadline_utc': d['deadline_utc'], 'status': d['status'], 'opens': dates.get('opens'), 'rolling': bool(dates.get('rolling'))}
    return route + 'index.html', layout(ctx, assets, route, r['title'], body, description=r['summary'], scripts=['detail.js'], data=data,
                                         sector='opportunity', active='opportunities')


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
             'URL:' + r['apply_url'], 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc('3 days left: ' + r['title']), 'TRIGGER:-P3D',
             'END:VALARM', 'END:VEVENT', 'END:VCALENDAR']
    return '\r\n'.join(fold(l) for l in lines) + '\r\n'


# ---------------------------------------------------------------- start hub

def search_index(ctx):
    items = []
    for r in ctx['opps']:
        items.append({'type': 'opportunity', 'kind': r['type'], 'title': r['title'], 'summary': r['summary'],
                      'url': 'opportunities/%s/' % r['id'], 'words': ' '.join([r['provider']['name']] + (r.get('interests') or [])),
                      'countries': ((r.get('residence') or {}).get('countries') or []) + ((r.get('location') or {}).get('countries') or [])})
    for r in ctx['help']:
        if r.get('sensitive'):
            continue  # sensitive services are reached through Find local help, not a shared search box
        items.append({'type': 'help', 'kind': r['need'], 'title': r['name'], 'summary': r.get('what_it_offers', ''),
                      'url': 'help/', 'words': r.get('provider', ''), 'countries': [r['country']] if r['country'] != 'GLOBAL' else []})
    for key, a in ctx['areas'].items():
        items.append({'type': 'programme', 'kind': a['sector'], 'title': a['title'], 'summary': a.get('promise', ''), 'url': 'programmes/#' + key,
                      'words': ' '.join(a.get('covers') or []), 'countries': []})
    for m in ctx['modules']:
        if m['on'] and m.get('route'):
            items.append({'type': 'page', 'kind': m['type'], 'title': m['title'], 'summary': m.get('summary', ''), 'url': m['route'],
                          'words': '', 'countries': []})
    for a in ctx['apps'] if on(ctx, 'apps') else []:
        items.append({'type': 'app', 'kind': a.get('pillar'), 'title': a['title'], 'summary': a.get('summary', ''), 'url': a.get('url', ''),
                      'words': '', 'countries': []})
    return items


def start_page(ctx, assets):
    tasks = [('opportunities', 'opportunity', 'Find opportunities', 'Programmes, scholarships, competitions and courses, with costs spelled out.'),
             ('volunteer', 'opportunity', 'I want to volunteer', 'Remote roles and ways to help locally, with age rules shown.'),
             ('help', 'health', 'Find local help', 'Checked services and official directories. Nothing you choose is saved.'),
             ('learn', 'knowledge', 'Learn for free', 'Printable one-page guides you can use offline.'),
             ('planner', 'opportunity', 'Start a local project', 'A one-page plan for a zero-budget team.')]
    tiles = ''.join('<a class="task" data-sector="%s" href="../%s"><strong>%s</strong><span>%s</span></a>' % (
        s, h(ctx['mods'][m]['route']), h(t), h(d)) for m, s, t, d in tasks if on(ctx, m))
    apps = ''
    if on(ctx, 'apps') and ctx['apps']:
        groups = {}
        for a in ctx['apps']:
            groups.setdefault(a.get('pillar'), []).append(a)
        apps = '<div class="section"><div class="wrap"><h2 class="h2">Apps &amp; projects</h2>' + ''.join(
            '<h3 class="h3" style="margin-top:20px">%s</h3>' % SECTOR_LABEL.get(p, p) + ''.join(
                '<p class="result"><small>%s</small><strong>%s</strong><span>%s</span></p>' % (h(a.get('programme', '')), ext(a['url'], h(a['title'])) if a.get('url') else h(a['title']), h(a.get('summary', '')))
                for a in items) for p, items in groups.items()) + '</div></div>'
    body = '''<div class="page-head"><div class="wrap">
<h1 class="page-title">What would help you today?</h1>
<p class="lede">Search everything on Altiora, or pick a task below. Everything here is free, and nothing needs an account.</p>
<div class="ask"><form id="ask" role="search" action="../opportunities/" method="get">
<label for="ask-q" class="sr-only">What are you looking for?</label>
<input type="search" id="ask-q" name="q" dir="auto" placeholder="Try: volunteering, scholarships, Egypt, mental health" autocomplete="off">
<button class="btn dark" type="submit">Search</button></form>
<div id="ask-suggest" class="suggest" aria-live="polite"></div>
<div id="ask-results" class="results" aria-live="polite"></div></div>
<div class="tasks">%s</div>
<p class="small muted" style="margin-top:18px">Want to know who we are? Meet the <a href="../team/">team</a> or read <a href="../about/">about Altiora</a>.</p>
</div></div>%s''' % (tiles, apps)
    data = {'index': search_index(ctx), 'countries': countries_data(ctx), 'prefix': '../', 'learn': on(ctx, 'learn')}
    return 'start/index.html', layout(ctx, assets, 'start/', 'Start here', body, description='What would help you today? Search opportunities, help and programmes.',
                                      scripts=['search.js', 'start.js'], data=data, active='start')


# ---------------------------------------------------------------- help

def route_html(c):
    t, v = c.get('type'), c.get('value', '')
    note = (' <span class="small muted">%s</span>' % h(c['note'])) if c.get('note') else ''
    if t == 'phone':
        return '<li><span class="small muted">Call</span> <a href="%s">%s</a>%s</li>' % (h(R.phone_href(v)), h(v), note)
    if t == 'email':
        return '<li><span class="small muted">Email</span> <a href="mailto:%s">%s</a>%s</li>' % (h(v), h(v), note)
    if t == 'web':
        return '<li><span class="small muted">Website</span> %s%s</li>' % (ext(v, h(v.replace('https://', '').rstrip('/'))), note)
    return '<li><span class="small muted">In person</span> <span>%s</span>%s</li>' % (h(v), note)


def help_card(ctx, r):
    meta = []
    if r.get('audience'):
        meta.append('<span class="badge warn">Only for %s</span>' % h(r['audience']))
    if r.get('cost') == 'free':
        meta.append('<span class="badge ok">Free</span>')
    if r.get('in_review'):
        meta.append('<span class="badge review">Waiting for review</span>')
    langs = ', '.join(r.get('languages') or [])
    checked = (r.get('checks') or {})
    return '''<article class="service" data-country="%(c)s" data-need="%(n)s">
<div class="opp-top">%(meta)s</div>
<h3 style="margin-top:6px">%(name)s</h3>
<p class="small muted">%(prov)s · %(area)s</p>
<p style="margin-top:6px">%(what)s</p>
<ul class="routes">%(routes)s</ul>
<p class="small" style="margin-top:8px">%(elig)s%(hours)s%(langs)s</p>
<p class="small muted" style="margin-top:6px">From %(src)s, checked %(when)s. <a href="../corrections/?ref=%(id)s">Report a problem</a></p>
</article>''' % {'c': h(r['country']), 'n': h(r['need']), 'meta': ''.join(meta), 'name': h(r['name']), 'prov': h(r.get('provider', '')),
                  'area': h(r.get('service_area', '')), 'what': h(r.get('what_it_offers', '')), 'routes': ''.join(route_html(c) for c in r.get('contact_routes') or []),
                  'elig': ('Who it is for: %s. ' % h(r['eligibility'])) if r.get('eligibility') and r['eligibility'] != 'not stated' else '',
                  'hours': ('Hours: %s. ' % h(r['hours'])) if r.get('hours') else '', 'langs': ('Languages: %s.' % h(langs)) if langs else '',
                  'src': ext(r['source_url'], 'the official page'), 'when': h(human_date(checked.get('human_checked_on') or checked.get('research_checked_on'))),
                  'id': h(r['id'])}


def help_page(ctx, assets):
    recs = ctx['help']
    covered = sorted({r['country'] for r in recs if r['country'] != 'GLOBAL'})
    needs = [n for n in R.NEEDS if n not in ('directory',)]
    local = ''.join(help_card(ctx, r) for r in sorted(recs, key=lambda r: (r['country'], R.NEEDS.index(r['need']), r['name'])) if r['country'] != 'GLOBAL')
    glob = ''.join(help_card(ctx, r) for r in recs if r['country'] == 'GLOBAL')
    opts = '<option value="">All countries we cover</option>' + ''.join('<option value="%s">%s</option>' % (c, h(country_name(ctx, c))) for c in covered) + \
           '<option value="other">Somewhere else</option>'
    need_opts = '<option value="">Any kind of help</option>' + ''.join('<option value="%s">%s</option>' % (n, h(R.NEED_LABEL[n])) for n in needs)
    nothing = '' if recs else '<p class="notice warn"><b>We are still checking these services.</b> Each one is checked by a team member before it appears here.</p>'
    body = head('Find local help', 'Pick a country and the kind of help you need. Your choices stay on this page: they are not saved, not added to the address, and not sent to us.',
                crumbs=(('Home', '../'), ('Find local help', '')), eyebrow='Health') + '''<div class="wrap narrow">
<div class="emergency" role="note"><p><b>In danger right now?</b> Call your local emergency number. Altiora is an education project, not an emergency or medical service, and cannot send help.</p></div>
%(nothing)s
<form class="help-pick" onsubmit="return false" aria-label="Choose what to show">
 <div class="field"><label for="hc">Country</label><select id="hc" data-help-country>%(opts)s</select></div>
 <div class="field"><label for="hn">Kind of help</label><select id="hn" data-help-need>%(need)s</select></div>
</form>
<p id="help-count" class="small muted" style="margin-top:12px" aria-live="polite"></p>
<div class="section" id="local"><h2 class="h2">Services we have checked</h2>
<p class="small muted" style="margin-top:8px">We list a service only when its own website, or a government or UN page, publishes the contact details. Coverage today: %(cov)s.</p>
<div id="help-list">%(local)s</div>
<p id="help-none" class="notice" hidden>We have not checked a service for that choice yet. The directories below cover most countries.</p></div>
<div class="section" id="directories"><h2 class="h2">Directories for everywhere</h2>
<p class="small muted" style="margin-top:8px">Run by recognised organisations. Use them when we have nothing local for you.</p>%(glob)s</div>
<div class="section"><h2 class="h3">Learning about it, not support</h2><p>Altiora&rsquo;s own pages explain health topics in plain language. They are general education, not professional advice: <a href="../programmes/#health/mental-health-wellbeing">Mental Health &amp; Psychological Wellbeing</a>, <a href="../programmes/#health/health-medical">Health &amp; Medical</a>.</p>
<p style="margin-top:10px">Know a service we should list? <a href="../corrections/">Suggest it</a>. We check it against its official page first.</p></div>
</div>''' % {'nothing': nothing, 'opts': opts, 'need': need_opts, 'cov': h(', '.join(country_name(ctx, c) for c in covered) or 'none yet'),
             'local': local, 'glob': glob or '<p class="muted">None published yet.</p>'}
    return 'help/index.html', layout(ctx, assets, 'help/', 'Find local help', body,
                                     description='Checked services and official directories by country.', scripts=['help.js'], sector='health', active='help')


# ---------------------------------------------------------------- team

def team_page(ctx, assets, asset):
    """The team page shows only the members who have sent a profile and had it approved."""
    shown = [p for p in ctx['team'] if p.get('profile')]
    cards = []
    for p in shown:
        photo = p.get('photo_small') or p.get('photo')   # the 128-pixel copy is enough for a 72-pixel circle
        pic = '<span aria-hidden="true">%s</span>' % h(p['name'][:1])
        if photo:
            root = os.path.dirname(ctx['src'])
            full = asset(os.path.join(root, p['photo'])) if p.get('photo') and p.get('photo_small') else ''
            pic = '<img src="../%s"%s alt="" width="72" height="72" loading="lazy" decoding="async">' % (
                h(asset(os.path.join(root, photo))), ' data-full="../%s"' % h(full) if full else '')
        cards.append('''<article class="member" id="%(id)s"><div class="member-top"><div class="avatar">%(pic)s</div><div><h3 dir="auto">%(name)s</h3></div></div>
%(statement)s%(bio)s%(review)s</article>''' % {
            'id': h(p['id']), 'pic': pic, 'name': h(p['name']),
            'statement': '<p class="statement" dir="auto">&ldquo;%s&rdquo;</p>' % h(p['statement']) if p.get('statement') else '',
            'bio': '<p dir="auto">%s</p>' % h(p['bio']) if p.get('bio') else '',
            'review': '<span class="badge review">Profile waiting for review</span>' if p.get('in_review') else ''})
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
    count = len(shown)
    if count == 1:
        lede = '1 scholar from around the world works on Altiora&rsquo;s four programmes.'
    elif count:
        lede = '%d scholars from around the world work on Altiora&rsquo;s four programmes.' % count
    else:
        lede = 'Scholars from around the world work on Altiora&rsquo;s four programmes.'
    body = head('The team', lede,
                crumbs=(('Home', '../'), ('Team', '')), eyebrow='Who we are') + '<div class="wrap">%s<div class="team">%s</div><p class="small muted">Personal introductions appear once each scholar has written and approved their own. We do not publish contact details for team members; use the <a href="../contact/">contact page</a>.</p></div>' % (video, ''.join(cards))
    return 'team/index.html', layout(ctx, assets, 'team/', 'Team', body, description='The scholars behind Project Altiora.', active='team')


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
        where = ('<p class="notice warn"><b>Altiora has not published a contact address yet.</b> When it does, it will appear here and in the footer. '
                 'Until then, the templates below are ready to copy.</p>')
    soc = ''
    if socials:
        soc = '<div class="section"><h2 class="h3">Find us on</h2><ul class="routes">%s</ul></div>' % ''.join(
            '<li><span class="small muted">%s</span> %s</li>' % (h(s['network']), ext(s['url'], h(s.get('handle') or s['url']))) for s in socials)
    tpl = ''.join('''<div class="section" id="%(id)s"><h2 class="h3">%(t)s</h2>
<label class="sr-only" for="t-%(id)s">Message template: %(t)s</label><textarea id="t-%(id)s" readonly rows="7">%(body)s</textarea>
<div class="btns" style="margin-top:10px"><button type="button" class="btn small no-js-hide" data-copy-from="t-%(id)s">Copy this message</button>%(mail)s</div></div>''' % {
        'id': k, 't': h(t), 'body': h(b), 'mail': '<a class="btn small" href="mailto:%s?subject=%s">Open in my email app</a>' % (h(email), h(t)) if email else ''}
        for k, t, b in TEMPLATES)
    body = head('Contact', 'Questions, partnerships, volunteering, corrections and listing suggestions.', crumbs=(('Home', '../'), ('Contact', '')),
                eyebrow='Get in touch') + '<div class="wrap narrow">%s%s<p class="small muted" style="margin-top:16px">Please do not send personal or medical details. Altiora cannot give individual advice. If you need help now, see <a href="../help/">Find local help</a>.</p>%s</div>' % (where, soc, tpl)
    return 'contact/index.html', layout(ctx, assets, 'contact/', 'Contact', body, description='How to reach Project Altiora.', scripts=['copy.js'], active='contact')


def simple(ctx, assets, mid, title, lede, prose, eyebrow=''):
    route = ctx['mods'][mid]['route']
    body = head(title, lede, crumbs=(('Home', '../'), (title, '')), eyebrow=eyebrow) + '<div class="wrap narrow prose" style="padding-bottom:40px">%s</div>' % prose
    return route + 'index.html', layout(ctx, assets, route, title, body, description=lede, active=mid)


def about_prose(ctx):
    progs = ''.join('<li><a href="../programmes/#%s">%s</a> (%s): %s</li>' % (h(k), h(a['title']), SECTOR_LABEL[a['sector']], h(a.get('promise', '')))
                    for k, a in ctx['areas'].items())
    return '''<p>Project Altiora is a youth-led project. Its purpose is equitable access to health, knowledge and opportunity for young people, wherever they live. The work sits under three foundations and is carried by four programmes:</p>
<ul>%s</ul>
<h2 class="h3">What you can use today</h2>
<ul><li><a href="../opportunities/">Find opportunities</a>: real listings from official providers, with every cost spelled out.</li>
<li><a href="../help/">Find local help</a>: services and official directories we have checked.</li></ul>
<h2 class="h3">How listings are checked</h2>
<p>Every listing comes from the provider&rsquo;s own website. We record the page we read, quote it, and note the date. A listing shows &ldquo;checked by a team member&rdquo; only after a person on the team has opened the official page and confirmed it. Anything the provider does not say stays &ldquo;not stated&rdquo;; we never guess that something is free.</p>
<p>We recheck each listing before its &ldquo;next check&rdquo; date and after its deadline. If you find a mistake, <a href="../corrections/">tell us</a>.</p>
<h2 class="h3">What Altiora is not</h2>
<p>%s</p>
<p>Altiora does not take applications or fees for anything it lists, and it is not paid to list anything.</p>''' % (progs, h(ctx['site'].get('disclaimer', '')))


def privacy_prose(ctx):
    return '''<p>This page says what the site keeps, where, and for how long. It covers this website only. The official sites we link to have their own policies.</p>
<h2 class="h3">What stays on your device</h2>
<ul><li><b>Saved and compared listings</b> in Find opportunities are kept in your browser&rsquo;s local storage on this device. They are never sent to us. Use &ldquo;Delete what this site saved&rdquo; on that page, or clear your browser&rsquo;s site data, to remove them.</li>
<li><b>Find local help</b> keeps nothing: your country and the kind of help you pick are not saved, not added to the page address, and not sent anywhere.</li>
<li>The home page remembers nothing about you.</li></ul>
<h2 class="h3">What we collect</h2>
<p>The website has no analytics, no advertising trackers and no accounts. The server that hosts it may keep standard access logs (such as IP address and the page requested) for security; we do not use them to identify visitors.</p>
<h2 class="h3">Forms</h2>
<p>Team members complete their profile through a link that the team shares only in its own group and that stops working after a set time. We keep only what the form asks for, a profile photo is resized and has its hidden details (such as location data) removed before it is stored, and nothing appears on the site until it has been reviewed. Team members can ask for their profile to be changed or removed at any time. Altiora does not publish personal contact details of team members.</p>
<p>If a public form is ever switched on, this page will say what it asks for, who can read it and how long it is kept, before it goes live.</p>
<h2 class="h3">Questions</h2><p>See the <a href="../contact/">contact page</a>.</p>'''


def accessibility_prose(ctx):
    return '''<p>We want everyone to be able to use Altiora, including people using a screen reader, a keyboard, a slow connection or an older phone.</p>
<h2 class="h3">What we do</h2>
<ul><li>Pages work without JavaScript; filters and saving need it.</li><li>Every control can be reached and used with a keyboard, and focus is always visible.</li>
<li>Text and controls meet WCAG 2.2 AA contrast, and tap targets are at least 44 pixels.</li>
<li>Motion is reduced when your device asks for less motion, and the home page shows still pictures instead of its film on a data-saving connection.</li>
<li>Videos, when we add them, have captions and a transcript, and never play sound by themselves.</li></ul>
<h2 class="h3">Known issues</h2>
<ul><li>The home page&rsquo;s climb is a long scrolling film. Keyboard users can skip it with the &ldquo;Skip the intro&rdquo; link that appears when you press Tab.</li>
<li>The site is in English only. Arabic is planned; the layout already supports right-to-left text.</li></ul>
<h2 class="h3">Tell us about a barrier</h2><p>Use the <a href="../contact/#correction">contact page</a> and say which page and what got in the way. We aim to fix barriers before other changes.</p>'''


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
        '<div class="wrap narrow"><div class="btns"><a class="btn solid" href="/">Go to the home page</a>%s</div></div>' % (
            '<a class="btn" href="/start/">Start here</a>' if on(ctx, 'start') else '')
    return '404.html', layout(ctx, assets, '', 'Page not found', body, noindex=True, prefix='/')


def sitemap(ctx, routes):
    base = ctx['site'].get('base_url', '').rstrip('/') + '/'
    urls = ''.join('<url><loc>%s%s</loc></url>' % (h(base), h(r)) for r in [''] + routes if not r.startswith('forms/'))
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">%s</urlset>\n' % urls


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
        add(simple(ctx, assets, 'about', 'About Altiora', 'A youth-led project for equitable access to health, knowledge and opportunity.', about_prose(ctx), 'About'))
    if on(ctx, 'privacy'):
        add(simple(ctx, assets, 'privacy', 'Privacy', 'What this site keeps, where, and for how long.', privacy_prose(ctx)))
    if on(ctx, 'accessibility'):
        add(simple(ctx, assets, 'accessibility', 'Accessibility', 'How we make the site work for everyone, and how to tell us when it does not.', accessibility_prose(ctx)))
    if on(ctx, 'corrections'):
        p = simple(ctx, assets, 'corrections', 'Corrections & reports', 'Tell us about an outdated listing or a mistake.', corrections_prose(ctx))
        add((p[0], p[1].replace('</main>', '</main>\n<script src="../%s" defer></script>' % assets['corrections.js'])))
    for pair in extras.pages(ctx, assets):
        add(pair)
    for pair in extra:
        add(pair)
    out.append(not_found(ctx, assets))
    out.append(('search-index.json', json.dumps({'items': search_index(ctx)}, ensure_ascii=False)))
    if not ctx['preview']:
        out.append(('sitemap.xml', sitemap(ctx, routes)))
        out.append(('robots.txt', 'User-agent: *\nDisallow: /src/\nDisallow: /content/\nSitemap: %ssitemap.xml\n' % ctx['site'].get('base_url', '/')))
    else:
        out.append(('robots.txt', 'User-agent: *\nDisallow: /\n'))
    return out
