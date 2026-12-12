# Fan app · sign-in slideshow images

Five images for the left panel of Welcome / Log in / Sign up on desktop (`apps/fan/fan-web/src/desktop/AuthSlides.tsx`).

**Export:** 1600 × 1200 px (4:3), WebP or JPG, saved as `apps/fan/fan-web/src/assets/auth/slide-<key>.webp`.
The bottom third sits under a dark gradient, so the subject can sit anywhere in the upper two thirds.

The prompts describe a mood, not objects: specific props (QR codes, wristbands, glowing UI) are what makes generated
images look fake. Stock photos of real concerts work just as well.

**Add to every prompt:**
> Candid documentary concert photography, shot on a 35 mm camera with available stage light, natural film grain,
> slight motion blur, dark and moody, muted colours, real and imperfect, not staged. No text, no logos.

**Negative prompt (if the tool supports it):**
> CGI, 3D render, illustration, neon glow, perfect symmetry, plastic skin, posed models, text, logo, watermark,
> oversaturated, HDR

| Key | Slide | Prompt |
|---|---|---|
| `tickets` | Your tickets, always with you | People arriving at a small concert venue at night, queue at the door, warm light spilling out onto the street. |
| `night` | Make it a night | Friends at a late-night club after a concert, laughing, drinks in hand, low warm light and haze. |
| `moments` | Find yourself in every show | A crowd at a concert seen from the side of the stage, arms up, lights cutting through the haze. |
| `loyalty` | Perks that grow with you | Fans at the front row against the barrier, close to the stage, lit by the stage lights. |
| `artists` | Never miss an artist you love | A musician on stage seen from behind, the crowd in front blurred, stage lights in the distance. |

When the images are ready, put them in `src/assets/auth/` and import them into the `SLIDES` list in `AuthSlides.tsx`.
Until then each slide shows a placeholder.
