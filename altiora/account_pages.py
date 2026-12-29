"""The member account pages: choose a password from a setup link, sign in, and edit your own profile.

Written only when the accounts module is on (content/modules.json, id "accounts"). They need the forms server
with a database; the API they use is altiora/api.py."""
from .extras import field_html, picture_editor
from .forms import NAME_MAX
from .site import admin_area_on, contact_requests_on, drafts_on, head, inbox_on, input_on, layout, on, optional_script_on, two_step_on
from .util import h

WARNING = ('Anyone can see what you switch on here, and it stays visible until you switch it off. '
           'If you are under 18, check with a parent or guardian first. Phone numbers and home addresses '
           'are never allowed.')
CONSENT = ('I agree that my name, statement, introduction, activities and what I switch on below can appear on '
           'the Project Altiora website. If I am under 18, a parent or guardian agrees too.')
CODE_FIELD = ' <div id="code-field" hidden>%s</div>\n'
TWO_STEP_NEEDED = (' <div id="two-step-needed" class="notice warn" hidden><b>Turn on two-step sign-in below.</b> Editors need it before they can use the '
                   'editors\' tools.</div>\n')
TWO_STEP_CARD = ''' <div class="form-card" style="margin-top:28px" id="two-step">
  <h2>Two-step sign-in</h2>
  <p id="two-step-state"></p>
  <div id="two-step-setup" hidden>
   <p>In your authenticator app, add an account by typing this key:</p>
   <p><code id="two-step-key" style="font-size:18px;word-break:break-all"></code></p>
   %s
   <div class="btns" style="margin-top:0"><button type="button" class="btn solid" id="two-step-confirm">Turn on</button></div>
  </div>
  <div class="btns" style="margin-top:0"><button type="button" class="btn" id="two-step-start" hidden>Set up two-step sign-in</button></div>
  <div id="two-step-msg" class="notice" role="status" hidden></div>
 </div>

'''


def text_field(name, label, kind='text', hint='', maxlength=None, rows=None, autocomplete='off', optional=False):
    fid = 'a-' + name
    star = ' <small>Optional</small>' if optional else ''
    hint_html = '<p class="small muted" id="%s-help">%s</p>' % (fid, h(hint)) if hint else ''
    desc = ' aria-describedby="%s%s-err"' % ('%s-help ' % fid if hint else '', fid)
    mx = ' maxlength="%d"' % maxlength if maxlength else ''
    if rows:
        ctl = '<textarea id="%s" name="%s" rows="%d" dir="auto"%s%s></textarea>' % (fid, name, rows, mx, desc)
    else:
        own = ' spellcheck="false" autocorrect="off"' if name in ('name', 'username') else ''
        secret = ' data-secret="%s"' % h({'repeat': 'repeated password'}.get(name, label.lower())) if kind == 'password' else ''
        ctl = '<input type="%s" id="%s" name="%s"%s%s autocomplete="%s"%s%s%s>' % (
            kind, fid, name, mx, desc, autocomplete, ' dir="auto"' if kind in ('text', 'password') else '', own, secret)
    return '<div class="field" data-field="%s"><label for="%s">%s%s</label>%s%s<p class="field-error" id="%s-err" data-error-for="%s" hidden></p></div>' % (
        name, fid, h(label), star, hint_html, ctl, fid, name)


def setup_page(ctx, assets):
    route = 'account/setup/'
    body = head('Choose your password', 'Your setup link works once. After this you sign in with your username and this password.',
                crumbs=(('Home', '../../'), ('Your account', '../'), ('Choose your password', '')), eyebrow='Your account') + '''
<div class="wrap narrow">
<div id="state" class="notice" role="status">Checking your link&hellip;</div>
<noscript><p class="notice warn">This page needs JavaScript.</p></noscript>
<form id="setup" class="form-card" novalidate hidden>
 <div id="summary" class="notice bad" tabindex="-1" hidden></div>
 <p>Your username is <b id="username"></b>.</p>
 %s
 %s
 <p class="small muted">By setting your password you agree to the <a href="../../terms/">terms</a>. The <a href="../../privacy/">privacy policy</a> says what we keep about members.</p>
 <div class="btns" style="margin-top:0"><button type="submit" class="btn solid">Set my password</button></div>
</form>
<div id="done" class="notice ok" tabindex="-1" hidden>Your password is set. <a href="../">Sign in now</a>.</div>
</div>''' % (text_field('password', 'New password', 'password', 'At least 12 characters. A short sentence you will remember works well.',
                        200, autocomplete='new-password'),
             text_field('repeat', 'The same password again', 'password', '', 200, autocomplete='new-password'))
    return route + 'index.html', layout(ctx, assets, route, 'Choose your password', body, scripts=['desk.js', 'account.js'],
                                         data={'page': 'setup', 'root': '../../api/', 'api': '../../api/account/'}, noindex=True)


