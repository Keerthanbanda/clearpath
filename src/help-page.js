// Search in the Help Center. The answers are in the page, so they work without this.
const $ = (id) => document.getElementById(id);
const answers = [...document.querySelectorAll('details')];

function search() {
  const words = $('search').value.toLowerCase().split(/\s+/).filter(Boolean);
  answers.forEach((answer) => {
    const text = answer.textContent.toLowerCase();
    answer.hidden = !words.every((word) => text.includes(word));
    answer.open = words.length > 0 && !answer.hidden;
  });
  document.querySelectorAll('[data-topic]').forEach((topic) => {
    topic.hidden = [...topic.querySelectorAll('details')].every((answer) => answer.hidden);
  });
  const found = answers.filter((answer) => !answer.hidden).length;
  $('found').textContent = words.length === 0 ? '' : found === 0 ? 'Nothing matches. Try one plain word, like “door” or “print”.' : `${found} ${found === 1 ? 'answer' : 'answers'}`;
}

$('search').addEventListener('input', search);
const linked = location.hash && document.getElementById(location.hash.slice(1));
if (linked) linked.open = true;
