// The three ways to begin. They take the place of the project list until there is a
// project, and can be brought back from the tools.
const $ = (id) => document.getElementById(id);
let wanted = false; // asked for by hand

export function showStart(hasProjects) {
  $('start').hidden = hasProjects && !wanted;
  $('start-hide').hidden = !hasProjects;
  $('show-start').hidden = !hasProjects;
}

export function listenToStart() {
  $('start-tour').addEventListener('click', async () => (await import('./demo.js')).startDemo('short'));
  $('start-hide').addEventListener('click', () => {
    wanted = false;
    showStart(true);
    $('show-start').focus();
  });
  $('show-start').addEventListener('click', () => {
    wanted = true;
    showStart(true);
    $('start').scrollIntoView({ block: 'center' });
    $('start').querySelector('a').focus({ preventScroll: true });
  });
}