def account_page(ctx, assets):
    route = 'account/'
    activities = ''.join(
        '<input type="text" name="activity" aria-label="Activity %d" maxlength="80" dir="auto" autocomplete="off">' % (i + 1) for i in range(8))
    links = ''.join(
        '<div class="link-row"><input type="url" name="link" aria-label="Link %d" placeholder="https://" autocomplete="off">'
        '<label class="check"><input type="checkbox" name="link_show"> <span>Show<span class="sr-only"> link %d</span></span></label></div>' % (i + 1, i + 1) for i in range(4))
    body = head('Your account', 'Sign in to change your profile on the team page.',
                crumbs=(('Home', '../'), ('Your account', '')), eyebrow='Members') + '''
<div class="wrap narrow">
<div id="state" class="notice" role="status" hidden></div>
<noscript><p class="notice warn">This page needs JavaScript.</p></noscript>

<form id="signin" class="form-card" novalidate hidden>
 <div id="signin-summary" class="notice bad" tabindex="-1" hidden></div>
 %(user)s
 %(pw)s
%(code)s <div class="btns" style="margin-top:0"><button type="submit" class="btn solid">Sign in</button></div>
 <p class="small muted">No password yet, or forgot it? Ask the team for a setup link. It works once.</p>
 <p class="small muted">Signing in stores one cookie, which keeps you signed in for up to 30 days and tracks nothing. <a href="../cookies/">About cookies</a></p>
</form>

<div id="me" hidden>
%(needed)s <div id="to-do" class="notice" style="margin-bottom:28px" hidden></div>
 <section id="card" class="form-card" aria-labelledby="card-h" style="margin-bottom:28px"><h2 id="card-h">Your card</h2><div id="card-state"></div></section>
 <form id="profile" class="form-card" novalidate>
  <h2>Your profile</h2>
  <div id="profile-summary" class="notice bad" tabindex="-1" hidden></div>
  %(name)s
  %(statement)s
  %(bio)s
  <fieldset class="field" data-field="activities"><legend>Activities <small>Optional</small></legend>
   <p class="small muted">Up to 8, one per box: clubs, projects, sports, anything you do.</p>
   <div class="activity-list">%(activities)s</div>
   <p class="field-error" data-error-for="activities" hidden></p></fieldset>
  <fieldset class="field" data-field="contact"><legend>Contact <small>Optional, off until you switch it on</small></legend>
   <p class="notice warn small">%(warning)s</p>
   %(email)s
   <label class="check"><input type="checkbox" name="email_mine"> This is my own email address.</label>
   <label class="check"><input type="checkbox" name="email_show"> Show my email. Visitors see it only when they press Show email.</label>
   <p class="small muted" style="margin-top:10px">Links to LinkedIn, GitHub, Instagram or your own website (https only). A website link is checked by an editor first.</p>
   %(links)s
   <p class="field-error" data-error-for="links" hidden></p></fieldset>
  <div class="field" data-field="consent" id="consent-field" hidden><label class="check"><input type="checkbox" name="consent"> %(consent)s</label>
   <p class="field-error" data-error-for="consent" hidden></p></div>
  <p class="small muted">Your words go live as soon as you save, unless a check asks an editor to look first. Anyone can read them, so leave out your age, health and anything you would not tell a stranger. <a href="../privacy/#under-18">If you are under 18</a></p>
  <div class="btns" style="margin-top:0"><button type="submit" class="btn solid">Save my profile</button></div>
  <div id="profile-done" class="notice ok" tabindex="-1" hidden></div>
 </form>

 <form id="picture" class="form-card" novalidate style="margin-top:28px">
  <h2>Your picture</h2>
  %(picture)s
  <p class="small muted">An editor looks at every new picture before it appears. Your current picture stays until then.</p>
  <div class="btns" style="margin-top:0"><button type="submit" class="btn solid">Send my new picture</button></div>
  <div id="picture-done" class="notice" role="status" tabindex="-1" hidden></div>
 </form>

 <form id="password" class="form-card" novalidate style="margin-top:28px">
  <h2>Password</h2>
  <div id="password-summary" class="notice bad" tabindex="-1" hidden></div>
  %(current)s
  %(new)s
  <div class="btns" style="margin-top:0"><button type="submit" class="btn">Change password</button></div>
  <div id="password-done" class="notice ok" tabindex="-1" hidden></div>
 </form>

%(two_step)s %(more)s
 <div class="btns"><a class="btn" href="listings/">Listings</a>%(inbox)s<a class="btn" href="editor/" id="editor-link" hidden>Editors' queue</a>%(admin)s<button type="button" class="btn" id="sign-out">Sign out</button></div>
</div>
</div>''' % {
        'more': numbers_card(ctx) + contact_card(ctx),
        'admin': '<a class="btn" href="admin/" id="admin-link" hidden>Admin area</a>' if admin_area_on(ctx) else '',
        'inbox': '<a class="btn" href="inbox/" id="inbox-link">Inbox <span class="badge review" id="unread" hidden></span></a>' if inbox_on(ctx) else '',
        'user': text_field('username', 'Username', autocomplete='username'),
        'pw': text_field('password', 'Password', 'password', '', 200, autocomplete='current-password'),
        'code': CODE_FIELD % text_field('code', 'Six-digit code from your authenticator app', 'text', '', 6, autocomplete='one-time-code') if two_step_on(ctx) else '',
        'needed': TWO_STEP_NEEDED if two_step_on(ctx) else '',
        'two_step': TWO_STEP_CARD % text_field('totp', 'The six-digit code your app shows now', 'text', '', 6, autocomplete='one-time-code') if two_step_on(ctx) else '',
        'name': text_field('name', 'Name to show', maxlength=NAME_MAX),
        'statement': text_field('statement', 'Your statement', hint='One or two sentences on why this work matters to you.',
                                maxlength=280, rows=3),
        'bio': text_field('bio', 'A short introduction', hint='Leave out your school, city and age if you prefer.',
                          maxlength=600, rows=5, optional=True),
        'activities': activities, 'warning': h(WARNING), 'consent': h(CONSENT), 'links': links,
        'email': text_field('email', 'Email address', 'email', '', 200, autocomplete='email', optional=True),
        'current': text_field('current', 'Current password', 'password', '', 200, autocomplete='current-password'),
        'new': text_field('new', 'New password', 'password', 'At least 12 characters.', 200, autocomplete='new-password'),
        'picture': field_html({'name': 'photo', 'type': 'image', 'label': 'New picture', 'required': False,
                               'help': 'A clear picture of you, or anything that represents you. Location and camera details are removed.'}),
    }
    return route + 'index.html', layout(ctx, assets, route, 'Your account', body, scripts=['desk.js', 'account.js', 'avatar.js'] + more_script(ctx), head_extra=extra_css(assets, 1),
                                         data={'page': 'account', 'root': '../api/', 'api': '../api/account/'}, noindex=True)


def more_script(ctx):
    return ['account-more.js'] if optional_script_on(ctx, 'account-more.js') else []


def numbers_card(ctx):
    if not on(ctx, 'analytics'):
        return ''
    return '''<section class="form-card" style="margin-top:28px" id="numbers" aria-labelledby="numbers-h">
  <h2 id="numbers-h">Your numbers</h2>
  <p class="small muted">Counts only: how often your card was opened on the team page, and how your listings were used, week by week. Visits by you and by editors are not counted. Nobody can see who the visitors were, and neither can we.</p>
  <div id="numbers-box"><p class="muted">Loading&hellip;</p></div>
 </section>'''


