/* Deadlines worked out in the browser: a listing's status now, how long is left, and a calendar file for saved
   listings. The build works the status out the same way (altiora/records.py, status_at and closing_soon), from the
   same two instants: deadline_utc (the provider's date, time and time zone) and opens_utc.
   A countdown is only ever shown by this script, so a page without JavaScript shows the fixed date and never a
   countdown that could have gone stale. */
(function(root){
  var DAY = 86400000, SOON_DAYS = 14;
  var T = root.T || function(s, n){ return s.replace('{}', n); };
  var LABEL = {open:'Open now', rolling:'Open all year', upcoming:'Opens soon', closed:'Closed', unconfirmed:'Dates not announced'};
  var TONE = {open:'ok', rolling:'ok', upcoming:'warn', closed:'bad', unconfirmed:'warn'};

  function instant(s){ if(!s) return null; var t = Date.parse(s); return isNaN(t) ? null : t; }

  function status(o, now){
    var d = instant(o.deadline_utc), op = instant(o.opens_utc);
    if(d !== null && now >= d) return 'closed';
    if(op !== null && now < op) return 'upcoming';
    if(o.rolling) return 'rolling';
    if(d !== null) return 'open';
    return 'unconfirmed';
  }

  function localDay(ms){ var x = new Date(ms); return Math.round(Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) / DAY); }

  function countdown(o, now){
    if(status(o, now) !== 'open') return null;
    var d = instant(o.deadline_utc), days = localDay(d) - localDay(now);
    return {
      days: days,
      text: days <= 0 ? T('Closes today') : days === 1 ? T('Closes tomorrow') : T('Closes in {} days', days),
      soon: d - now <= SOON_DAYS * DAY
    };
  }

  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  function opensWords(iso){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if(!m) return T(LABEL.upcoming);
    var lang = typeof document !== 'undefined' ? document.documentElement.lang : 'en';
    if(lang && lang !== 'en') return T('Opens {}', new Date(m[0] + 'T12:00:00Z').toLocaleDateString(lang, {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'}));
    return 'Opens ' + parseInt(m[3], 10) + ' ' + MONTHS[parseInt(m[2], 10) - 1] + ' ' + m[1];
  }

  function stamp(ms){ return new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z').replace(/[-:]/g, ''); }
  function esc(s){ return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function fold(line){
    var bytes = new TextEncoder().encode(line), out = [], start = 0, first = true;
    while(bytes.length - start > (first ? 74 : 73)){
      var cut = start + (first ? 74 : 73);
      while((bytes[cut] & 0xC0) === 0x80) cut--;
      out.push((first ? '' : ' ') + new TextDecoder().decode(bytes.slice(start, cut)));
      start = cut; first = false;
    }
    out.push((first ? '' : ' ') + new TextDecoder().decode(bytes.slice(start)));
    return out.join('\r\n');
  }
  function alarm(trigger, words){ return ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(words), 'TRIGGER:' + trigger, 'END:VALARM']; }

  function calendar(list, now){
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Project Altiora//Opportunities//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    list.forEach(function(o){
      var st = status(o, now);
      if(!o.deadline_utc || (st !== 'open' && st !== 'upcoming')) return;
      lines = lines.concat(['BEGIN:VEVENT', 'UID:' + o.id + '-deadline@project-altiora', 'DTSTAMP:' + stamp(now),
        'DTSTART:' + stamp(instant(o.deadline_utc)), 'DURATION:PT15M', 'SUMMARY:' + esc('Deadline: ' + o.title),
        'DESCRIPTION:' + esc('Apply on the official site: ' + o.apply_url + '\nCheck the official page before you rely on this date.'),
        'URL:' + o.apply_url], alarm('-P7D', 'A week left: ' + o.title), alarm('-P3D', '3 days left: ' + o.title), ['END:VEVENT']);
    });
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  function download(text, name){
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], {type: 'text/calendar;charset=utf-8'}));
    a.download = name; a.hidden = true;
    document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function paint(box, o, now, on){
    var st = status(o, now), b = box.querySelector('[data-status-badge]'), c = box.querySelector('[data-countdown]');
    var cd = on ? countdown(o, now) : null;
    if(b){
      var label = st === 'upcoming' && on ? opensWords(o.opens) : T(LABEL[st]), tone = TONE[st];
      if(cd && cd.soon){ label = T('Closing soon'); tone = 'soon'; }
      if(b.textContent !== label) b.textContent = label;
      b.className = 'badge ' + tone;
    }
    if(c){ c.hidden = !cd; c.textContent = cd ? cd.text : ''; }
    return st;
  }

  var api = {SOON_DAYS: SOON_DAYS, LABEL: LABEL, TONE: TONE, status: status, countdown: countdown, opensWords: opensWords,
             calendar: calendar, download: download, paint: paint};
  if(typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AltioraDeadline = api;
})(typeof window !== 'undefined' ? window : this);
