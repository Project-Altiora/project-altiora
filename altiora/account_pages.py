"""The member account pages: choose a password from a setup link, sign in, and edit your own profile.

Written only when the accounts module is on (content/modules.json, id "accounts"). They need the forms server
with a database; the API they use is altiora/api.py."""
from .site import head, layout, on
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
  <p class="small muted">Your words go live as soon as you save, unless a check asks an editor to look first. Change your picture with the profile form the team shared for now.</p>
  <div class="btns" style="margin-top:0"><button type="submit" class="btn solid">Save my profile</button></div>
  <div id="profile-done" class="notice ok" tabindex="-1" hidden></div>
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

 <div class="btns"><button type="button" class="btn" id="sign-out">Sign out</button></div>
</div>
</div>''' % {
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
        'newcode': text_field('totp', 'The six-digit code your app shows now', 'text', '', 6, autocomplete='one-time-code'),
    }
    return route + 'index.html', layout(ctx, assets, route, 'Your account', body, scripts=['account.js'],
                                         data={'page': 'account', 'api': '../api/account/'}, noindex=True)


def pages(ctx, assets):
    if not on(ctx, 'accounts'):
        return []
    return [setup_page(ctx, assets), account_page(ctx, assets)]
