/**
 * Opens a dialog so that the phone's Back button closes it instead of leaving the page.
 * It adds one history entry while the dialog is open and removes it again when the dialog closes by any other route.
 * Only for dialogs that do not navigate when they close (a link inside would race with the history step).
 */
export function showWithHistory(d: HTMLDialogElement | null) {
  if (!d || d.open) return;
  d.showModal();
  history.pushState({ ...history.state, plDialog: true }, ""); // keep Next's own state fields so its router still recognises the entry
  const cleanup = () => { window.removeEventListener("popstate", onPop); d.removeEventListener("close", onClose); };
  const onPop = () => { cleanup(); if (d.open) d.close(); }; // Back was pressed
  const onClose = () => { cleanup(); if (history.state?.plDialog) history.back(); }; // closed with X, Escape, outside tap or after saving
  window.addEventListener("popstate", onPop);
  d.addEventListener("close", onClose);
}
