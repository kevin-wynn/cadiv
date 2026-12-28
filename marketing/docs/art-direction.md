# Cadiv marketing

A rider wants to see what Cadiv can tell them after a Strava sync and how to run it on their own server. The moving peloton sets the pace for five pages of cycling photography, illustrated data and hands-on demos. Each page uses the same slanted lettering, chalk and orange palette, navigation and finish.

## The climb

The road runs across the letters. The 37 riders are instanced meshes, with independent pedalling, lean, steering and projected shadows. The camera projects the centre line from the forest still onto the ground. The road mask lets the lettering show through the tarmac. The riders pass above both layers. The phone gets a tighter view of the middle bend. Scroll to leave the lettering behind.

The RPM dial follows the crank of a rider averaging 87 rpm. It pauses the bunch. View film opens a silent 20-second render without the lettering. The [film](../public/cadiv-ascent.mp4) is a composite, with no real drone footage. The source is in `src/scripts/peloton.ts` and `crank.ts`. The transparent [still](../assets/pack.png) is the frame at 3 seconds. The film uses 500 frames at 25 fps.

`src/scripts/ascent.ts` loads Three.js only when in view, limits resolution, renders the visible crop and pauses offscreen or while the film plays. With no WebGL2 the browser can play the same film. Reduced motion, disabled JavaScript, failed load or context loss leave the composed still and usable links. The film is available by choice with reduced motion.

## The ride

The orange elevation profile cuts the landscape. Tap or drag to change the coaching note. Left and right move one kilometre, Shift adjusts by 100 m, Home and End jump to the start and finish. Arrows switch rides and retain each position. The 52-tooth chainring around the club ride turns with scroll where supported. Reduced motion removes the turning, photo wipe and smooth scrolling.

The three examples and feedback in `src/data/rides.ts` are illustrative. This is a marketing interaction. It makes no calls to the app or Strava. Without JavaScript the opening sample, advice, native navigation, film link and setup guide remain available.

## Beyond the homepage

**Features** opens on a [sprinter](../assets/sprint.png). Drag across the last minute of a sample race or use the arrow keys to compare power at different points. The data lives in `src/data/sprint.ts`. Five voices give feedback on the same climb further down the page.

**Integrations** follows an orange line up a Three.js relief map. The climb takes 4.5 seconds. Replay brings a partly hidden summit back into view. On phones and portrait tablets the map takes the space between the introduction and the controls. As the reader scrolls, a line links the four sources. It adapts to the position of each heading as the text wraps.

**Mobile** opens on a phone tucked into a [jersey pocket](../assets/pocket.png). Open the ride in the sample feed, swipe between screens or use the buttons to move through Feed, Ride, Training and Coach. The screens use illustrative data from the same ride as the homepage.

**Self-host** opens with an eleven-speed cassette. Select the control to separate the sprockets and put them back together. The installation guide below pulls its sample files from the same sources as the downloads.

The two Three.js scenes live in `src/scripts/terrain.ts` and `src/scripts/cassette.ts`. Both settle after the opening animation. Check the running canvas against the still in a 1512 × 828 browser at 2× device pixel density. The backing buffer may be larger, but the displayed edges should line up. Reduced motion, disabled JavaScript and unavailable WebGL leave the [route](../assets/terrain.png) and [cassette](../assets/cassette.png) visible as still renders.

## Lettering, color and photography

Custom slanted [Cadiv lettering](../src/components/Wordmark.astro), Manrope, system Times italic and monospace type for commands. Warm white (#F6F3E7), charcoal (#101410) and the orange (#FF592A) shared by the crank, profile, chainring and closing invitation.

- [Forest road](../assets/bends.png), [Girona](../assets/forest.png), [mountain pass](../assets/dolomites.png), [sprint](../assets/sprint.png) and [jersey pocket](../assets/pocket.png) are built-in ImageGen stills. [Full prompts](image-prompts.md) are included. The road mask in `public/images/asphalt.svg` and camera coordinates in `peloton.ts` fit this particular road.
- [Curitiba race](../assets/ride-pack-01.jpg) is from Cadiv’s original collection, photographed by [Maico Amorim](https://unsplash.com/photos/two-persons-riding-on-bicycles-SJWPKMb9u-k).
- [Club ride](../assets/ride-pack-03.jpg) is also from the original collection, photographed by [Tuvalum](https://unsplash.com/photos/two-bicyclists-riding-down-a-road-in-the-mountains-Y8_P3yjAmOk). The watermarked photo in the original project was excluded.

The public marketing site ships separately from the web client and server in the Docker image.
