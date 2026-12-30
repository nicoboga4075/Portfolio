// The words of the glossary of the "Du voc de dev" article, read from its source page: the id of the card (#q12), its term and the start of its definition as plain text, for api/glossary_<lang>.json and the word of the day of the Android app (js/word-of-day.js).
const entities = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ', '&amp;': '&' };

// The text of a piece of HTML, its tags left out, on one line
function plainText(html) {
    return html.replaceAll(/<[^<>]*>/g, ' ').replaceAll(/&(?:lt|gt|quot|#39|nbsp|amp);/g, entity => entities[entity]).replaceAll(/\s+/g, ' ').replaceAll(/ (?=[,.)](?:\s|$))/g, '').trim();
}

// Cut at the last whole word under max characters, with an ellipsis
function shorten(text, max) {
    if (text.length <= max) {
        return text;
    }
    return `${text.slice(0, text.lastIndexOf(' ', max - 1))}…`;
}

// What stands between two marks of a text, the end of the text when the second one is missing
function between(text, start, end) {
    return text.split(start)[1].split(end)[0];
}

function glossaryWords(html, max = 240) {
    return html.split('<input type="checkbox" id="').slice(1).map(card => ({
        id: card.split('"')[0],
        term: plainText(between(card, '<label', '</label>').split('>').slice(1).join('>')),
        text: shorten(plainText(between(card, '<div class="card-body">', '</div>')), max)
    }));
}

module.exports = glossaryWords;
