# Session handoff — 2026-10-22

## Scope and current state

Created a new, independent portfolio in `/Users/vothanh/Documents/playground/portfolio`; no changes were made to `video-studio`.

The owner requested Next.js, reusable template/library components and a technology blog; any future backend must be Go. The current version uses Next.js with shadcn/ui Nova (Radix), Tailwind, Fontsource fonts and a Markdown blog. It is local only, with no deployment or database.

The owner supplied `VoTrungThanh_Golang_Backend_Engineer.pdf`. The portfolio now presents Võ Trung Thành as a Golang Backend Engineer based in Ho Chi Minh City, with 2+ years of experience at Fclick Solutions (April 2024–present), FPT Polytechnic education (2021–2023), and skills transcribed from the CV.

The two real project pages are `/projects/giup-viec-nhanh` and `/projects/butl`. Giúp Việc Nhanh includes six Go services, ordering/dispatch, Partner APIs, outbox webhooks and ZaloPay. BUTL describes contributions to Java Spring → Go migration while preserving MySQL/client compatibility. Diagrams are explicitly conceptual, not screenshots or private infrastructure. Roles and metrics must remain grounded in the CV.

The contact email and LinkedIn were copied from the CV. No GitHub profile was invented. The exact original PDF is bundled under `public/cv/` for the download link; its phone number is not repeated in HTML. No external deployment occurred. Blog articles remain clearly labeled samples and have not been attributed to the owner.

## Verification

- ESLint and TypeScript passed.
- Production build passed using Webpack. The standard build command is `npm run build`.
- Turbopack production CSS compilation failed when its internal process attempted to bind a local port in the restricted execution environment. Standard PostCSS and Webpack build work; do not reintroduce a workaround that disables validation.
- Browser checked at 502px viewport width: homepage, project previews, mobile Sheet navigation, article reading, Markdown syntax highlighting, light/dark switching, accent-insensitive Vietnamese search and category filtering.
- The homepage content width matched its viewport width (no horizontal overflow). Wider desktop layouts have CSS breakpoints but were not visually verified at a wide viewport.
- `npm audit --omit=dev` reported zero vulnerabilities. The full audit reported nine high-severity findings in development dependencies (shadcn/ESLint transitive glob tooling). Automated suggestions involved incompatible downgrades; these were not applied.

## Next step

Review the personalized copy and replace sample Blog posts with the owner's articles. If browser-based publishing is desired, build its authenticated backend in Go. Keep indexing disabled until the owner requests deployment and configures the canonical domain.

Post-CV checks: ESLint/TypeScript and production build passed. Browser verified the updated hero, CV download target, case study content and conceptual diagrams at 502px, with no homepage horizontal overflow. The downloadable PDF has the same SHA-256 hash as the supplied original.

The preview used port 3100 to avoid conflicts with other projects. Start it with `npm run dev -- --port 3100`.

## Latest visual refinement

The owner requested Go blue and fewer quotes. Replaced the olive palette with Go blue and accessible darker blue text/button colors across light/dark themes, diagrams and favicon. Replaced motivational headings with direct section labels and the owner’s name/role. Removed decorative hero notes, the Blog closing quote and the coffee footer slogan.

Verification for the blue refinement: ESLint/TypeScript and production build passed. Browser checked homepage at 1280px in light/dark modes and the simplified Blog page; no horizontal overflow. Latest screenshot: `docs/preview-desktop.png`. The existing server on port 3100 was reused without restarting it.

## Personal visual direction — pixel room

The owner chose a minimal, low-color professional profile with one personal centerpiece: a small cozy pixel room. Replaced the homepage’s oversized graphics and project covers with a compact resume layout. Added a canvas room (desk left, balcony ahead, bed right), a pixel character, warm lighting, furniture, plants and a fictional routine based on UTC+7. The room has pause, preview (08:00/12:00/18:00/23:00), return-to-live and an expandable schedule. It is explicitly labeled simulated, not real presence. Lighting follows Vietnamese time independently from site theme. Reduced-motion and hidden-tab behavior stop the animation loop. No game engine or downloaded image assets were added.

