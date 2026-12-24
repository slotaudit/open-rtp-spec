# open-rtp-spec

A draft format, written by SlotAudit (https://slotaudit.com), for one JSON file in which a licensed online casino can list, per game, the theoretical RTP (return to player) of the version it offers:

```
https://<host>/.well-known/rtp-disclosure.json
```

Many slots exist in several certified versions with different RTPs, and the casino picks the version it offers. Today the only way to see which one is to open each game and read its help screen. This file would put the same figures in one machine-readable place. It adds no new figure and no obligation.

**Status: draft 0.1 (19 December 2026). No operator publishes this file today.** Comments and corrections are welcome as issues.

## Files

- `SPEC.md`: the format and its rules.
- `schema/rtp-disclosure.schema.json`: the JSON Schema (draft 2020-12).
- `examples/example.json`: a complete example for a fictional operator.
- `cli/`: a small validator. From this folder: `cd cli && npm install`, then `node bin/rtp-disclosure-validate.mjs <host | https URL | file> [--json]`. Given a host, it fetches `/.well-known/rtp-disclosure.json`; it checks the schema and the rules in `SPEC.md` section 4 and changes nothing. Tests: `npm test`.

## Who wrote it

SlotAudit (https://slotaudit.com), which reads the RTP that licensed casinos state on their public game pages (https://slotaudit.com/casinos) and found that this takes opening one page per game. The draft is not tied to SlotAudit: anyone may implement, read or change it under its licence.

## Related

- [slotaudit-data](https://github.com/slotaudit/slotaudit-data): every counted round of every study and the casino table (CC BY 4.0)
- [rtp-changelog](https://github.com/slotaudit/rtp-changelog): the dated record of what casinos state, one file per casino
- [slotaudit-mcp](https://github.com/slotaudit/slotaudit-mcp): a read-only MCP server over the same data
- [slotauditr](https://github.com/slotaudit/slotauditr): an R package to load the rounds and replay them as sessions

All of them come from https://slotaudit.com, organisation https://github.com/slotaudit. The counted rounds and summary.csv are also on Kaggle: https://www.kaggle.com/datasets/matzekarajanov/slotaudit-counted-slot-rounds.

SlotAudit counts slot rounds in the studios' free demos and publishes every counted round as open data. Run by Matze Karajanov. No casino or studio pays for a number.

## Licence

Specification, schema and example: CC BY 4.0. Validator code: MIT. See `LICENSE` and `cli/LICENSE`.

## How to cite

SlotAudit, *RTP disclosure file, version 0.1 (draft)*, 19 December 2026, https://github.com/slotaudit/open-rtp-spec, https://doi.org/10.5281/zenodo.25420302. `CITATION.cff` has the details.
