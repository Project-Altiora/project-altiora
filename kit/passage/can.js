const { open } = require('../tools/three.js');
(async () => {
  for (const engine of ['chromium', 'webkit', 'firefox']) {
    const b = await open(engine), p = await (await b.newContext()).newPage();
    await p.goto('http://127.0.0.1:4803/about/');
    console.log(engine, await b.version(), JSON.stringify(await p.evaluate(() => ({
      sameDocument: !!document.startViewTransition, crossDocument: 'PageRevealEvent' in window, rule: 'CSSViewTransitionRule' in window, navigation: 'navigation' in window,
      uaVisual: 'hasUAVisualTransition' in PopStateEvent.prototype, scheduler: !!(window.scheduler && scheduler.yield), moveBefore: 'moveBefore' in Element.prototype,
      composite: 'composite' in KeyframeEffect.prototype, linear: CSS.supports('transition-timing-function', 'linear(0, .5, 1)'), speculation: HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules'), contentVisibility: CSS.supports('content-visibility', 'auto'), overlay: CSS.supports('overlay', 'auto'), inert: 'inert' in HTMLElement.prototype, scrollend: 'onscrollend' in window, anim: 'getAnimations' in document
    }))));
    await b.close();
  }
})();