def contact_policy(ctx):
    m = ctx['mods'].get('contact-requests') or {}
    pol = dict({'screening': 'editors-first'}, **(m.get('policy') or {}))
    return pol


def contact_card(ctx):
    if not contact_requests_on(ctx):
        return ''
    pol = contact_policy(ctx)
    how = ('An editor reads each request first and passes it on to your inbox.' if pol['screening'] == 'editors-first'
           else 'Requests reach your inbox straight away; an editor reads any that look unsafe first.')
    consent = ('<label class="check" id="c-consent-field"><input type="checkbox" name="consent"> I consent to visitors asking to contact me through this site.</label>'
               '<p class="field-error" data-error-for="consent" hidden></p>')
    return '''<form class="form-card" style="margin-top:28px" id="contact-settings" novalidate>
  <h2>Contact requests</h2>
  <p>When this is on, visitors see an Ask to contact button on your card on the team page. They write a short message and give an email address you can reply to. %(how)s Your own email address is never shown to them, and you decide whether to reply.</p>
  <div id="contact-summary" class="notice bad" tabindex="-1" hidden></div>
  <label class="check"><input type="checkbox" name="requests"> Let visitors ask to contact me.</label>
  %(consent)s
  <div class="btns" style="margin-top:0"><button type="submit" class="btn solid">Save</button></div>
  <div id="contact-done" class="notice ok" role="status" tabindex="-1" hidden></div>
 </form>''' % {'how': h(how), 'consent': consent}


def inbox_page(ctx, assets):
    route = 'account/inbox/'
    body = head('Inbox', 'News about your profile, your picture and your listings, and contact requests passed on to you.',
                crumbs=(('Home', '../../'), ('Your account', '../'), ('Inbox', '')), eyebrow='Members') + '''
<div class="wrap narrow">
<div id="state" class="notice" role="status">Loading&hellip;</div>
<noscript><p class="notice warn">This page needs JavaScript.</p></noscript>
<div id="inbox" hidden>
 <p id="inbox-count" class="small muted" role="status"></p>
 <div id="items" class="listing-rows"></div>
 <div class="btns"><a class="btn" href="../">Back to your account</a></div>
</div>
<div id="msg" class="notice" role="status" hidden></div>
</div>'''
    return route + 'index.html', layout(ctx, assets, route, 'Inbox', body, scripts=['desk.js', 'account-more.js'],
                                         data={'page': 'inbox', 'api': '../../api/'}, noindex=True)


def select(name, label, options, hint=''):
    fid = 'l-' + name.replace('.', '-')
    opts = ''.join('<option value="%s">%s</option>' % (h(v), h(t)) for v, t in options)
    return '<div class="field" data-field="%s"><label for="%s">%s</label>%s<select id="%s" name="%s">%s</select></div>' % (
        h(name), fid, h(label), '<p class="small muted">%s</p>' % h(hint) if hint else '', fid, h(name), opts)


def lfield(name, label, kind='text', hint='', optional=False, rows=None, maxlength=None):
    fid = 'l-' + name.replace('.', '-')
    star = ' <small>Optional</small>' if optional else ''
    mx = ' maxlength="%d"' % maxlength if maxlength else ''
    ctl = ('<textarea id="%s" name="%s" rows="%d" dir="auto"%s></textarea>' % (fid, h(name), rows, mx) if rows else
           '<input type="%s" id="%s" name="%s" autocomplete="off"%s%s>' % (
               'text' if kind == 'number' else kind, fid, h(name), mx, {'text': ' dir="auto"', 'number': ' inputmode="numeric"'}.get(kind, '')))
    return '<div class="field" data-field="%s"><label for="%s">%s%s</label>%s%s</div>' % (
        h(name), fid, h(label), star, '<p class="small muted">%s</p>' % h(hint) if hint else '', ctl)


