/* Page-to-page transitions are optional. If a browser cancels one, stay quiet about it. */
for (const name of ['pagereveal', 'pageswap']) addEventListener(name, e => {
  const t = e.viewTransition;
  if (t) for (const p of [t.ready, t.finished, t.updateCallbackDone]) p?.catch(() => {});
});

/* If the portrait photo is missing, show the initials behind it instead of a broken image. */
addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.portrait img').forEach(img => {
    const none = () => img.parentNode.classList.add('none');
    img.addEventListener('error', none);
    if (img.complete && !img.naturalWidth) none();
  });
});
