# Fan app · sign-in slideshow images

Five images for the desktop auth panel and the compact slideshow on the native and narrow-web Welcome and Log in screens.

**Export:** 4:3 JPG, saved as `apps/fan/shared/assets/auth/slide-<key>.jpg`. Keep the subject near the center
for the wider mobile crop. Store full-size originals in the ignored `originals/` folder.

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

Slide order and copy live in `apps/fan/shared/auth-slides.ts`. Both apps' `src/ui/authSlideImages.ts` files point to
the same images; Metro uses static `require()` calls, while Vite imports them as URLs.