def listings_page(ctx, assets):
    from . import records as R
    route = 'account/listings/'
    from .listing_fields import COST, NEED
    more = on(ctx, 'student-costs')
    costs = ''.join(select('costs.%s' % k, R.COST_LABEL[k], NEED if k in R.NEEDED else COST) for k in R.COST_KEYS + (R.MORE_COSTS if more else []))
    if more:
        costs += lfield('payment', R.PAYMENT_LABEL, hint='In the words of the provider\u2019s page, for example card or bank transfer.', optional=True, maxlength=160)
    evidence = ''.join(
        '<div class="evidence-row">%s%s%s</div>' % (
            lfield('ev%d.fact' % i, 'What it proves', hint='For example: deadline, cost, who can apply' if i == 0 else '', optional=i > 0),
            lfield('ev%d.quote' % i, 'Exact words from the page', rows=2, optional=i > 0, maxlength=500),
            lfield('ev%d.url' % i, 'Page address (https://)', 'url', optional=i > 0)) for i in range(4))
    who = [('any', 'Anyone'), ('list', 'Only some countries'), ('unknown', 'Not stated on the page')]
    parts = {
        'fields': lfield('title', 'Title', maxlength=160) + lfield('summary', 'Summary', rows=3, maxlength=400,
                                                                     hint='One or two sentences: what it is, who it is for, what it costs.') +
                  select('type', 'Kind', [(t, R.TYPE_LABEL[t]) for t in R.OPP_TYPES]) +
                  lfield('provider.name', 'Provider') + lfield('provider.url', 'Provider\'s website', 'url', optional=True) +
                  lfield('apply_url', 'Where to apply (https://)', 'url') + lfield('source_url', 'The page you checked (https://)', 'url') +
                  select('format', 'Format', [('online', 'Online'), ('in-person', 'In person'), ('hybrid', 'Both')]) +
                  lfield('location.countries', 'Where it takes place', hint='Country codes, for example US, EG. Leave empty for online.', optional=True),
        'who': lfield('audience.age_min', 'Youngest age', 'number', optional=True) + lfield('audience.age_max', 'Oldest age', 'number', optional=True) +
               select('residence.mode', 'Where applicants may live', who) +
               lfield('residence.countries', 'Those countries', hint='Country codes, for example EG, QA, MA.', optional=True) +
               select('nationality.mode', 'Nationality', who) + lfield('nationality.countries', 'Those nationalities', optional=True),
        'dates': select('deadline_kind', 'Deadline', [('date', 'A date'), ('rolling', 'Open all year'), ('none', 'Not announced yet')]) +
                 lfield('deadline.date', 'Deadline date', 'date', optional=True) + lfield('deadline.time', 'Time', 'time', optional=True) +
                 lfield('deadline.tz', 'Time zone the provider states', hint='For example Europe/London, America/New_York, Africa/Cairo.', optional=True),
        'costs': costs,
        'money': select('funding.type', 'Funding', [('unknown', 'Not stated'), ('none', 'None'), ('partial', 'Some'), ('full', 'Full')]) +
                 select('fee_waiver.available', 'Application fee waiver', [('unknown', 'Not stated'), ('not-applicable', 'No fee to waive'),
                                                                           ('yes', 'Yes'), ('conditional', 'Sometimes'), ('no', 'No')]),
        'evidence': evidence}
    if drafts_on(ctx):
        body = drafts_listings_body(parts)
    else:
        body = head('Listings', 'Add opportunities you found, check your own, and verify the ones waiting for a member.',
                    crumbs=(('Home', '../../'), ('Your account', '../'), ('Listings', '')), eyebrow='Members') + '''
<div class="wrap narrow">
<div id="state" class="notice" role="status">Loading&hellip;</div>
<noscript><p class="notice warn">This page needs JavaScript.</p></noscript>
<div id="lists" hidden>
 <h2>Your listings</h2><div id="mine" class="listing-rows"></div>
 <h2 style="margin-top:28px">Waiting for a member to verify</h2>
 <p class="small muted">Open the provider's own page. If it says what the listing says, verify it and it goes live.</p>
 <div id="queue" class="listing-rows"></div>
 <div class="btns"><button type="button" class="btn solid" id="add">Add a listing</button></div>
</div>
<form id="listing" class="form-card" novalidate hidden style="margin-top:28px">
 <h2 id="listing-title">Add a listing</h2>
 <div id="listing-summary" class="notice bad" tabindex="-1" hidden></div>
 <p class="small muted">Write only what the provider's own page says. If the page does not say something, choose "Not stated on the page"; never guess that something is free.</p>
 %(fields)s
 <h3>Who can apply</h3>
 %(who)s
 <h3>Dates</h3>
 %(dates)s
 <h3>Costs and money</h3>
 %(costs)s
 %(money)s
 <h3>Evidence</h3>
 <p class="small muted">Copy the exact words from the provider's page for the deadline, the costs and who can apply. At least one is needed.</p>
 %(evidence)s
 %(as_shown)s
 <div class="btns" style="margin-top:0" id="send-row"><button type="submit" class="btn solid">Save</button><button type="button" class="btn" id="cancel">Close</button></div>
</form>
<div id="done" class="notice ok" role="status" tabindex="-1" hidden></div>
</div>''' % dict(parts, as_shown=AS_SHOWN)
    return route + 'index.html', layout(ctx, assets, route, 'Listings', body, scripts=['desk.js', 'listing-tools.js', 'account-listings.js'],
                                         head_extra=extra_css(assets, 2),
                                         data={'api': '../../api/', 'opp_types': R.TYPE_LABEL, 'drafts': drafts_on(ctx)}, noindex=True)


def listing_page(ctx, assets):
    route = 'account/listings/edit/'
    body = head('A listing', 'The listing as visitors see it. Check it against the provider\u2019s own page, and change what is wrong where it stands.',
                crumbs=(('Home', '../../../'), ('Your account', '../../'), ('Listings', '../'), ('A listing', '')), eyebrow='Members') + '''
<div class="wrap">
<div id="state" class="notice" role="status">Loading&hellip;</div>
<noscript><p class="notice warn">This page needs JavaScript.</p></noscript>
<div id="desk" hidden>
 <div id="bar" class="desk-bar"></div>
 <p id="provider"></p>
 <section class="listing-page" id="view" aria-label="The listing as visitors see it"></section>
 <section class="form-card" id="hidden-part" aria-labelledby="hidden-h" hidden>
  <h2 id="hidden-h">Not shown on the site</h2>
  <div id="hidden-fields" class="field-group"></div>
 </section>
 <section class="form-card" id="save-box" aria-labelledby="save-h">
  <h2 id="save-h">Save</h2>
  <div id="save-notes"></div>
  <div id="tick-box"><label class="check"><input type="checkbox" id="tick"> I opened the provider's own page today, and it says what this listing says. Publish it.</label></div>
  <p id="what-happens" class="notice" role="status"></p>
  <div class="btns" style="margin-top:0"><button type="button" class="btn solid" id="save">Save</button><button type="button" class="btn" id="close">Close</button></div>
  <div id="msg" class="notice" role="status" tabindex="-1" hidden></div>
 </section>
</div>
</div>'''
    return route + 'index.html', layout(ctx, assets, route, 'A listing', body, scripts=['desk.js', 'listing-tools.js', 'listing-editor.js'],
                                         head_extra=extra_css(assets, 3), data={'root': '../../../api/'}, noindex=True)


def extra_css(assets, depth):
    return '<link rel="stylesheet" href="%s%s">\n' % ('../' * depth, assets['account-extra.css'])


AS_SHOWN = '''<div><div class="btns" style="margin-top:0"><button type="button" class="btn" id="show-it">See it as it will appear</button></div>
 <p class="small muted" style="margin-top:8px">To publish it yourself, look at it as it will appear, compare it with the provider's own page, and tick the box under it. Without the tick it waits until any member verifies it.</p></div>
 <div id="as-shown" hidden>
  <h3 id="as-shown-h" tabindex="-1">As it will appear on the site</h3>
  <div id="as-shown-view" class="listing-page"></div>
  <div id="as-shown-notes" class="field-group"></div>
  <div id="verify-box"><label class="check"><input type="checkbox" name="verify"> I opened the provider's own page today, and it says what this listing says. Publish it.</label></div>
 </div>'''
