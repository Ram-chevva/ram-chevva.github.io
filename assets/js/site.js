/* Page-to-page transitions are optional. If a browser cancels one, stay quiet about it. */
for (const name of ['pagereveal', 'pageswap']) addEventListener(name, e => {
  const t = e.viewTransition;
  if (t) for (const p of [t.ready, t.finished, t.updateCallbackDone]) p?.catch(() => {});
});
