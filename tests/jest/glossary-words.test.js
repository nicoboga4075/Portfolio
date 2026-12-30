// Unit tests of articles/glossary-words.js: the words of the glossary read from its source page, as plain text, the long definitions cut at a whole word.
const fs = require('node:fs');
const path = require('node:path');
const glossaryWords = require('../../articles/glossary-words');

const card = (id, term, body) => `<div class="card"><input type="checkbox" id="${id}"><div class="card-header"><label for="${id}">${term}</label></div><div class="card-body">${body}</div></div>`;

test('reads the id, the term and the definition of each card as plain text', () => {
    const html = `<p>Intro</p>${card('q1', 'A &amp; B', '\n  <b>A</b>, then <i>B</i>\n &lt;tag&gt; or .dll')}${card('q2', 'C', 'Short')}`;
    expect(glossaryWords(html)).toEqual([{ id: 'q1', term: 'A & B', text: 'A, then B <tag> or .dll' }, { id: 'q2', term: 'C', text: 'Short' }]);
});

test('cuts a long definition at the last whole word', () => {
    expect(glossaryWords(card('q1', 'A', 'one two three four'), 12)[0].text).toBe('one two…');
});

test('reads the same cards in every language of the article, each with a term and a definition', () => {
    const words = ['en', 'fr'].map(lang => glossaryWords(fs.readFileSync(path.join(__dirname, '..', '..', 'articles', `du-voc-de-dev_${lang}.html`), 'utf8')));
    expect(words[0].length).toBeGreaterThan(300);
    expect(words[0].map(({ id }) => id)).toEqual(words[1].map(({ id }) => id));
    for (const { term, text } of words.flat()) {
        expect(term).not.toBe('');
        expect(text).not.toBe('');
        expect(`${term} ${text}`).not.toMatch(/<\/|&[a-z]+;/);
        expect(text.length).toBeLessThanOrEqual(240);
    }
});
