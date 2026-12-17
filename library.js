const controls = document.querySelector('#book-controls');
const query = document.querySelector('#book-search');
const subject = document.querySelector('#book-subject');
const results = document.querySelector('#book-count');
const empty = document.querySelector('#no-books');
const books = Array.from(document.querySelectorAll('.book'), card => ({
  card,
  titleAndAuthor: [
    card.querySelector('h2').textContent,
    card.querySelector('.author').textContent
  ].join(' ').toLowerCase()
}));

function filterBooks() {
  const terms = query.value.trim().toLowerCase().split(/\s+/);
  let visible = 0;
  for (const { card, titleAndAuthor } of books) {
    const matchesSubject = !subject.value || card.dataset.subject === subject.value;
    const matchesQuery = terms.every(term => titleAndAuthor.includes(term));
    card.hidden = !(matchesSubject && matchesQuery);
    if (!card.hidden) visible += 1;
  }
  results.textContent = visible + (visible === 1 ? ' entry' : ' entries');
  empty.hidden = visible > 0;
}

controls.hidden = false;
query.addEventListener('input', filterBooks);
subject.addEventListener('change', filterBooks);
filterBooks();
