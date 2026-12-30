{
  const { state } = history;
  if (window.AbortController && Element.prototype.animate && document.timeline && !(state && state.lost)) window.altioraPassage = createPassage(document.querySelector('.bar'), HEIGHTS);
}
