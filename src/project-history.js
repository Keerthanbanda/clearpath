// Earlier versions of a project's map. One is kept each time someone comes back to
// Blueprint Studio and changes the map.
import { buildSchool } from './blueprint.js';
import { dayOf, element, timeOf } from './format.js';
import { closeDialog, openDialog } from './fx-dialog.js';
import { projects } from './store.js';
import { factsOf } from './template-card.js';
import { laterImage } from './thumbnail.js';

const $ = (id) => document.getElementById(id);

function versionItem(project, version, onChange) {
  const { school } = buildSchool(version.blueprint);
  const when = `${dayOf(version.savedAt)}, ${timeOf(version.savedAt)}`;
  const item = element('li');
  const words = element('div');
  words.append(element('b', when), element('small', school ? factsOf(school) : 'This map wasn’t finished', 'hint'));
  const back = element('button', 'Bring back');
  back.type = 'button';
  back.setAttribute('aria-label', `Bring back the map from ${when}`);
  back.addEventListener('click', async () => {
    projects.restoreVersion(project.id, version.id);
    await closeDialog($('history'));
    onChange();
  });
  item.append(school ? laterImage(school, `${project.name}, ${when}`) : element('span', '', 'no-picture'), words, back);
  return item;
}

export function openHistory(project, onChange) {
  const versions = projects.versionsOf(project.id);
  $('history-title').textContent = `Earlier versions of ${project.name}`;
  $('history-text').textContent = versions.length > 0
    ? 'Bringing one back keeps the current map in this list too.'
    : 'None yet. When you come back and change the map, the one from before is kept here.';
  $('versions').replaceChildren(...versions.map((version) => versionItem(project, version, onChange)));
  openDialog($('history'), document.activeElement);
}
