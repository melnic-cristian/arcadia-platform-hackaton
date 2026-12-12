# Fan app · photo packs for artists, events and releases

The Fan app (web and iOS/Android) shows initials wherever a photo belongs. These are the photos that replace them:
per artist a portrait, a profile cover, the latest release cover, and one photo per event. All artists, venues and
shows are fictional (SEED.md); ids are the seed ids, the same in every environment. Photos are wired in
`packages/ui/src/photos.ts` (files in `packages/ui/images/`).

## Formats

| Photo | Where it shows | Format | Text in the image |
|---|---|---|---|
| Portrait | Round avatar everywhere | square 1:1 | no |
| Profile cover | Artist page header | wide 2:1, subject in the middle third | no |
| Release cover | "Latest release" card (never cropped) | square 1:1 | yes, artist + title, like a real record |
| Event photo | Cards, calendar rows, event page header, checkout | landscape 3:2, subject centred | no: the app writes the name, date and venue over it and crops it to several shapes |

## How to generate (Gemini)

One conversation per artist: first message = the artist's style block + the portrait prompt; then cover, release
cover and events in the same conversation ("same person, same style"), so the face and the look stay consistent.
Ask for 3 variants each time and keep one.

## Mira Vale · indie pop · `e57eb7bb-bbc1-dfb9-de5e-39e9334fe9a2`

Done in a separate conversation (editorial studio, dark, one warm accent): portrait ✓, cover 2:1, release
"Paper Lanterns", events Arena Hall București (Tour closing night) and Sala Polivalentă Iași (Spring show).

## KOSTA · electronic / club · `65a4a81a-78a0-1411-a058-582326cff793`

**Style block (first message):**
> I'm making the official press and artwork set for a fictional Romanian electronic producer and DJ called KOSTA.
> Every image in this conversation keeps the same look: high-end editorial club photography pushed into artwork,
> strobe light frozen mid-flash, long-exposure light trails, chromatic aberration and RGB split at the edges, chrome
> and wet reflective surfaces, heavy grain, acid green and infrared red against deep black, a slightly psychedelic,
> late-night 4 am feeling. It must still read as a real photograph with real skin texture, not CGI.

| File | Format | Prompt |
|---|---|---|
| `artist-kosta-portrait.jpg` | 1:1 | Portrait of a man in his late twenties, shaved head, silver chain, black mesh top, face lit by a single acid-green strobe from below, eyes closed, sweat on his skin, light trails smeared behind him. No text. |
| `artist-kosta-cover.jpg` | 2:1 | Wide shot of him behind the decks in an industrial club, arms raised, frozen in a strobe flash, laser beams cutting through thick haze, the crowd as a smear of motion blur in front. Him in the middle third. No text. |
| `release-kosta-club-volta.jpg` | 1:1 | Album cover for the single "Club Volta" by KOSTA: an empty dance floor at 4 am seen from above, one beam of infrared light, glitch artefacts and scan lines across the image, the words "KOSTA — CLUB VOLTA" in a stretched chrome techno typeface at the bottom. |
| `event-kosta-buc.jpg` · Club Volta, București · `33333333-3333-4333-8333-333333333333` | 3:2 | Him in the middle of a packed underground club, crowd pressed around the booth, hands in the air, strobes and acid-green lasers, sweat and haze, extreme energy. Centred. No text. |
| `event-kosta-tm.jpg` · Sala Capitol, Timișoara · `7d7099ca-cc15-85b0-9639-317c9e304d09` | 3:2 | Him on a stage inside an old ornate theatre with gilded balconies, the balconies washed in infrared red and green lasers, double exposure of the crowd over the architecture, psychedelic but elegant. Centred. No text. |

## SILVA · alt-folk · Chișinău · `0865c979-a7d6-37be-8e35-5c03f0c1e08c`

**Style block (first message):**
> I'm making the official press and artwork set for a fictional alt-folk singer from Chișinău called SILVA. Every
> image in this conversation keeps the same look: analog medium-format film with light leaks and film burns, double
> exposures with forests, linden trees and winter fog, pressed dried flowers and hand-painted texture on the print,
> warm sepia and deep forest green, dreamy and slightly psychedelic, like a folk record from a parallel 1970s. It must
> still read as a real photograph with real skin texture, not CGI.

| File | Format | Prompt |
|---|---|---|
| `artist-silva-portrait.jpg` | 1:1 | Portrait of a woman in her early thirties with long dark hair, wool coat, holding an acoustic guitar by the neck, double exposure of bare linden branches over her face, warm light leak across one corner. No text. |
| `artist-silva-cover.jpg` | 2:1 | Wide shot of her standing in a foggy field at dawn in a long coat, guitar on her back, a film burn bleeding orange in from the edge, a forest double-exposed across the sky. Her in the middle third. No text. |
| `release-silva-ash-and-linden.jpg` | 1:1 | Album cover for "Ash & Linden" by SILVA: her face in profile merged with a winter linden tree in a soft double exposure, pressed dried flowers along the bottom edge, the words "SILVA" and "Ash & Linden" in a hand-lettered serif at the top, worn paper texture. |
| `event-silva-buc.jpg` · Sala Mare, București · Winter show · `22222222-2222-4222-8222-222222222222` | 3:2 | Her on a theatre stage in a single warm spotlight, snow falling inside the beam, the seated audience in coats and scarves as soft silhouettes, a film burn glowing at one edge, intimate winter-night mood. Centred. No text. |

## The Northline · indie rock · Cluj-Napoca · `7f1e5821-86bf-1764-f539-26a0a1bad6af`

**Style block (first message):**
> I'm making the official press and artwork set for a fictional four-piece indie rock band from Cluj called The
> Northline. Every image in this conversation keeps the same look: pushed 35 mm film with heavy grain and motion blur,
> halftone and risograph print texture, light leaks, torn-poster edges, burnt orange and red against black, raw and
> loud, a little psychedelic, like a gig poster photographed and printed. It must still read as a real photograph with
> real skin texture, not CGI.

| File | Format | Prompt |
|---|---|---|
| `artist-the-northline-portrait.jpg` | 1:1 | Group portrait of four musicians in their late twenties squeezed into a narrow rehearsal room, amps and cables behind, one sitting on a kick drum, all staring into the lens, red light leak across them, halftone grain. No text. |
| `artist-the-northline-cover.jpg` | 2:1 | Wide shot of the four of them on a mountain road at night beside an old van, headlights flaring into the lens, motion-blurred, orange light leak, risograph texture. The band in the middle third. No text. |
| `release-the-northline-northbound.jpg` | 1:1 | Album cover for "Northbound" by The Northline: a long empty road heading into dark mountains at night, a single pair of tail lights, halftone print texture in burnt orange and black, torn paper edge, the words "THE NORTHLINE" and "NORTHBOUND" in bold condensed letters. |
| `event-northline-cluj.jpg` · BT Arena, Cluj · `7e750888-248d-1ea0-9c6c-28dd5d1514fa` | 3:2 | The band on a huge arena stage seen from the back of the crowd, thousands of hands up, a wall of orange and red lights, motion blur and halftone grain, hometown-show euphoria. Centred. No text. |
| `event-northline-buc.jpg` · Arena Hall, București · `44444444-4444-4444-8444-444444444444` | 3:2 | Close, low angle at the front of the stage: the guitarist mid-jump, hair flying, the crowd crushing the barrier below, red stage light and smoke, light leak, raw and loud. Centred. No text. |
