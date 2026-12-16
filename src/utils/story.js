// Tagged template for multi-line story text in src/levels.js.
//
//   storytext: story`
//     First paragraph, all on one line (turn on word wrap with Alt+Z to read it). Use 'quotes' and "quotes" freely.
//
//     A blank line starts a new paragraph.
//   `,
//
// Each line is trimmed. A stray line break inside a paragraph is harmless: those lines are joined with a space,
// and paragraphs are joined with a blank line ('\n\n'), which is the format
// the station's story panel expects. Leading and trailing blank lines are
// dropped.
export function story(strings, ...values) {
  const text = strings.reduce((out, s, i) => out + s + (i < values.length ? values[i] : ''), '');
  return text
    .split(/\n\s*\n/)
    .map((para) => para.split('\n').map((line) => line.trim()).filter(Boolean).join(' '))
    .filter(Boolean)
    .join('\n\n');
}
