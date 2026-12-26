"""Pages for the forms and for the modules that are switched off by default (Learn for free,
Start a local project). Each page here is only written when its module or form is on; see
content/modules.json and content/forms/."""
import os

from .site import ICON, layout, head, on
from .util import h, load_json
from . import forms as F

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


# ---------------------------------------------------------------- forms

EDITOR = ''' <div class="edit" data-edit hidden>
  <div class="edit-row">
   <div>
    <div class="crop" data-crop tabindex="0" role="application" aria-roledescription="picture editor"
         aria-label="Picture position. Use the buttons below, drag, or use the arrow keys to move it, and plus or minus to zoom."><canvas width="720" height="720"></canvas><div class="mask"></div><div class="ring"></div></div>
    <div class="moves" role="group" aria-label="Move the picture"><span aria-hidden="true">Move</span>%(moves)s</div>
    <div class="zoom"><label for="%(fid)s-zoom">Zoom</label>%(out)s<input type="range" id="%(fid)s-zoom" min="1" max="%(zoom)s" step="0.01" value="1" data-zoom>%(in)s</div>
    <p class="small told" data-told aria-live="polite"></p>
    <div class="btns" style="margin-top:8px">%(buttons)s</div>
   </div>
   <div class="previews" aria-hidden="true"><div class="big"><canvas width="256" height="256"></canvas></div><div class="tiny"><canvas width="80" height="80"></canvas></div><p class="small muted">%(look)s</p></div>
  </div>
 </div>
'''
MEMBER_BUTTONS = ('<button type="button" class="btn small" data-reset>Reset position</button>'
                  '<button type="button" class="btn small" data-change>Choose another<span class="sr-only"> picture</span></button>'
                  '<button type="button" class="btn small" data-remove>Remove<span class="sr-only"> this picture</span></button>')
MOVES = (('left', '<path d="M20 12H4m6-6-6 6 6 6"/>'), ('right', '<path d="M4 12h16m-6-6 6 6-6 6"/>'),
         ('up', '<path d="M12 20V4m-6 6 6-6 6 6"/>'), ('down', '<path d="M12 4v16m-6-6 6 6 6-6"/>'))


def tap(kind, value, name, path):
    return '<button type="button" class="tap" data-%s="%s" aria-label="%s">%s</button>' % (kind, value, name, ICON(path))


def picture_editor(fid, zoom=4, buttons=MEMBER_BUTTONS, look='How it will look'):
    return EDITOR % {'fid': fid, 'zoom': zoom, 'buttons': buttons, 'look': look, 'moves': ''.join(tap('move', way, 'Move ' + way, path) for way, path in MOVES),
                     'out': tap('by', '-1', 'Zoom out', '<path d="M5 12h14"/>'), 'in': tap('by', '1', 'Zoom in', '<path d="M5 12h14M12 5v14"/>')}


def field_html(fl):
    n, t = fl['name'], fl['type']
    fid = 'f-' + n
    req = ' required' if fl.get('required') else ''
    star = '' if fl.get('required') else ' <small>Optional</small>'
    hint = '<p class="small muted" id="%s-help">%s</p>' % (fid, h(fl['help'])) if fl.get('help') else ''
    desc = ' aria-describedby="%s-help %s-err"' % (fid, fid) if fl.get('help') else ' aria-describedby="%s-err"' % fid
    err = '<p class="field-error" id="%s-err" data-error-for="%s" hidden></p>' % (fid, n)
    mx = fl.get('max')
    if t == 'textarea':
        ctl = '<textarea id="%s" name="%s" rows="%d" dir="auto"%s%s%s></textarea>%s' % (
            fid, n, 6 if (mx or 0) > 300 else 4, req, ' maxlength="%d"' % mx if mx else '', desc,
            '<p class="counter" data-counter-for="%s" aria-live="polite"></p>' % n if mx else '')
    elif t in ('text', 'email', 'url'):
        ctl = '<input type="%s" id="%s" name="%s"%s%s%s%s%s autocomplete="%s">' % (
            t, fid, n, ' dir="auto"' if t == 'text' else '', ' spellcheck="false" autocorrect="off"' if n == 'name' else '', req, ' maxlength="%d"' % mx if mx else '', desc, {'email': 'email', 'url': 'url'}.get(t, 'off'))
    elif t == 'select':
        ctl = '<select id="%s" name="%s"%s%s><option value="">Choose one</option>%s</select>' % (
            fid, n, req, desc, ''.join('<option>%s</option>' % h(o) for o in F.option_values(fl)))
    elif t == 'radio':
        return '<fieldset class="field" data-field="%s"><legend>%s%s</legend>%s%s%s</fieldset>' % (
            n, h(fl['label']), star, hint, ''.join('<label class="check"><input type="radio" name="%s" value="%s"%s> %s</label>' % (
                n, h(o), req, h(o)) for o in F.option_values(fl)), err)
    elif t == 'checkbox':
        return '<div class="field" data-field="%s"><label class="check"><input type="checkbox" id="%s" name="%s"%s%s> %s</label>%s%s</div>' % (
            n, fid, n, req, desc, h(fl['label']), hint, err)
    elif t == 'image':
        return '''<fieldset class="field avatar-field" data-field="%(n)s" data-image="%(n)s"><legend>%(label)s%(star)s</legend>%(hint)s
<div class="avatar-editor" data-avatar="%(n)s">
 <div class="drop" data-drop>
  <p><b>Drag a picture here</b>, or</p>
  <input type="file" id="%(fid)s" accept="image/jpeg,image/png,image/webp" class="sr-only"%(desc)s>
  <label class="btn small dark" for="%(fid)s">Choose a picture</label>
  <p class="small muted">JPEG, PNG or WebP, up to 15 MB</p>
 </div>
%(editor)s <p class="small" data-current hidden></p>
 <p class="small" data-status aria-live="polite"></p>
</div>%(err)s</fieldset>''' % {'n': n, 'label': h(fl['label']), 'star': star, 'hint': hint, 'fid': fid, 'desc': desc, 'err': err,
                                                         'editor': picture_editor(fid)}
    else:
        return ''
    return '<div class="field" data-field="%s"><label for="%s">%s%s</label>%s%s%s</div>' % (n, fid, h(fl['label']), star, hint, ctl, err)


