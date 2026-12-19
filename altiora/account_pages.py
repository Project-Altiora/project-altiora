"""The member account pages: choose a password from a setup link, sign in, and edit your own profile.

Written only when the accounts module is on (content/modules.json, id "accounts"). They need the forms server
with a database; the API they use is altiora/api.py."""
from .extras import field_html
from .site import contact_requests_on, head, inbox_on, layout, on, optional_script_on
from .util import h

WARNING = ('Anyone can see what you switch on here, and it stays visible until you switch it off. '
           'If you are under 18, check with a parent or guardian first. Phone numbers and home addresses '
           'are never allowed.')
CONSENT = ('I agree that my name, statement, introduction, activities and what I switch on below can appear on '
           'the Project Altiora website. If I am under 18, a parent or guardian agrees too.')


def text_field(name, label, kind='text', hint='', maxlength=None, rows=None, autocomplete='off', optional=False):
    fid = 'a-' + name
    star = ' <small>Optional</small>' if optional else ''
    hint_html = '<p class="small muted" id="%s-help">%s</p>' % (fid, h(hint)) if hint else ''
    desc = ' aria-describedby="%s%s-err"' % ('%s-help ' % fid if hint else '', fid)
    mx = ' maxlength="%d"' % maxlength if maxlength else ''
    if rows:
        ctl = '<textarea id="%s" name="%s" rows="%d" dir="auto"%s%s></textarea>' % (fid, name, rows, mx, desc)
    else:
        ctl = '<input type="%s" id="%s" name="%s"%s%s autocomplete="%s"%s>' % (
            kind, fid, name, mx, desc, autocomplete, ' dir="auto"' if kind == 'text' else '')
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
 <div class="btns" style="margin-top:0"><button type="submit" class="btn solid">Set my password</button></div>
</form>
<div id="done" class="notice ok" tabindex="-1" hidden>Your password is set. <a href="../">Sign in now</a>.</div>
</div>''' % (text_field('password', 'New password', 'password', 'At least 12 characters. A short sentence you will remember works well.',
                        200, autocomplete='new-password'),
             text_field('repeat', 'The same password again', 'password', '', 200, autocomplete='new-password'))
    return route + 'index.html', layout(ctx, assets, route, 'Choose your password', body, scripts=['account.js'],
                                         data={'page': 'setup', 'api': '../../api/account/'}, noindex=True)


def account_page(ctx, assets):
    route = 'account/'
    activities = ''.join(
        '<input type="text" name="activity" aria-label="Activity %d" maxlength="80" dir="auto" autocomplete="off">' % (i + 1) for i in range(8))
    links = ''.join(
        '<div class="link-row"><input type="url" name="link" aria-label="Link %d" placeholder="https://" autocomplete="off">'
        '<label class="check"><input type="checkbox" name="link_show"> Show</label></div>' % (i + 1) for i in range(4))
    body = head('Your account', 'Sign in to change your profile on the team page.',
                crumbs=(('Home', '../'), ('Your account', '')), eyebrow='Members') + '''
<div class="wrap narrow">
<div id="state" class="notice" role="status" hidden></div>
<noscript><p class="notice warn">This page needs JavaScript.</p></noscript>

<form id="signin" class="form-card" novalidate hidden>
 <div id="signin-summary" class="notice bad" tabindex="-1" hidden></div>
 %(user)s
 %(pw)s
 <div id="code-field" hidden>%(code)s</div>
 <div class="btns" style="margin-top:0"><button type="submit" class="btn solid">Sign in</button></div>
 <p class="small muted">No password yet, or forgot it? Ask the team for a setup link. It works once.</p>
</form>