SECTION_TITLES = [('what', 'What it is'), ('who', 'Who can apply'), ('dates', 'Dates'), ('costs', 'Costs and money'), ('evidence', 'Evidence')]


def drafts_listings_body(parts):
    blocks = {'what': parts['fields'], 'who': parts['who'], 'dates': parts['dates'], 'costs': parts['costs'] + parts['money'],
              'evidence': '<p class="small muted">Copy the exact words from the provider\'s page for the deadline, the costs and who can '
                          'apply. At least one is needed.</p>' + parts['evidence']}
    nav = ''.join('<li><a href="#sec-%s">%s</a> <span class="small muted" data-status-for="%s"></span></li>' % (k, h(t), k)
                  for k, t in SECTION_TITLES)
    sections = ''.join('<fieldset class="section-block" id="sec-%s" data-section="%s"><legend><span class="h3">%s</span></legend>'
                       '<p class="small" data-section-status="%s" aria-live="polite"></p>%s</fieldset>' % (k, k, h(t), k, blocks[k])
                       for k, t in SECTION_TITLES)
    return head('Listings', 'Start a listing from the provider\'s page, finish it in any order, and see what needs you.',
                crumbs=(('Home', '../../'), ('Your account', '../'), ('Listings', '')), eyebrow='Members') + '''
<div class="wrap narrow">
<div id="state" class="notice" role="status">Loading&hellip;</div>
<noscript><p class="notice warn">This page needs JavaScript.</p></noscript>
<div id="lists" hidden>
 <form id="start" class="form-card" novalidate>
  <h2>Start a listing</h2>
  <div id="start-summary" class="notice bad" tabindex="-1" hidden></div>
  <div class="field" data-field="address"><label for="s-address">The provider's page address</label>
   <p class="small muted" id="s-address-help">Paste the address of the page that describes the opportunity. It becomes the page you checked and the place to apply; change either later. Nothing is fetched from it.</p>
   <input type="url" id="s-address" name="address" placeholder="https://" autocomplete="off" aria-describedby="s-address-help s-address-err">
   <p class="field-error" id="s-address-err" data-error-for="address" hidden></p></div>
  <div class="btns" style="margin-top:0"><button type="submit" class="btn solid">Start</button></div>
 </form>
 <h2 style="margin-top:28px">Needs you</h2>
 <div id="left-part" hidden><h3>On the list, but missing from the site</h3>
 <p class="small muted">These are published, but the site had to leave them, or a part of them, out. Open each one and put right what it names.</p>
 <div id="left" class="listing-rows"></div></div>
 <div id="taken-part" hidden><h3>Your listings the daily check took off the site</h3>
 <p class="small muted">Their deadline passed, or nobody checked them for 90 days. Read each one against the provider's page to put it back.</p>
 <div id="taken" class="listing-rows"></div></div>
 <h3>Your drafts</h3><div id="drafts" class="listing-rows"></div>
 <h3>Waiting for a member to verify</h3>
 <p class="small muted">Open the provider's own page. If it says what the listing says, verify it and it goes live.</p>
 <div id="queue" class="listing-rows"></div>
 <h3>90-day checks due</h3>
 <p class="small muted">These are on the site now. Read each one against the provider's page and verify it again before its date, or it comes off the site.</p>
 <div id="checks" class="listing-rows"></div>
 <h3>Deadlines in the next 14 days</h3><div id="deadlines" class="listing-rows"></div>
 <h2 style="margin-top:28px">Your listings</h2><div id="mine" class="listing-rows"></div>
</div>
<form id="listing" class="form-card" novalidate hidden style="margin-top:28px">
 <h2 id="listing-title" tabindex="-1">Add a listing</h2>
 <div id="listing-summary" class="notice bad" tabindex="-1" hidden></div>
 <p class="small muted">Write only what the provider's own page says. If the page does not say something, choose "Not stated on the page"; never guess that something is free. Do the sections in any order: each change is saved as a draft, and you can come back to it later.</p>
 <nav aria-label="Sections"><ol class="section-nav">%(nav)s</ol></nav>
 %(sections)s
 <p id="autosave" class="small muted" role="status"></p>
 %(as_shown)s
 <div class="btns" style="margin-top:0" id="send-row"><button type="submit" class="btn solid" id="send">Send the listing</button><button type="button" class="btn" id="save-draft">Save the draft</button><button type="button" class="btn" id="cancel">Close</button></div>
</form>
<div id="done" class="notice ok" role="status" tabindex="-1" hidden></div>
</div>''' % {'nav': nav, 'sections': sections, 'as_shown': AS_SHOWN}


def picture_template():
    return '''
<template id="picture-editor"><div class="avatar-editor" data-avatar="review">
%s <p class="small" data-status aria-live="polite"></p>
</div></template>''' % picture_editor('review', zoom=2, buttons='<button type="button" class="btn small" data-reset>Back to the sent picture</button>')


