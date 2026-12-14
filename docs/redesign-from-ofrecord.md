# TomeKeeper redesign: the ofRecord look (studied Dec 14, 2026)

Jesse: "I like the design that I have [in ofRecord] with the drop shadows in the log style format and the way that on
the board the Calendar view, below it it's a log instead of just hard to read rows like she has now."

Source: jessesbillz-cloud/cm-suit @ 36bea8c — tailwind.config.ts, src/ui/typeTokens.ts, src/ui/log/*, src/ui/MonthGrid.tsx,
src/ui/dayBand.ts, src/ui/StatusChip.tsx, src/ui/Card.tsx.

## The look
- **Page and cards:** a mid-gray page (#D4D8DE), and every box a white card with 16px corners, a 1px edge
  (#B9C0CA) and one soft drop (`0 0 0 1px #B9C0CA, 0 3px 10px rgba(0,0,0,.2)`). A card's head is a light band
  (#EDEEF0) with a **3px black rule** under it, and its title in bold.
- **Depth on anything you can press:** layered drop shadows. A tile is
  `0 1px 0 rgba(16,18,20,.34), 0 4px 8px -1px rgba(16,18,20,.26), 0 12px 22px -8px rgba(16,18,20,.42)`, deeper on
  hover, and pressed in on press. Primary buttons are black with a hard bottom line and a deep drop. Menus float
  highest, with a black edge.
- **Frame:** a black rail down the left, and a black top bar with a thin accent line under it. One accent color
  (ofRecord's is a deep red, rgb 201 18 53).
- **Type:** Times New Roman for every word, sized for readers in glasses (15px minimum, 17–18px body), with dark ink
  only (#0E1012 / #22252A / #33373C). No pale text and no forced capitals.
- **Status chips:** the whole pill filled in its color, the word bold, and a dark hairline inside.
- **No emojis.** Line icons only where they mean something.

## The log (the main thing he wants)
One white card that reads like a sheet, newest first:
- **A head line:** number/date sort, title, status.
- **Year line** (folds; this year open) → **month line** (folds; this month open, older months folded; sticky at the
  top while its rows scroll; shows a count) → **a day band** (a tinted strip with the day's name, every other day a
  soft blue-gray: band #F4F7FB, band head #E3E9F2) → **rows**.
- **Row:** 52px tall, with a 1px line between rows. On the left, the number in bold with small lines under it; in the
  middle, the title on one line cut with "…"; on the right, the status chip. One tap opens the item on the right
  (desktop) or full screen (phone), never an inline accordion.
- A long list in a box shows its first rows, then "N more" opens the rest in place.

## The calendar
- One month grid: each day is its own white box with a bold edge on a darker ground, the date small in the top-left
  corner, and thin status bars along the bottom (never buttons). The whole month fits a phone screen.
- Tapping a day opens **that day's list under the grid as a log** (on a phone, under its week), and its rows open
  the item. This replaces TomeKeeper's current day-detail rows.

## For TomeKeeper (to confirm with Jesse)
- Structure to carry over 1:1: cards with shadows, the log component, the calendar with the log under it, filled
  chips, depth on buttons, big readable type.
- Open question: ofRecord's palette (gray page, black rail, deep red, Times) or TomeKeeper's own (black + pink) on the
  same structure.
- The flash sales list, search/filter results, subscriptions and library all become logs grouped by month and day.
