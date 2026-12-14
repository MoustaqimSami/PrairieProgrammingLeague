// Reads tabs of the attendance Google Sheet as rows of text cells.
//
// The sheet is shared as "anyone with the link can view", so Google's CSV export works
// without signing in. The sheet's id is the link, so it is kept in a secret
// (ATTENDANCE_SHEET_ID), never in this public repository.
//
// headers=0 stops Google from guessing header rows and merging them together.
export async function readSheetTab(sheetId, tab) {
  const url =
    `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq` +
    `?tqx=out:csv&headers=0&sheet=${encodeURIComponent(tab)}`;
  const res = await fetch(url, { redirect: 'follow' });
  const text = await res.text();
  // A private sheet answers with Google's sign-in page instead of CSV.
  if (!res.ok || /^\s*</.test(text)) {
    throw new Error(`could not read the "${tab}" tab (HTTP ${res.status}). Is the sheet shared by link?`);
  }
  return parseCsv(text);
}

// A small CSV reader: commas, quoted cells, "" for a quote inside a quoted cell,
// and line breaks inside quoted cells.
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