def form_page(ctx, assets, form):
    route = 'forms/%s/' % form['id']
    consent = form.get('consent')
    consent_html = ''
    if consent:
        consent_html = '<div class="field" data-field="consent"><label class="check"><input type="checkbox" id="f-consent" name="consent"%s aria-describedby="f-consent-err"> %s</label><p class="field-error" id="f-consent-err" data-error-for="consent" hidden></p></div>' % (
            ' required' if consent.get('required') else '', h(consent['text']))
    mode_note = {
        'invite': 'This form opens only from the private link the team sent you. The link works for you alone and stops working when it expires.',
        'link': 'This form opens from the link your group was given.',
        'public': 'Anyone can use this form.'}[form['mode']]
    review_note = ('A team member reads everything before it appears on the site.' if form.get('review_before_publish', True)
                   else 'What you send appears on the site straight away.') if form['target'] == 'member' else 'Your answers go to the team only and are not published.'
    body = head(form['title'], h(form.get('intro', '')), crumbs=(('Home', '../../'), (form['title'], '')), eyebrow='Form') + '''
<div class="wrap narrow">
<div id="form-state" class="notice" role="status">Loading the form&hellip;</div>
<noscript><p class="notice warn">This form needs JavaScript to check your answers and prepare your picture.</p></noscript>
<form id="the-form" class="form-card" novalidate hidden>
 <div id="error-summary" class="notice bad" tabindex="-1" hidden></div>
 %(fields)s
 %(consent)s
 <div class="hp" aria-hidden="true"><label for="f-website">Leave this empty</label><input type="text" id="f-website" name="website" tabindex="-1" autocomplete="off"></div>
 <p class="small muted">%(mode)s %(review)s Read how we handle it on the <a href="../../privacy/">privacy page</a>.</p>
 <div class="btns" style="margin-top:0"><button type="submit" class="btn solid" id="send">Send</button></div>
</form>
<div id="form-done" class="notice ok" tabindex="-1" hidden></div>
</div>''' % {'fields': ''.join(field_html(fl) for fl in form['fields']), 'consent': consent_html, 'mode': mode_note, 'review': review_note}
    data = {'form': F.public_config(form), 'api': '../../api/forms/%s' % form['id']}
    scripts = ['form.js'] + (['avatar.js'] if any(f['type'] == 'image' for f in form['fields']) else [])
    return route + 'index.html', layout(ctx, assets, route, form['title'], body, description=form.get('intro', ''),
                                         scripts=scripts, data=data, noindex=True)


def form_visible(ctx, form):
    return form.get('enabled') and (form['status'] == 'published' or (ctx['preview'] and form['status'] == 'review'))


# ---------------------------------------------------------------- Learn for free (off by default)

