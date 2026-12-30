# ClearPath

**The nearest exit isn't always the fastest way out.**

ClearPath lets you test a school's evacuation plan. Sound the alarm, block an
exit, and watch 620 students find another way out.

Built for Cosmo Hacks 2026 (theme: Tech for Student & Community Life).

## What works today

- A simulated evacuation of a made-up school with 620 students
- Exits you can block or reopen at any time, even while people are moving
- Wheelchair users who can only leave by step-free exits, and a warning when they have no way out
- A heat map of crowds standing still, plus the worst jam in each run
- A results list for comparing runs
- A 3D view you can turn, written directly in WebGL2 with no 3D library, and a flat map
- A fire that blocks part of a hallway, so people have to go around it
- A planner that finds which rooms should switch exits, and shows the time before and after

With all exits open and 4 wheelchair users, the planner cuts the average evacuation of
the sample school from 101 to 83 seconds by sending just two classrooms to a different exit.

- A safety report (`report.html`) that blocks every exit in turn, ranks which one matters
  most, and suggests what to do
- Printable posters (`posters.html`) with each room's exit, its backup, and a step-free way out
- A page about the model, its sources and its limits (`how-it-works.html`)
- Your own school: choose a picture of a floor plan, and ClearPath finds the rooms, doors,
  exits, names and scale. It is free, and the picture never leaves your computer.
- A map editor for fixing mistakes, or for drawing a map by hand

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
- `src/editor.js` and `src/editor-panel.js` are the map editor.
- `src/curve.js` draws the chart of people safe over time.
- `src/renderer.js` draws the flat map and `src/renderer3d.js` the 3D one. They take the same
  calls, so `src/stage.js` can swap them. `src/crowd-view.js` holds what both need.
- `src/main.js` and `src/plan-panel.js` run the simulator's controls.
- `src/fire.js` turns burning cells into walls before a run.
- `src/exit-test.js` blocks each exit for the report, inside `src/report-worker.js`.
- `src/directions.js` works out what each poster says.
- `src/saved-school.js` keeps your school in your own browser, so every page can use it.

## Limits

Walking speed and door flow are close to common engineering values. People in the simulation
start walking after 4 to 16 seconds, and real drills can be much slower. Wheelchair speed is our
own estimate. `how-it-works.html` lists the sources. Fire doesn't spread. Everyone follows their plan or heads for the
nearest open exit, which real crowds may not do. The planner finds good plans, not
always the best possible one. ClearPath is a planning aid, not certified safety software.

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
