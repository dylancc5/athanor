# Campaign record and switching

The reading pane: hypotheses, evidence, notebook, lab proposal and run details, for either campaign.

## Sub-features
- `record.tabs`: each tab shows its content and no sections overlap
- `record.units`: binding energies are labelled eV
- `record.print`: the proposal prints whole
- `record.switch`: the other campaign loads

## How to get to it (user POV)
- The five tabs, by click or arrow keys.
- `/?tab=evidence`.
- The campaign menu in the header.
- "Print or save PDF" on the proposal.

## Driving it with Playwright
Preconditions: the server is up and `doctor` passes.
- `node $S/flows.mjs tabs` opens each tab, checks for overlap and saves the PDF.
- `node $S/flows.mjs switch` picks the other campaign and requires its event count.

## Gotchas
- Open the PDF to check print layout; the flow only proves it was written.