def editor_page(ctx, assets):
    route = 'account/editor/'
    body = head("Editors' queue", 'Waiting profile changes and pictures, and listings that wait for a check.',
                crumbs=(('Home', '../../'), ('Your account', '../'), ("Editors' queue", '')), eyebrow='Editors') + '''
<div class="wrap narrow">
<div id="state" class="notice" role="status">Loading&hellip;</div>
<noscript><p class="notice warn">This page needs JavaScript.</p></noscript>
<div id="queue" hidden>
 <section id="reports-part" aria-labelledby="reports-h" style="margin-bottom:28px" hidden><h2 id="reports-h">Reports</h2><div id="reports" class="listing-rows"></div></section>
 <h2>Profile changes and pictures waiting</h2><div id="profiles" class="listing-rows"></div>
 <h2 style="margin-top:28px" id="listings-h">Listings waiting</h2>
 <p class="small muted">Read each listing as it will appear and compare it with the provider's own page. If they agree, tick the box and verify it, and it goes live. Archive takes a listing off this list; you can bring it back from Archived listings. Listings an editor took off the site are under All listings in the admin area.</p>
 <div id="listings-msg" role="status"></div>
 <div id="listings" class="listing-rows"></div>
 <h2 style="margin-top:28px" id="archived-h">Archived listings</h2>
 <p class="small muted">Off the site and off the waiting list. A listing you bring back, or an earlier version of it, waits for a member to verify it before it goes live.</p>
 <div id="archived" class="listing-rows"></div>%(contacts)s
 <h2 style="margin-top:28px" id="card-h">A member's card</h2>
 <p class="small muted">Correct a member's words, remove their picture, hide a part of the card, or bring earlier words back. The member sees each change on their account page.</p>
 <form id="member-pick" class="form-card" novalidate>
  <div class="field"><label for="e-member">Member</label><select id="e-member" name="member"></select></div>
  <div class="btns" style="margin-top:0"><button type="submit" class="btn">Open the card</button></div>
 </form>
 <div id="card-desk" hidden></div>
</div>
<div id="msg" class="notice" role="status" hidden></div>
%(admin)s</div>''' % {'admin': '<div class="btns"><a class="btn" href="../admin/">Admin area</a></div>' if admin_area_on(ctx) else '', 'contacts': '''
 <h2 style="margin-top:28px">Contact requests waiting</h2>
 <p class="small muted">Pass a request on only if it is safe and polite. The member sees the sender's name and message, and their reply address when they ask for it.</p>
 <div id="contacts" class="listing-rows"></div>''' if contact_requests_on(ctx) else ''}
    return route + 'index.html', layout(ctx, assets, route, "Editors' queue", body + picture_template(), scripts=['desk.js', 'listing-tools.js', 'picture-desk.js', 'member-desk.js', 'account-editor.js'] + more_script(ctx),
                                         head_extra=extra_css(assets, 2), data={'api': '../../api/', 'contact_requests': contact_requests_on(ctx), 'picture_tool': '../../' + assets['avatar.js']}, noindex=True)


