const sourceUrl = 'https://raw.githubusercontent.com/General1337/RimworldMP-Compatibility/main/COMPATIBILITY.md';
const workshopUrl = 'https://steamcommunity.com/sharedfiles/filedetails/?id=';
const resultLimit = 12;
const form = document.querySelector('#mod-search');
const input = document.querySelector('#mod-name');
const status = document.querySelector('#search-status');
const results = document.querySelector('#results');
const entityDecoder = document.createElement('textarea');
let indexRequest;

function plainText(markdown) {
  return markdown.trim().replace(/&(?:#[xX][0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, entity => {
    entityDecoder.innerHTML = entity;
    return entityDecoder.value;
  });
}

function readIndex(markdown) {
  const entries = new Map();
  const sections = markdown.split(/^##\s+([^\r\n]+)\r?\n/gm);
  // Read only the published Workshop rows, leaving notes and evidence in the source list.
  const workshopRow = /^(?:\|\s*|-\s+)\[([^\n]+?)\]\(https:\/\/steamcommunity\.com\/sharedfiles\/filedetails\/\?id=(\d+)\)(?:\s*\|([^|]+))?/gm;
  for (let offset = 1; offset < sections.length; offset += 2) {
    const heading = sections[offset].trim();
    const section = sections[offset + 1];
    const isProvisional = heading.startsWith('Provisional results');
    const usesStatusColumn = heading === 'Mods with known issues' || isProvisional;
    const defaultStatus = {
      'Works in testing': 'Works in testing · tested features only',
      'Community-clean': 'Community-clean · full testing pending',
    }[heading];
    if (!usesStatusColumn && !defaultStatus) continue;

    for (const [, name, id, statusColumn] of section.matchAll(workshopRow)) {
      if (entries.has(id)) continue;
      const modStatus = usesStatusColumn ? plainText(statusColumn ?? '') : defaultStatus;
      if (!modStatus) continue;
      entries.set(id, { id, name: plainText(name), status: modStatus });
    }
  }
  if (!entries.size) throw new Error('Compatibility list format changed.');
  return Array.from(entries.values());
}

function getIndex() {
  indexRequest ??= fetch(sourceUrl).then(response => {
    if (!response.ok) throw new Error(`Compatibility list returned ${response.status}.`);
    return response.text();
  }).then(readIndex).catch(error => {
    indexRequest = undefined;
    throw error;
  });
  return indexRequest;
}

function showMatches(index, query) {
  const terms = query.toLowerCase().split(/\s+/);
  const exactId = query.match(/^(\d+)$/)?.[1] ?? query.match(/[?&]id=(\d+)/)?.[1];
  const matches = index.filter(({ id, name }) => {
    if (exactId) return id === exactId;
    const lowerName = name.toLowerCase();
    return terms.every(term => lowerName.includes(term));
  });
  const lowerQuery = query.toLowerCase();
  matches.sort((left, right) => {
    const leftStarts = left.name.toLowerCase().startsWith(lowerQuery);
    const rightStarts = right.name.toLowerCase().startsWith(lowerQuery);
    return Number(rightStarts) - Number(leftStarts) || left.name.localeCompare(right.name);
  });

  for (const mod of matches.slice(0, resultLimit)) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    const detail = document.createElement('span');
    link.href = workshopUrl + mod.id;
    link.textContent = mod.name;
    detail.textContent = mod.status;
    item.append(link, detail);
    results.append(item);
  }

  results.hidden = matches.length === 0;
  if (!matches.length) {
    status.textContent = 'No entries found. This mod may still be untested or listed under another name.';
  } else if (matches.length > resultLimit) {
    status.textContent = `Showing ${resultLimit} of ${matches.length} matches. Add another word to narrow the search.`;
  } else {
    status.textContent = matches.length === 1 ? '1 match' : `${matches.length} matches`;
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const query = input.value.trim();
  results.replaceChildren();
  results.hidden = true;
  if (!query) {
    status.textContent = 'Enter a mod name or Steam Workshop ID.';
    input.focus();
    return;
  }

  status.textContent = 'Searching the compatibility list…';
  try {
    const index = await getIndex();
    if (input.value.trim() !== query) return;
    results.replaceChildren();
    showMatches(index, query);
  } catch {
    if (input.value.trim() !== query) return;
    status.textContent = 'Search is unavailable. You can still open the full list below.';
  }
});

input.addEventListener('input', () => {
  results.replaceChildren();
  results.hidden = true;
  status.textContent = '';
});

form.hidden = false;