def learn_pages(ctx, assets):
    guides = []
    d = os.path.join(ctx['content_dir'], 'learn')
    for fn in sorted(os.listdir(d)) if os.path.isdir(d) else []:
        if fn.endswith('.json') and not fn.startswith('_'):
            g = load_json(os.path.join(d, fn))
            if g.get('status') == 'published' or (ctx['preview'] and g.get('status') == 'review'):
                guides.append(g)
    out = []
    items = ''.join('<a class="task" data-sector="%s" href="%s/"><strong>%s</strong><span>%s</span></a>' % (
        h(g.get('pillar', 'knowledge')), h(g['id']), h(g['title']), h(g['summary'])) for g in guides)
    body = head('Learn for free', 'One-page guides you can print or save and use offline. Each was written for Altiora and checked by a team member.',
                crumbs=(('Home', '../'), ('Learn for free', '')), eyebrow='Knowledge') + \
        '<div class="wrap"><div class="tasks">%s</div></div>' % (items or '<p class="muted">No guides are published yet.</p>')
    out.append(('learn/index.html', layout(ctx, assets, 'learn/', 'Learn for free', body, sector='knowledge', active='learn')))
    for g in guides:
        secs = ''.join('<h2 class="h3">%s</h2>%s' % (h(s['heading']), ''.join(
            '<p>%s</p>' % h(p) if isinstance(p, str) else '<ul>%s</ul>' % ''.join('<li>%s</li>' % h(x) for x in p) for p in s['body']))
            for s in g['sections'])
        table = ''
        if g.get('worksheet'):
            table = '<table class="worksheet"><thead><tr>%s</tr></thead><tbody>%s</tbody></table>' % (
                ''.join('<th scope="col">%s</th>' % h(c) for c in g['worksheet']['columns']),
                ''.join('<tr>%s</tr>' % ''.join('<td>%s</td>' % h(r.get(c, '')) if isinstance(r, dict) else '<td>&nbsp;</td>' for c in g['worksheet']['columns'])
                        for r in g['worksheet']['rows']))
        review = '<p class="notice warn no-print"><b>Waiting for review.</b> This guide is in the preview build only.</p>' if g.get('status') == 'review' else ''
        body = head(g['title'], h(g['summary']), crumbs=(('Home', '../../'), ('Learn for free', '../'), (g['title'], '')), eyebrow='Guide') + \
            '<div class="wrap narrow guide">%s<div class="btns no-print"><button type="button" class="btn solid" onclick="window.print()">Print or save as PDF</button></div><div class="prose">%s%s</div><p class="small muted">%s This guide is general information, not professional advice.</p></div>' % (
                review, secs, table, ('Last checked on %s.' % h(g['checked_on'])) if g.get('checked_on') else 'Not checked by an editor yet.')
        out.append(('learn/%s/index.html' % g['id'], layout(ctx, assets, 'learn/%s/' % g['id'], g['title'], body, sector='knowledge', active='learn')))
    return out


# ---------------------------------------------------------------- Start a local project (off by default)

def planner_page(ctx, assets):
    d = os.path.join(ctx['content_dir'], 'planner')
    templates = []
    for fn in sorted(os.listdir(d)) if os.path.isdir(d) else []:
        if fn.endswith('.json') and not fn.startswith('_'):
            t = load_json(os.path.join(d, fn))
            if t.get('status') == 'published' or (ctx['preview'] and t.get('status') == 'review'):
                templates.append(t)
    issues = ''.join('<label class="check"><input type="radio" name="issue" value="%s"%s> %s</label>' % (
        h(t['id']), ' checked' if i == 0 else '', h(t['title'])) for i, t in enumerate(templates))
    body = head('Start a local project', 'Pick an issue, how much time you have and who is with you. You get a one-page plan you can print. Nothing you choose is saved or sent.',
                crumbs=(('Home', '../'), ('Start a local project', '')), eyebrow='Opportunity') + '''<div class="wrap narrow">
<p class="notice warn no-print"><b>Under 18?</b> Show your plan to a parent, guardian or teacher before you start, and get permission for any place you use.</p>
<form id="plan-form" class="form-card no-print" onsubmit="return false">
 <fieldset class="field"><legend>What do you want to work on?</legend>%(issues)s</fieldset>
 <div class="field"><label for="hours">Hours you can give each week</label><select id="hours" name="hours"><option value="1">About 1</option><option value="3" selected>2 to 4</option><option value="6">5 or more</option></select></div>
 <div class="field"><label for="team">How many people are in your team?</label><select id="team" name="team"><option value="1">Just me</option><option value="3" selected>2 to 4</option><option value="6">5 or more</option></select></div>
 <div class="field"><label for="budget">Money you have</label><select id="budget" name="budget"><option value="0" selected>None</option><option value="small">A little, from people who offered</option></select></div>
 <button type="submit" class="btn solid" id="make-plan">Make my plan</button>
</form>
<div id="plan" class="plan" aria-live="polite"></div>
</div>''' % {'issues': issues or '<p class="muted">No templates are published yet.</p>'}
    return 'start-a-project/index.html', layout(ctx, assets, 'start-a-project/', 'Start a local project', body,
                                                 scripts=['planner.js'], data={'templates': templates}, sector='opportunity', active='planner')


def pages(ctx, assets):
    out = []
    for form in ctx['forms']:
        if form_visible(ctx, form):
            out.append(form_page(ctx, assets, form))
    if on(ctx, 'learn'):
        out.extend(learn_pages(ctx, assets))
    if on(ctx, 'planner'):
        out.append(planner_page(ctx, assets))
    from . import account_pages
    out.extend(account_pages.pages(ctx, assets))
    return out