def admin_page(ctx, assets):
    from . import tables as X
    route = 'account/admin/'
    progs = ''.join('<label class="check"><input type="checkbox" name="programme" value="%s"> %s</label>' % (
        h(k), h(a.get('title') or k)) for k, a in sorted(ctx['areas'].items()))
    sections = [('members', 'Members'), ('team', 'Team page'), ('answers', 'Waiting answers'), ('listings', 'All listings')]
    if input_on(ctx):
        sections.append(('input', 'Input'))
    if on(ctx, 'analytics'):
        sections.append(('stats', 'Site statistics'))
    sections.append(('files', 'Listing files'))
    sections += [('settings', 'Site settings'), ('site', 'Site'), ('audit', 'Audit log')]
    tabs = ''.join('<a class="btn small" href="#%s">%s</a>' % (k, h(t)) for k, t in sections)
    input_html = '''
 <section id="input" class="admin-section" aria-labelledby="input-h" hidden>
  <h2 id="input-h">Input</h2>
  <p>Bring opportunities or members in from a table. You see every row and its problems before anything is saved. Opportunities are saved waiting for a member to verify them, never published. Members wait for an admin to approve them; no account or link is made until then.</p>
  <p>An admin can also correct listings that are already here: write each listing's id in the Id column and only the cells to change. You see what each row changes, old beside new, before anything is saved. All listings shows a listing's id when you open it.</p>
  <p class="small muted">Limits: one file of at most %(mb)d MB and %(rows)d rows, in .xlsx, .csv, .ods or .docx (the first sheet, or the first table in a document). Only the values typed into cells are read: formulas, macros, pictures and links in the file are never run or opened. The file is not kept after the import.</p>
  <form id="input-form" class="form-card" novalidate>
   <div id="input-summary" class="notice bad" tabindex="-1" hidden></div>
   <fieldset class="field"><legend>What the file holds</legend>
    <label class="check"><input type="radio" name="kind" value="opportunities" checked> Opportunities</label>
    <label class="check"><input type="radio" name="kind" value="members"> Members</label>
   </fieldset>
   <p class="small">Templates: <a href="opportunities-template.csv" download>opportunities (CSV)</a> and <a href="members-template.csv" download>members (CSV)</a>. Open them in any spreadsheet app, fill one row per item and keep the first row.</p>
   <div class="field"><label for="i-file">File</label><input type="file" id="i-file" name="file" accept=".xlsx,.csv,.ods,.docx"></div>
   <div class="field" id="google-field" hidden><label for="i-google">Or a Google Sheets or Google Docs link <small>Admins only</small></label>
    <p class="small muted" id="i-google-help">The file must be shared as "anyone with the link". The server fetches it from Google once and keeps nothing.</p>
    <input type="url" id="i-google" name="google" aria-describedby="i-google-help" placeholder="https://docs.google.com/" autocomplete="off"></div>
   <div class="btns" style="margin-top:0"><button type="submit" class="btn solid">Read the file</button></div>
  </form>
  <div id="input-preview" hidden></div>
 </section>''' % {'mb': X.MAX_BYTES // 1_000_000, 'rows': X.MAX_ROWS} if input_on(ctx) else ''
    stats_html = '''
 <section id="stats" class="admin-section" aria-labelledby="stats-h" hidden>
  <h2 id="stats-h">Site statistics</h2>
  <div class="btns" style="margin-top:0"><button type="button" class="btn small" id="stats-csv">Download daily totals (CSV)</button></div>
  <div id="stats-box"></div>
 </section>''' if on(ctx, 'analytics') else ''
    body = head('Admin area', 'Members, accounts, waiting answers and imports, for editors and admins%s.' % (' with two-step sign-in' if two_step_on(ctx) else ''),
                crumbs=(('Home', '../../'), ('Your account', '../'), ('Admin area', '')), eyebrow='Editors and admins') + '''
<div class="wrap">
<div id="state" class="notice" role="status">Loading&hellip;</div>
<noscript><p class="notice warn">This page needs JavaScript.</p></noscript>
<div id="area" hidden>
 <nav class="admin-tabs btns" aria-label="Admin area">%(tabs)s<a class="btn small" href="../editor/">Editors' queue</a></nav>
 <div id="site-stopped" class="notice bad" role="alert" hidden></div>
 <div id="site-left-out" class="notice warn" role="status" hidden></div>
 <div id="msg" class="notice" role="status" tabindex="-1" hidden></div>

 <section id="members" class="admin-section" aria-labelledby="members-h">
  <h2 id="members-h">Members</h2>
  <form id="add-member" class="form-card" novalidate hidden>
   <h3>Add a member</h3>
   <p class="small muted">Makes their card, their account and a setup link in one step. The card stays off the team page until they write their profile. The link is shown once and never stored: send it to them privately, never in the group chat.</p>
   <div id="add-summary" class="notice bad" tabindex="-1" hidden></div>
   <div class="field" data-field="name"><label for="m-name">Name to show</label><input type="text" id="m-name" name="name" maxlength="200" dir="auto" autocomplete="off" spellcheck="false" autocorrect="off" aria-describedby="m-name-err"><p class="field-error" id="m-name-err" data-error-for="name" hidden></p></div>
   <div class="field" data-field="username"><label for="m-username">Username</label>
    <p class="small muted" id="m-username-help">They sign in with it, and it shows in the address of their card on the Team page. It cannot be changed later. Small letters a to z, numbers and hyphens.</p>
    <input type="text" id="m-username" name="username" maxlength="30" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="m-username-help m-username-hint m-username-err">
    <p class="small muted" id="m-username-hint" role="status"></p><p class="field-error" id="m-username-err" data-error-for="username" hidden></p></div>
   <fieldset class="field" data-field="programmes"><legend>Programmes <small>Optional</small></legend>%(progs)s<p class="field-error" data-error-for="programmes" hidden></p></fieldset>
   <div class="field"><label for="m-role">Role</label><select id="m-role" name="role"><option value="member">Member</option><option value="editor">Editor</option><option value="admin">Admin</option></select></div>
   <div class="btns" style="margin-top:0"><button type="submit" class="btn solid">Add member</button></div>
  </form>
  <div id="new-link" class="notice ok" tabindex="-1" hidden></div>
  <div id="pending-box" hidden><h3>Members waiting from an import</h3><p class="small muted">Edit a row first if a name or a programme is wrong. Approve makes the card, the account and a setup link, as Add a member does. You can check the username first.</p><div id="approve-all" class="btns" style="margin-top:0" hidden><button type="button" class="btn small solid">Approve all of them</button></div><div id="pending" class="listing-rows"></div></div>
  <h3>Roster</h3>
  <p class="small muted">Every member card and every account, whether it has %(has)s, and what comes next. Edit the card corrects a member's words, removes a picture, hides a part or brings earlier words back. The member sees each change on their account page. For admins, Account shows the setup link, the role and every change to the account.</p>
  <div id="everyone" hidden></div>
  <div class="table-wrap"><table class="compare roster" id="roster"><caption class="sr-only">Every card and its next step</caption></table></div>
  <div id="card-desk" hidden></div>
  <div id="account-desk" hidden></div>
  <form id="prog-form" class="form-card" novalidate hidden>
   <h3 id="prog-title">Programmes</h3>
   <p class="small muted">The programme pages list a member under each programme here once their profile is published.</p>
   <div id="prog-rows" class="listing-rows"></div>
   <div class="btns" style="margin-top:0"><button type="button" class="btn small" id="prog-add">Add a programme</button></div>
   <div class="btns" style="margin-top:0"><button type="submit" class="btn solid">Save programmes</button><button type="button" class="btn" id="prog-cancel">Cancel</button></div>
  </form>
 </section>

 <section id="team" class="admin-section" aria-labelledby="team-h" hidden>
  <h2 id="team-h">Team page</h2>
  <p>Everyone with a published profile is on the Team page and at the bottom of the home page. Give each person a number, 1 comes first, or leave them out. Say who is the founder, an Executive or a Head. Then save. New profiles join at the end.</p>
  <p class="small muted">The Team page shows the founder first, then the Executives, the Heads, and everyone else under the programmes they work in. An Executive who is also a Head stands in both groups, and someone in two programmes stands under both. People without a programme stand under Team members. The numbers set the order inside each group, and the home page shows each person once.</p>
  <p class="small muted">Founder, Executive and Head only say where someone stands on the Team page. They give nobody any rights on this site.</p>
  <p class="small muted">Two profiles with the same name count as one person, so only one of them is shown. If they are two people, press Show on the other one.</p>
  <form id="team-form" class="form-card" hidden>
   <p id="team-no-programme" class="notice warn small" hidden></p>
   <div class="field"><label for="team-founder">Founder</label><select id="team-founder"></select></div>
   <ol id="team-shown" class="team-list"></ol>
   <div id="team-out-box"><h3>Not shown</h3><ul id="team-out" class="team-list"></ul></div>
   <div class="btns" style="margin-top:0"><button type="submit" class="btn solid">Save the team page</button></div>
   <p id="team-note" class="small" role="status"></p>
  </form>
 </section>

 <section id="answers" class="admin-section" aria-labelledby="answers-h">
  <h2 id="answers-h">Waiting answers</h2>
  <p class="small muted">Profile changes and pictures that wait for an editor, and answers to the site's forms. Read each one, check the picture, then approve it or do not publish it. Nothing here is public until you approve.</p>
  <div id="waiting" class="listing-rows"></div>
  <h3>Decided</h3>
  <div id="decided" class="listing-rows"></div>
 </section>
 <section id="listings" class="admin-section" aria-labelledby="listings-h">
  <h2 id="listings-h">All listings</h2>
  <p>Every listing that is not archived: on the site, waiting for a check, taken off by an editor, or closed. Open one to read it as visitors see it and change any part of it.</p>
  <p id="only-files" class="notice warn" hidden></p>
  <form id="all-form" class="map-grid" role="search" aria-label="All listings">
   <div class="field"><label for="all-find">Find by title</label><input type="search" id="all-find" dir="auto" autocomplete="off"></div>
   <div class="field"><label for="all-state">Show<span class="sr-only"> these listings</span></label><select id="all-state"><option value="">Every listing</option><option value="live">On the site</option><option value="waiting">Waiting for a check</option><option value="held">Taken off by an editor</option><option value="closed">Closed</option><option value="missing">With missing values</option></select></div>
  </form>
  <p id="all-count" class="small muted" role="status"></p>
  <div id="all-closed" hidden><button type="button" class="btn small" id="archive-closed">Archive all closed listings</button></div>
  <div id="all-msg" class="notice" role="status" tabindex="-1" hidden></div>
  <div id="all-listings" class="listing-rows"></div>
 </section>
%(input)s%(stats)s
 <section id="files" class="admin-section" aria-labelledby="files-h">
  <h2 id="files-h">Listing files</h2>
  <p>Copies every listing in content/opportunities/ into the database once, every field unchanged. They arrive waiting for a member to verify them. Every file is checked first: if one has a problem, nothing is brought in and each problem is named. Files already copied are left alone, so pressing it again changes nothing.</p>
  <p>Afterwards the database copy is the one that counts: the site shows it, and a change to a file with the same id no longer reaches the site. Edit them under All listings.</p>
  <div class="btns" style="margin-top:0"><button type="button" class="btn" id="import-files">Bring the listing files in</button></div>
  <div id="files-msg" class="notice" role="status" hidden></div>
 </section>

 <section id="settings" class="admin-section" aria-labelledby="settings-h">
  <h2 id="settings-h">Site settings</h2>
  <p>What is switched on, the organisation details, and which file holds each piece of the site's wording. This page only shows them. To change one, change its file and publish the site again: EDITING.md says how.</p>
  <p id="settings-err" class="field-error" role="alert" hidden></p>
  <div id="settings-box" hidden>
   <h3>Pages and tools that are on</h3><ul id="modules-on" class="facts"></ul>
   <h3>Pages and tools that are off</h3><ul id="modules-off" class="facts"></ul>
   <p class="small muted">Switched on and off in content/modules.json. The project lead decides.</p>
   <h3>Organisation details</h3><dl id="organisation" class="row-values"></dl>
   <p class="small muted">Kept in content/site.json. The project lead decides.</p>
   <h3>Who decides the words</h3><ul id="wording" class="facts"></ul>
  </div>
  <div class="btns" style="margin-top:0" id="settings-again" hidden><button type="button" class="btn small">Try again</button></div>
 </section>

 <section id="site" class="admin-section" aria-labelledby="site-h" hidden>
  <h2 id="site-h">Site</h2>
  <p>The site rebuilds by itself after every change here. Rebuild it by hand if a page looks out of date.</p>
  <div class="btns" style="margin-top:0"><button type="button" class="btn" id="rebuild-now">Rebuild site now</button><button type="button" class="btn" id="sign-out-all">Sign everyone out</button></div>
  <div id="site-msg" class="notice" role="status" tabindex="-1" hidden></div>
 </section>

 <section id="audit" class="admin-section" aria-labelledby="audit-h" hidden>
  <h2 id="audit-h">Audit log</h2>
  <p>Who changed what, and when. Nothing in it can be edited. It never shows passwords, setup links or email addresses.</p>
  <form id="log-form" class="map-grid" aria-label="Audit log" novalidate>
   <div class="field"><label for="log-kind">Show<span class="sr-only"> these entries</span></label><select id="log-kind" name="kind"><option value="changes">Every change</option><option value="accounts">Accounts and sign-in settings</option><option value="members">Members and their cards</option><option value="listings">Listings</option><option value="site">The site and its forms</option><option value="sign-ins">Sign-ins</option><option value="all">Everything</option></select></div>
   <div class="field"><label for="log-person">Person, by or about them</label><select id="log-person" name="person"><option value="">Anyone</option></select></div>
   <div class="field"><label for="log-from">From</label><input type="date" id="log-from" name="from"></div>
   <div class="field"><label for="log-to">To</label><input type="date" id="log-to" name="to"></div>
   <div class="btns" style="margin-top:0"><button type="submit" class="btn">Show the log</button></div>
  </form>
  <p id="log-err" class="field-error" role="alert" hidden></p>
  <p id="log-count" class="small muted" role="status"></p>
  <ol id="log" class="log-list"></ol>
  <div class="btns" style="margin-top:0"><button type="button" class="btn small" id="log-more" hidden>Show older entries</button></div>
 </section>
</div>
</div>''' % {'tabs': tabs, 'progs': progs, 'input': input_html, 'stats': stats_html, 'has': 'a profile, a picture, an active account and two-step sign-in' if two_step_on(ctx) else 'a profile, a picture and an active account'}
    return route + 'index.html', layout(ctx, assets, route, 'Admin area', body + picture_template(), scripts=['desk.js', 'listing-tools.js', 'picture-desk.js', 'member-desk.js', 'admin-accounts.js', 'admin-site.js', 'account-admin.js', 'admin-listings.js'], head_extra=extra_css(assets, 2),
                                         data={'api': '../../api/', 'input': input_on(ctx), 'stats': on(ctx, 'analytics'), 'contact_requests': contact_requests_on(ctx),
                                               'two_step': two_step_on(ctx),
                                               'picture_tool': '../../' + assets['avatar.js']}, noindex=True)


def pages(ctx, assets):
    if not on(ctx, 'accounts'):
        return []
    return [setup_page(ctx, assets), account_page(ctx, assets), listings_page(ctx, assets), listing_page(ctx, assets), editor_page(ctx, assets)] + (
        [inbox_page(ctx, assets)] if inbox_on(ctx) else []) + ([admin_page(ctx, assets)] if admin_area_on(ctx) else []) + (
        templates() if input_on(ctx) else [])


def templates():
    import csv
    import io
    from . import importer as M
    out = []
    for kind, fields in M.FIELDS.items():
        buf = io.StringIO()
        csv.writer(buf).writerow([label for _, label, _ in fields])
        out.append(('account/admin/%s-template.csv' % kind, '\ufeff' + buf.getvalue()))
    return out
