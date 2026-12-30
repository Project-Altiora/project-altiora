{
  const { state } = history, over = document.querySelector('base') && document.querySelector('dialog.profile[open]'), begin = () => { window.altioraPassage = createPassage(document.querySelector('.bar'), HEIGHTS); };
  if (window.AbortController && Element.prototype.animate && document.timeline && !(state && state.lost)) {
    if (over) over.addEventListener('close', begin, { once: true });
    else begin();
  }
}
