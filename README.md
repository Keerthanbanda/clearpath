# ClearPath

**The nearest exit isn't always the fastest way out.**

ClearPath is an interactive lab for learning about evacuation drills. Build a made-up
school, sound the alarm, and see how its doors, exits and crowds change the result.

Built for Cosmo Hacks 2026 (theme: Tech for Student & Community Life).

## What you can do

1. **Start** with one of three sample buildings, or a drawing of your own made-up plan
2. **Review** what ClearPath found in the drawing, and fix it in the studio
3. **Explore** the building in 3D, as a flat plan, or by walking through it
4. **Run the drill** with every student in the building. Close exits or block a hallway while they move
5. **Learn** in the Learning Lab: make a prediction, then let the simulation check it
6. **Compare** two setups side by side in TwinView, with one timeline and one camera
7. **Look at accessibility**: how much farther is the walk to an exit without steps?
8. **Report** what the building's design does, save the numbers, and print a worksheet, a class guide or practice posters
9. **Look around** any building in the Model Explorer in seven styles: studio, blueprint, clay, transparent, cutaway, exploded and top-down

Press ⌘K or Ctrl K anywhere to search. The Settings page controls motion, text size, contrast and 3D quality.

Models and reports are saved in your browser. There are no accounts and nothing is uploaded.

With all exits open and 4 wheelchair users, the planner cuts the average evacuation of
the sample school from 101 to 83 seconds by sending just two classrooms to a different exit.

## Use made-up buildings only

A real school's layout is sensitive. The studio asks you to confirm that a plan is made up.
Reports list exits in building order and don't rank them. ClearPath doesn't give live
directions, certify a building, or show that one is safe.

## How well it reads floor plans

Measured on random made-up plans whose correct answer is known (`tests/fixtures/plans.js`):

| Pictures | Rooms | Doors | Exits | Room names |
|---|---|---|---|---|
| 12 clean plans | 168 of 168 | 168 of 168 | 31 of 31 | 166 of 168 |
| 8 plans tilted 3 degrees | 112 of 112 | 112 of 112 | 21 of 21 | 112 of 112 |
| 8 blurry plans with a shadow | 112 of 112 | 112 of 112 | 21 of 21 | 97 of 112 |

It also adds a few things that aren't there, about 1 for every 25 rooms, which you delete in
the editor. In blurry pictures it usually can't tell which exits have stairs. These plans were
drawn by our own program with straight walls, so expect more mistakes on real ones. Curved or
diagonal walls and hand-drawn plans don't work yet.

## Planned

- Schools with more than one floor
- Fire and smoke that spread

## Run it