<div id="me" hidden>
 <div id="two-step-needed" class="notice warn" hidden><b>Turn on two-step sign-in below.</b> Editors need it before they can use the editors' tools.</div>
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
  <p class="small muted">Your words go live as soon as you save, unless a check asks an editor to look first.</p>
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

 <div class="form-card" style="margin-top:28px" id="two-step">
  <h2>Two-step sign-in</h2>
  <p id="two-step-state"></p>
  <div id="two-step-setup" hidden>
   <p>In your authenticator app, add an account by typing this key:</p>
   <p><code id="two-step-key" style="font-size:18px;word-break:break-all"></code></p>
   %(newcode)s
   <div class="btns" style="margin-top:0"><button type="button" class="btn solid" id="two-step-confirm">Turn on</button></div>
  </div>
  <div class="btns" style="margin-top:0"><button type="button" class="btn" id="two-step-start" hidden>Set up two-step sign-in</button></div>
  <div id="two-step-msg" class="notice" role="status" hidden></div>
 </div>

 %(more)s
 <div class="btns"><a class="btn" href="listings/">Listings</a>%(inbox)s<a class="btn" href="editor/" id="editor-link" hidden>Editors' queue</a><button type="button" class="btn" id="sign-out">Sign out</button></div>
</div>
</div>''' % {
        'more': numbers_card(ctx) + contact_card(ctx),
        'inbox': '<a class="btn" href="inbox/" id="inbox-link">Inbox <span class="badge review" id="unread" hidden></span></a>' if inbox_on(ctx) else '',
        'user': text_field('username', 'Username', autocomplete='username'),
        'pw': text_field('password', 'Password', 'password', '', 200, autocomplete='current-password'),
        'code': text_field('code', 'Six-digit code from your authenticator app', 'text', '', 6, autocomplete='one-time-code'),
        'name': text_field('name', 'Name to show', maxlength=60),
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
        'newcode': text_field('totp', 'The six-digit code your app shows now', 'text', '', 6, autocomplete='one-time-code'),
    }
    return route + 'index.html', layout(ctx, assets, route, 'Your account', body, scripts=['account.js', 'avatar.js'] + more_script(ctx),
                                         data={'page': 'account', 'api': '../api/account/'}, noindex=True)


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
    pol = dict({'screening': 'editors-first', 'adults_only': True}, **(m.get('policy') or {}))
    return pol


def contact_card(ctx):
    if not contact_requests_on(ctx):
        return ''
    pol = contact_policy(ctx)
    how = ('An editor reads each request first and passes it on to your inbox.' if pol['screening'] == 'editors-first'
           else 'Requests reach your inbox straight away; an editor reads any that look unsafe first.')
    adult = ('<label class="check" id="c-adult-field"><input type="checkbox" name="adult"> I am 18 or older.</label>'
             '<p class="field-error" data-error-for="adult" hidden></p>'
             '<p class="small muted">This stays off for members under 18. If you are under 18, ask the team how a parent or guardian can be reached instead.</p>'
             if pol['adults_only'] else '')
    return '''<form class="form-card" style="margin-top:28px" id="contact-settings" novalidate>
  <h2>Contact requests</h2>
  <p>When this is on, visitors see an Ask to contact button on your card on the team page. They write a short message and give an email address you can reply to. %(how)s Your own email address is never shown to them, and you decide whether to reply.</p>
  <div id="contact-summary" class="notice bad" tabindex="-1" hidden></div>
  <label class="check"><input type="checkbox" name="requests"> Let visitors ask to contact me.</label>
  %(adult)s
  <div class="btns" style="margin-top:0"><button type="submit" class="btn solid">Save</button></div>
  <div id="contact-done" class="notice ok" role="status" tabindex="-1" hidden></div>
 </form>''' % {'how': h(how), 'adult': adult}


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
    return route + 'index.html', layout(ctx, assets, route, 'Inbox', body, scripts=['account-more.js'],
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
           '<input type="%s" id="%s" name="%s" autocomplete="off"%s%s>' % (kind, fid, h(name), mx, ' dir="auto"' if kind == 'text' else ''))
    return '<div class="field" data-field="%s"><label for="%s">%s%s</label>%s%s</div>' % (
        h(name), fid, h(label), star, '<p class="small muted">%s</p>' % h(hint) if hint else '', ctl)


def listings_page(ctx, assets):
    from . import records as R
    route = 'account/listings/'
    cost_status = [('unknown', 'Not stated on the page'), ('none', 'Free'), ('required', 'Must pay'),
                   ('covered', 'Paid for by the provider'), ('not-applicable', 'Does not apply')]
    costs = ''.join(select('costs.%s' % k, R.COST_LABEL[k], cost_status) for k in R.COST_KEYS)
    evidence = ''.join(
        '<div class="evidence-row">%s%s%s</div>' % (
            lfield('ev%d.fact' % i, 'What it proves', hint='For example: deadline, cost, who can apply' if i == 0 else '', optional=i > 0),
            lfield('ev%d.quote' % i, 'Exact words from the page', rows=2, optional=i > 0, maxlength=500),
            lfield('ev%d.url' % i, 'Page address (https://)', 'url', optional=i > 0)) for i in range(4))
    who = [('any', 'Anyone'), ('list', 'Only some countries'), ('unknown', 'Not stated on the page')]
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
 <label class="check"><input type="checkbox" name="verify"> I opened the provider's own page today, and it says what this listing says. Publish it.</label>
 <div class="btns" style="margin-top:0"><button type="submit" class="btn solid">Save</button><button type="button" class="btn" id="cancel">Cancel</button></div>
</form>
<div id="done" class="notice ok" role="status" tabindex="-1" hidden></div>
</div>''' % {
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
    return route + 'index.html', layout(ctx, assets, route, 'Listings', body, scripts=['account-listings.js'],
                                         data={'api': '../../api/', 'opp_types': R.TYPE_LABEL}, noindex=True)


def editor_page(ctx, assets):
    route = 'account/editor/'
    body = head("Editors' queue", 'Reports, waiting profile changes and pictures, and listings that wait for a check.',
                crumbs=(('Home', '../../'), ('Your account', '../'), ("Editors' queue", '')), eyebrow='Editors') + '''
<div class="wrap narrow">
<div id="state" class="notice" role="status">Loading&hellip;</div>
<noscript><p class="notice warn">This page needs JavaScript.</p></noscript>
<div id="queue" hidden>
 <h2>Reports</h2><div id="reports" class="listing-rows"></div>
 <h2 style="margin-top:28px">Profile changes and pictures waiting</h2><div id="profiles" class="listing-rows"></div>
 <h2 style="margin-top:28px">Listings waiting</h2><div id="listings" class="listing-rows"></div>%(contacts)s
 <h2 style="margin-top:28px">Hide or restore a profile</h2>
 <form id="hide" class="form-card" novalidate>
  <div class="field"><label for="e-member">Member</label><select id="e-member" name="member"></select></div>
  <div class="field"><label for="e-field">What to hide</label><select id="e-field" name="field">
   <option value="">The whole profile</option><option value="statement">Statement</option><option value="bio">Introduction</option>
   <option value="activities">Activities</option><option value="links">Links</option><option value="email">Email</option><option value="photo">Picture</option>%(contact_opt)s</select></div>
  <div class="btns" style="margin-top:0"><button type="button" class="btn" data-act="hide">Hide</button><button type="button" class="btn" data-act="show">Show again</button><button type="button" class="btn" data-act="history">Earlier versions</button></div>
  <div id="history" class="listing-rows"></div>
 </form>
</div>
<div id="msg" class="notice" role="status" hidden></div>
</div>''' % {'contacts': '''
 <h2 style="margin-top:28px">Contact requests waiting</h2>
 <p class="small muted">Pass a request on only if it is safe and polite. The member sees the sender's name and message, and their reply address when they ask for it.</p>
 <div id="contacts" class="listing-rows"></div>''' if contact_requests_on(ctx) else '',
             'contact_opt': '<option value="contact">Contact requests</option>' if contact_requests_on(ctx) else ''}
    return route + 'index.html', layout(ctx, assets, route, "Editors' queue", body, scripts=['account-editor.js'] + more_script(ctx),
                                         data={'api': '../../api/'}, noindex=True)


def pages(ctx, assets):
    if not on(ctx, 'accounts'):
        return []
    return [setup_page(ctx, assets), account_page(ctx, assets), listings_page(ctx, assets), editor_page(ctx, assets)] + (
        [inbox_page(ctx, assets)] if inbox_on(ctx) else [])
