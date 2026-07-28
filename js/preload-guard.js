/* Pre-paint guard (external so it complies with a strict CSP — no inline script).
   Hides content until the smart loader reveals it; self-clears after 12s. */
document.documentElement.classList.add('kml-pre');
setTimeout(function () { document.documentElement.classList.remove('kml-pre'); }, 12000);
