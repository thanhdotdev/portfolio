# Generated room art

- Asset: `public/room/japanese-room-day-v1.png`
- Generated with the built-in ChatGPT ImageGen tool, not a CLI/API fallback.
- Prompt: `docs/ROOM_IMAGEGEN_PROMPT.md`.
- Intended use: a richer empty-room background for the personal portfolio.
- Layout: left-wall desk in the upper-left area, flowered balcony ahead, vertical bed in the upper-right with pillow at the top, storage cabinet below along the right wall.
- Status: saved for visual review; the live room still uses the existing canvas artwork. This single daytime asset has not yet replaced the time-dependent scene or been aligned with the animated character.
- Before integration: create matching lighting variants with invariant furniture/camera geometry and adapt the character positions, scale and occlusion to this perspective. Keep original generations and version assets non-destructively.

## First live work video

- Owner input: `Animate_pixel_art_typing_breathing_20261023014013.mp4`, 8 seconds, 1280×720, 24 fps.
- Live asset: `public/room/room-work-v1.mp4`; central 800×720 crop removes only side padding, audio stripped, H.264 CRF 18, faststart.
- Poster: `public/room/room-work-v1.jpg`, extracted first frame.
- Full room remains visible. Character occasionally turns its head; subtle scene drift and a non-perfect loop remain possible. No retiming or crossfade was applied.
- Replaces the rendered canvas entirely. Other activity videos are not yet available; UI labels the work clip honestly.

## Coffee clip

Owner input: `Man_drinking_morning_coffee_loop_20261023022022.mp4`, 8 seconds, 1280×720. Live `room-coffee-v1.mp4` removes 240px side padding each side, strips audio, H.264 CRF 18 with faststart; matching JPEG poster extracted. Visible slow sip; minor generated scene drift remains. Scheduled for morning coffee and lunch break, not dinner because the lighting is daytime.

## Complete static scene set

The portfolio’s clear work (`room-work-flow-16x9-v1.png`), coffee (`room-coffee-flow-16x9-v1.png`), and sleep (`room-sleep-flow-16x9-v1.png`) scenes reuse the approved original stills recorded in the session handoff.

All live scenes are now still images. Added `room-balcony-morning-v1.png`, `room-balcony-evening-v1.png`, `room-dinner-v1.png` and `room-read-v1.png` via built-in ImageGen, based on the owner-supplied approved coffee room. The evening balcony uses the new morning balcony as its edit target for consistent pose. Each retains full-room framing and charcoal side padding; the site displays only the central room. Small generated details can differ between scenes. Original MP4s are retained but unused.

## Rain variants

Created seven `room-{scene}-rain-v1.png` stills with built-in ImageGen, each editing the matching clear image. Scene names: balcony-morning, coffee, work, balcony-evening, dinner, read, sleep. Preserved poses, indoor furniture and framing; rain and wet surfaces are outside. Time-specific lighting remains morning/day/twilight/night. Small generated detail differences remain. `lib/room-scenes.ts` declares clear/rain asset pairs; weather is manually selected, not a live weather reading. All generation sources remain saved.