Sources: `components/pixel-room.tsx`, `lib/room-schedule.ts`, `lib/pixel-room.ts`. The routine is illustrative, not an assertion about the owner’s real habits. Keep all existing CV facts and Blog functionality.

Verification: `npm run check`, `npm test` (three schedule/timezone/lighting tests), and the production build passed. Browser checked the 08:00 work, 12:00 lunch, 18:00 balcony and 23:00 sleep previews, pause/resume, the expandable routine and return to live UTC+7. No browser errors were reported. At 1280px, content width matched viewport width. The latest `docs/preview-desktop.png` shows the actual-time night room and minimal profile. The existing server on port 3100 was reused; no service restart or new backend was needed.

## Japanese room refinement

The owner requested Japanese styling, a slightly narrower room, a desk flush against the left wall, balcony flowers and sharper artwork. Reworked the scene to a 320×288 logical grid with a 448px display cap. Added tatami, a low chabudai table and cushion, a low indigo bed, shoji-style balcony framing, paper lanterns, bonsai and flower planters. Rotated the desk vertically against the left wall and moved the chair/working pose to face left. The supplied illustrated portrait informs the character’s tousled dark hair, black glasses and navy hoodie.

Sharpness: integer-aligned artwork primitives and 2× offscreen rendering, no fractional plant rectangles/vector strokes/font Z glyphs/blurred light gradients. The visible canvas matches physical CSS×DPR pixels and receives a nearest-neighbor copy; resize observation redraws even when animation is paused. Schedule, UTC+7 behavior and pause/preview controls remain unchanged.

Japanese-room verification: ESLint/TypeScript, the three schedule tests and production build passed. Browser checked the night/default, 08:00 working, 12:00 lunch and 18:00 balcony states, along with return to live time. The visible canvas measured 446×401.4 CSS pixels and 892×803 backing pixels at DPR 2, confirming physical-pixel alignment. No browser errors were reported. `docs/preview-room-japanese.png` shows the daytime preview. Reused the existing server without restarting it.

## Furnishing and art handoff

The owner requested a more furnished room, a desk tight to the upper corner and a bed tight to the lower corner with its head facing inward. Moved the desk/chair upward, rotated the bed horizontally into the lower-right corner with pillow/headboard at the left (interior-facing) end, reduced the tatami width to maintain clearance, and adjusted the work pose, bedside lamp, sleep Zs and walking aisle. Added a memo board, right-wall cabinet/books/record player, hanging jacket, linen basket, low bookcase, plant, backpack, slippers and wastebasket.

The owner offered to use Google Flow for better visual quality. Prepared `docs/FLOW_ROOM_ART_BRIEF.md` for an approved empty-room image, consistent lighting variants and optional ambient loops. No files were uploaded to Flow and no generated assets are integrated yet. Recommend approving room art before generating full clips so the UTC+7 character routine remains controllable.

Furnishing verification: ESLint/TypeScript, the three schedule tests and production build passed. Browser checked the new upper-left work position and the inward-facing sleeping pose on the horizontal lower-right bed; no browser errors were reported. `docs/preview-room-japanese.png` is the latest daytime screenshot and can be used as a composition reference when preparing Flow art.

## Bed direction correction

The owner clarified that the bed must be vertical, not horizontal: pillow/headboard at the bottom, opposite the balcony; feet point upward toward the balcony. Corrected the drawing, kept it in the lower-right corner, shortened the nearby cabinet and moved the linen basket to avoid overlap. Updated the Flow brief to explicitly request STILL IMAGES first and to use north/south layout instructions; video is a separate later step. This correction supersedes previous horizontal-bed directions.

## Latest bed/cabinet layout

