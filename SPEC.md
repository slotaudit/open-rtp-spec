# RTP disclosure file, version 0.1 (draft)

Status: draft for comment, 19 December 2026. No operator publishes this file today. Written by SlotAudit (https://slotaudit.com).

## 1. Purpose

Studios sell many slots in several certified versions with different returns to player (RTP), and the online casino picks the version it offers. A player, a regulator or a researcher who wants to know which version a casino runs has to open each game and read its help screen.

This document describes one small JSON file in which a licensed online casino can list, per game, the theoretical RTP of the version it offers. It adds no obligation and no new figure: it puts in one machine-readable place figures that the games already show to players.

## 2. Location

The file is served at:

```
https://<host>/.well-known/rtp-disclosure.json
```

- One file per host. A casino that runs several hosts serves a file on each.
- Served over HTTPS, with `Content-Type: application/json` and UTF-8 encoding.
- It SHOULD be readable without an account, a cookie or a script, and SHOULD carry `Access-Control-Allow-Origin: *` so that it can be read from a web page.
- It SHOULD carry a cache lifetime of one day or less (`Cache-Control: max-age=86400` or shorter).

The suffix `rtp-disclosure.json` is not registered with IANA under RFC 8615. Registration would only make sense if the format came into use.

## 3. Format

The keywords MUST, SHOULD and MAY are used as in RFC 2119. The JSON Schema in `schema/rtp-disclosure.schema.json` is the normative description of the structure; this section explains it.

### 3.1 Top level

| Field | Required | Type | Meaning |
|---|---|---|---|
| `spec_version` | yes | string | `"0.1"` for this document |
| `generated_at` | yes | date-time (RFC 3339) | when the content was last produced |
| `site` | yes | URL | the origin that serves the file, for example `https://casino.example` |
| `operator` | yes | object | who offers the games on this site (3.2) |
| `contact` | no | URL | where to report an error in the file (`https:` or `mailto:`) |
| `games` | yes | array | one entry per game and configuration (3.3); may be empty |

### 3.2 Operator

| Field | Required | Type | Meaning |
|---|---|---|---|
| `name` | yes | string | the legal name of the licence holder |
| `licences` | yes | array, at least one | the licences under which the site offers games |
| `licences[].regulator` | yes | string | the regulator's name, for example `Kansspelautoriteit` |
| `licences[].jurisdiction` | yes | string | ISO 3166-1 alpha-2 code (`NL`) or ISO 3166-2 subdivision (`CA-ON`) |
| `licences[].licence_id` | no | string | the licence number as the regulator writes it |
| `licences[].register_url` | no | URL | the operator's entry in the regulator's public register |

### 3.3 Game

| Field | Required | Type | Meaning |
|---|---|---|---|
| `title` | yes | string | the game's title as the site shows it |
| `studio` | yes | string | the studio that makes the game |
| `studio_game_id` | no | string | the studio's own identifier for the game, where it has one |
| `page` | no | URL | the game's page on this site |
| `rtp_percent` | yes | number | theoretical RTP of the configuration offered, for the game's default way of playing, in percent with at most two decimals (`94.5`, not `0.945`) |
| `rtp_version` | no | string | the studio's name or code for that version |
| `modes` | no | array | the RTP of other ways of playing the game offers (3.4) |
| `jackpot` | no | object | a jackpot attached to the game on this site (3.5) |
| `jurisdictions` | no | array of strings | where this configuration is offered, if the site serves more than one jurisdiction with different versions; codes as in 3.2 |
| `effective_from` | no | date | since when this configuration has been offered |

A game that the site offers in different versions to different jurisdictions has one entry per configuration, each with its `jurisdictions`.

### 3.4 Modes

| Field | Required | Type | Meaning |
|---|---|---|---|
| `mode` | yes | string | one of `ante`, `bonus_buy`, `super_bonus_buy`, `other` |
| `label` | when `mode` is `other` | string | the name the game gives this way of playing |
| `price_times_bet` | no | number | for a bought feature: its price as a multiple of the bet |
| `rtp_percent` | yes | number | theoretical RTP of this way of playing, as in 3.3 |

### 3.5 Jackpot

| Field | Required | Type | Meaning |
|---|---|---|---|
| `name` | yes | string | the jackpot's name |
| `included_in_rtp` | yes | boolean | whether the figures above include what the jackpot pays back |
| `contribution_percent` | no | number | the share of each stake that goes to the jackpot, in percent |

## 4. Rules

1. A figure in the file MUST be the theoretical RTP of the configuration the site offers, and MUST be the same figure that the game's own information screen shows on that site. Where the two differ, the game's own screen is the one a player can rely on, and the file is in error.
2. Percentages are numbers between 0 (exclusive) and 100 (inclusive), with at most two decimals.
3. A game and configuration appears once. Two entries with the same `studio`, the same `studio_game_id` (or, without one, the same `title`) and overlapping `jurisdictions` are an error.
4. `site` MUST be the origin that serves the file. A `page` SHOULD be on the same host.
5. `generated_at` MUST change whenever the content changes, and MUST NOT lie in the future.
6. The file holds no personal data.

## 5. What the file is not

It is not a certification and not an audit. It states what the operator says it offers; it does not show what a game paid out. A reader who wants to check an entry compares it with the game's own information screen on the site.

## 6. Example

See `examples/example.json`. It describes a fictional operator on a reserved example domain, with the user-assigned jurisdiction code `XA`.

## 7. Checking a file

`cli/` holds a small validator: `node cli/bin/rtp-disclosure-validate.mjs https://casino.example` fetches `/.well-known/rtp-disclosure.json` from that host (or reads a local file) and checks the schema and the rules of section 4. It reports what it finds and changes nothing.

## 8. Changes

0.1 (19 December 2026): first draft.

Comments and corrections are welcome as issues in this repository.