You need [Node.js](https://nodejs.org) 22.9 or newer.

```bash
npm install
npm start   # then open http://localhost:4173
npm test    # free: uses a stand-in for the AI
```

That's all you need. The page is also plain files, so any static web host can serve it.

Optional: if the server is connected to a Claude Console account with paid credits, a second
button lets Claude read the picture instead. This has not been tested with a real reading yet.

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

Optional settings, which can also go in a `.env` file: `DAILY_LIMIT` (Claude readings per day,
normally 5), `CLEARPATH_MODEL` (normally `claude-sonnet-5-6`) and `PORT`.

## How it works

- `src/school.js` describes the school as a grid of half-meter cells.
- `src/routes.js` works out the walking distance from every cell to the nearest usable exit.
- `src/simulation.js` moves each student one cell at a time. Doors only let people through at a limited rate, which is what creates crowds.
- `src/planner.js` finds the exit that finishes last, tries moving its rooms elsewhere, and
  repeats. Every try is a full simulated evacuation. The winner is scored on 20 crowds it
  never practiced on, and if it isn't faster there, the app says so.
- `src/planner-worker.js` runs the planner in the background so the page stays smooth.
- `src/clean-picture.js` straightens the picture and removes shadows.
- `src/trace.js` finds the walls, closes the gaps in them, and sees which spaces are closed in.
  Those are the rooms, and the gaps are the doors and exits.
- `src/read-picture.js` reads the names with Tesseract, and `src/describe.js` puts names, room
  types, scale and stairs together with the traced walls.
- `server/server.js` serves the page and keeps the AI key where visitors can't see it.
- `server/read-plan.js` is the optional Claude reader. It sends the picture to Claude and gets back a list of rooms, doors and
  exits with their positions.
- `src/blueprint.js` cleans up that list, lines up the walls, turns it into the grid, and
  reports problems such as a room with no way out.
- `src/studio-page.js`, `src/editor.js` and `src/item-form.js` are the studio, where you review and fix a map.
- `src/curve.js` and `src/line-chart.js` draw the charts of people getting out over time.
- `src/renderer.js` draws the flat map. `src/renderer3d.js`, `src/model3d.js` and `src/shaders.js`
  draw the 3D one in WebGL2, with shadows and no 3D library. `src/stage.js` connects them to the mouse.
- `src/recording.js` can jump to any moment of a drill. It runs the drill again from the start, which
  takes a few hundredths of a second and always gives the same result. `src/playback.js` is the timeline.
- `src/twin-view.js` runs two recordings with one clock and one camera.
- `src/view-styles.js` describes the seven viewing styles.
- `src/main.js` and `src/plan-panel.js` run the simulator's controls.
- `src/fire.js` turns burning cells into walls before a run.
- `src/exit-test.js` closes each exit for the report, inside `src/report-worker.js`.
- `src/drill.js` runs the same setup with several crowds. The lab, comparison and charts all use it.
- `src/lessons.js` holds the drill lab lessons. The right answer is never written down: it comes
  from the simulation, and `tests/learning.test.js` checks that exactly one choice fits.
- `src/walks.js` measures the walks for the accessibility page, and `src/worksheet.js` writes the worksheet.
- `src/directions.js` works out what each poster says.
- `src/projects.js` and `src/store.js` keep your models and reports in your own browser.
- `tools/miniature/` sculpts the miniature on the home page and works out its light ahead of time. It's decoration,
  not a simulation. `src/miniature-view.js` and `src/miniature-stage.js` draw it.
- The home page is one long scroll. `src/home-scroll.js` works out what to show at each scroll position, `src/home-scene.js`
  draws it, and the other `src/home-*.js` files run one chapter each. `src/fx-dissolve.js` turns one model into the next in small pieces.
- Browsers without WebGL2 still get a picture. `src/renderer3d-soft.js` draws the school models on a normal 2D canvas, and
  `src/miniature-pictures.js` shows pictures of the miniature taken ahead of time (`models/miniature/`). The page says so when it does.
- `src/fx.js` is the motion engine: one loop and one kind of spring for every effect. The `src/fx-*.js` files are
  the effects: glass cursor, magnetic buttons, pictures that break into pieces and heal, tilting, water and moving type.
  `src/motion-setting.js` decides what may move. Reduced motion always wins.

## Limits

Walking speed and door flow are close to common engineering values. People in the simulation
start walking after 4 to 16 seconds, and real drills can be much slower. Wheelchair speed is our
own estimate. `how-it-works.html` lists the sources. Fire doesn't spread. Everyone follows their plan or heads for the
nearest open exit, which real crowds may not do. The planner finds good plans, not
always the best possible one. ClearPath is for learning. It is not certified safety software.

## Use of AI

This project is being built with Claude Code, an AI coding assistant, which wrote
the code so far.

Inside the app, [Tesseract](https://github.com/tesseract-ocr/tesseract), a free neural network
for reading text, reads the names on a floor plan. It runs in the browser. Finding the walls,
rooms and doors, the simulation, and the planner are regular algorithms, not AI. A person
checks the map before running it.

## Credits

`vendor/tesseract` contains [Tesseract.js](https://github.com/naptha/tesseract.js) and its
English language data (Apache License 2.0).
