# Adding real prayer clips to Learn Salah

1. Film or photograph each posture below. Use only people who have agreed; for a child, their parent or guardian must agree.
2. Name each file after the posture and put it in `media/salah/girl/` or `media/salah/boy/`.
3. Run `node scripts/build-salah-media.mjs`, then reload the app.

| File name | What it shows |
|---|---|
| `stand` | Standing upright, arms at the sides |
| `takbir` | Raising both hands to the ears or shoulders |
| `folded` | Standing, right hand over left on the chest |
| `ruku` | Bowing: back level, hands holding the knees |
| `sujud` | Prostrating: forehead, nose, palms, knees and toes on the floor |
| `sit` | Sitting between the two prostrations |
| `tashahhud` | Sitting, raising the right index finger (uses `sit` if missing) |
| `salam-right` | Sitting, turning the head to the right |
| `salam-left` | Sitting, turning the head to the left |

## Filming tips
- Formats: `.mp4` or `.webm` video, or `.jpg`, `.png`, `.webp` photos.
- Film from the side, at the person's waist height, with the phone held sideways and not moving. For the two salam shots, film from the front.
- Keep the same place, clothes and distance in every shot, with a plain background and good light.
- A clip should start just before the movement and end holding the posture, about 2 to 4 seconds. It plays once and stays on the last frame.
- Sound is muted; the app plays the recitation.
- Keep each file under about 2 MB (720p is enough).