The owner moved the bed to the UPPER-RIGHT corner and reversed its previous direction: pillow/headboard at the TOP, feet downward. The cabinet now sits BELOW the bed, flush against the right wall. Shortened the bed slightly to preserve clearance, adjusted the bedside light/sleeping pose/Zs, and moved the linen basket beside the lower cabinet. Updated the Flow still-image brief and accessibility description. This layout supersedes previous lower-right-bed directions.

## 2026-10-23 — First Flow work video

Replaced live canvas with the owner's second 8-second Flow clip. Removed 240px of side padding on each side, keeping the full 800×720 room. Stripped audio, enabled faststart, extracted a first-frame poster. Native video loops with pause/play, UTC+7 clock, reduced-motion and hidden-tab handling. No other activity clips exist yet, so the caption explicitly labels a work scene without time-dependent activity claims. Prior schedule/canvas sources remain unused for reference. Browser verification confirmed full-room framing and play/pause; screenshot: `docs/preview-room-video.png`. ESLint, TypeScript, existing 3 schedule tests and production build passed. Character head-turn and subtle generated drift remain; seamlessness is not guaranteed.

## Static sleep scene

Owner chose a still image for sleep to avoid generated breathing/leaf artifacts. The room now selects the approved sleep PNG at 23:00–06:00 UTC+7 via the existing schedule. CSS removes only the image side padding. Video unmounts and playback controls hide while sleeping; the effect restarts correctly when the work video returns. Other activity assets are pending.

## Coffee video integration

Added owner's 8-second coffee clip with side padding cropped and audio removed, plus first-frame poster. Scheduled for 07:00–08:00 and 12:00–13:00 UTC+7; daylight clip is not used for dinner. Added labeled coffee preview and return-to-current-time controls. Scene keys and playback effect dependencies ensure source remounts and playback follows scene changes. Browser checked coffee preview, pause, return to static sleep and repeated preview. Screenshot: `docs/preview-room-coffee.png`. Check, three existing schedule tests and production build passed. Slight generated room drift remains in the source clip.

## All scenes switched to stills

Owner requested all room scenes be static. Work and coffee now use their approved original PNGs, matching the sleep still. Removed video playback lifecycle, refs, state and play/pause UI. Retained UTC+7 scene selection and added a three-scene preview cycle plus reset. MP4 assets remain saved but unused. No new balcony or reading art was created in this change.

## Complete still-image routine

Generated and saved four additional matching room stills: morning balcony, evening balcony, dinner and reading. Morning, dinner and reading derive from the owner's supplied coffee still; evening balcony derives from the morning variant. `roomSceneAt` resolves the existing schedule to all seven available scenes. Preview cycles all seven chronologically with a reset. No live video/canvas. Added tests for every scene boundary including midnight normalization. Check, four tests and production build passed. Browser cycled all seven scenes and reset to current time; visual checks covered new art on desktop/mobile widths. Screenshot: `docs/preview-room-reading.png`. Small object/detail differences between generated images remain.

## Loading state and seven rain variants

Removed the initial 08:00/work fallback. SSR and initial client output now render only a fixed 10:9 loading frame until UTC+7 time resolves. Keyed `RoomArtwork` hides each image until Next Image load completes, with aria-busy/status and a readable error state. Confirmed actual localhost SSR contains the loading message and no default image tag. Clock and scene previews remain independent.

Generated seven matching rainy PNG edits and saved `room-{scene}-rain-v1.png` assets for all activity/time variants. Introduced `lib/room-scenes.ts` catalog with clear/rain paths and preview order. Weather toggle is manual visual weather, defaults clear, with no live weather API/geolocation. Rain stays outside; interiors are dry. Existing art and source generations are preserved. Some small generated details differ.

Validation: ESLint/TypeScript, all five tests (including 14 asset existence/coverage checks), production build, browser cycling all seven rain variants, clear/rain toggle and reset to actual schedule passed. Verified ready=true and aria-busy=false after image load. SSR validation required local network sandbox approval. Screenshot: `docs/preview-room-rain.png`.
