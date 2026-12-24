/* "Report something out of date" links carry the listing's reference, so the visitor can quote it. */
(function(){
  var box = document.getElementById('ref-box'); if(!box) return;
  var ref = new URLSearchParams(location.search).get('ref') || '';
  if(!/^[a-z0-9][a-z0-9-]{1,80}$/.test(ref)) return;
  box.textContent = T('You are reporting about the listing with reference {}. Please include that reference in your message so we can find it.', '\u201c' + ref + '\u201d');
  box.hidden = false;
})();
