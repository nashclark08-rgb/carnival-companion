# Baton style guide

Based on the Helensburgh & Districts Little Athletics Club logo: a black ring with white
lettering around a gold disc.

Baton supports more clubs, so each club's admin uploads their logo and sets two colours
(primary and accent) in **Admin → Club**. The app works out the other tokens from those
two so text always stays readable. The values below are Helensburgh's defaults.

## Colours

| Token | Hex | Use |
|---|---|---|
| `brand` (club black) | `#111111` | Top bar, main buttons, active tabs |
| `on-brand` | `#FFFFFF` | Text and icons on black |
| `accent` (club gold) | `#EBC54D` | Highlights: next-event card, badges, banners, view-as bar |
| `on-accent` | `#111111` | Text on gold (never white: white on gold is unreadable) |
| `accent-ink` | `#7A5D00` | Gold for text and links on white (6.2:1 contrast) |
| `accent-soft` | `#FCF5DD` | Pale gold panels, e.g. a PB or "you're up next" row |
| `ink` | `#1B1F24` | Body text |
| `muted` | `#5F6B7A` | Secondary text, timestamps |
| `line` | `#E3E7EC` | Borders and dividers |
| `surface` | `#F7F7F5` | Page background |

Status colours stay standard and are never replaced by club colours: green for confirmed
or approved, amber for pending, red for scratches and urgent announcements.

### The gold and Pantone

`#EBC54D` was sampled from the logo image (average of the gold disc). The nearest
Pantone Coated matches by colour distance (ΔE, lower is closer) are:

| Pantone | Pantone's sRGB | ΔE from logo gold |
|---|---|---|
| **128 C** | `#F3D054` | 4.2 (closest) |
| 141 C | `#F2C75C` | 5.8 |
| 142 C | `#F1BE48` | 6.1 |

These are **estimates**. The image is a screen file, which may have been colour-shifted,
and Pantone's own sRGB values are approximations of ink on paper. Before anything is
printed (singlets, banners), check the club's original artwork or the uniform supplier's
spec for the official Pantone number, and use a physical Pantone swatch book.
On screen, `#EBC54D` is what Baton uses.

### Contrast rules

- Black on gold: 11.4:1. Use freely.
- Gold on black: 11.4:1. Fine for the top bar logo and highlights.
- Gold on white: 1.7:1. **Never for text or icons.** Use `accent-ink` instead.
- White on gold: not allowed.

## Logo

- Use the round club logo on black or white. Keep a clear margin of at least 10% of its
  width around it. Don't recolour, stretch or crop the ring.
- In the app: the top bar shows the logo at 32 px on black; the sign-in page at 96 px.
- App icons (home screen) are generated from the logo on a black square.

## Type

- Geist (system sans fallback). Body 16 px so iPhones don't zoom into form fields.
- Headings: bold, `ink`. Page title 24 px; section title 18 px.
- Times are the most important information: show them large and tabular,
  e.g. **10:40 am**, in 12-hour format with am/pm (Australian convention).

## Components

- **Buttons**: at least 44 px tall (thumb-friendly at a track). Primary = black with white
  text. Secondary = white with a border. Destructive = white with red text.
- **Cards**: white, 16 px corner radius, 1 px `line` border.
- **Highlight card** (next event, running late): `accent` background, `on-accent` text.
- **Banners** (announcements): full width under the top bar; red for urgent, gold for
  normal.
- **View-as bar**: gold, pinned to the top, always visible while an admin views as a
  family or athlete.

## Tone of voice

Short, plain and friendly, like a good team manager: "You're on in 30 minutes: 100 m,
heat 2, lane 4." No jargon, no exclamation marks in alerts, and never a child's name in a
push notification's preview text when it isn't needed.
