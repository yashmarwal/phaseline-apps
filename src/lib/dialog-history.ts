/**
 * Opens a dialog so that the phone's Back button closes it instead of leaving the page.
 * It adds one history entry while the dialog is open and removes it again when the dialog closes by any other route.
 * A dialog that leads to another page must leave through goFromDialog, so the history step and the navigation do not race.
 */
export function showWithHistory(d: HTMLDialogElement | null) {
  if (!d || d.open) return;
  delete d.dataset.leaving;
  d.showModal();
  history.pushState({ ...history.state, plDialog: true }, ""); // keep Next's own state fields so its router still recognises the entry
  const cleanup = () => { window.removeEventListener("popstate", onPop); d.removeEventListener("close", onClose); };
  const onPop = () => { cleanup(); if (d.open) d.close(); }; // Back was pressed
  const onClose = () => { cleanup(); if (!d.dataset.leaving && history.state?.plDialog) history.back(); }; // closed with X, Escape, outside tap or after saving
  window.addEventListener("popstate", onPop);
  d.addEventListener("close", onClose);
}

/** Closes a dialog opened with showWithHistory and goes to a page. The page takes the dialog's history entry, so Back returns to where the dialog was opened. */
export function goFromDialog(d: HTMLDialogElement | null, router: { push(h: string): void; replace(h: string): void }, href: string) {
  const own = !!history.state?.plDialog;
  if (d) { if (own) d.dataset.leaving = "1"; d.close(); }
  if (own) router.replace(href); else router.push(href);
}

/** Call from the onClick of a Link inside such a dialog: plain clicks go through goFromDialog, new-tab clicks stay normal. */
export function dialogLink(e: React.MouseEvent, d: HTMLDialogElement | null, router: { push(h: string): void; replace(h: string): void }, href: string) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  goFromDialog(d, router, href);
}
