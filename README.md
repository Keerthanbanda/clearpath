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
- A planner that finds which rooms should switch exits, and shows the time before and after

With all exits open and 4 wheelchair users, the planner cuts the average evacuation of
the sample school from 101 to 83 seconds by sending just two classrooms to a different exit.

- Your own school: choose a picture of a floor plan, let Claude find the rooms, doors and
  exits, fix mistakes in the editor, and run the simulation on it
- A map editor that also works without AI, by drawing on top of the picture

The AI reading has been tested with a stand-in reply, not yet with real pictures.

## Planned

- Emergencies described in plain words, such as "fire near the cafeteria"

## Run it

You need [Node.js](https://nodejs.org) 22.9 or newer.

```bash
npm install
npm start   # then open http://localhost:4173
npm test    # free: uses a stand-in for the AI
```

Reading pictures needs a Claude Console account, and each picture costs a little:

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

Optional settings, which can also go in a `.env` file: `DAILY_LIMIT` (pictures per day,
normally 20), `CLEARPATH_MODEL` (normally `claude-sonnet-5-6`) and `PORT`.

## How it works

- `src/school.js` describes the school as a grid of half-meter cells.
- `src/routes.js` works out the walking distance from every cell to the nearest usable exit.
- `src/simulation.js` moves each student one cell at a time. Doors only let people through at a limited rate, which is what creates crowds.
- `src/planner.js` finds the exit that finishes last, tries moving its rooms elsewhere, and
  repeats. Every try is a full simulated evacuation. The winner is scored on 20 crowds it
  never practiced on, and if it isn't faster there, the app says so.
- `src/planner-worker.js` runs the planner in the background so the page stays smooth.
- `server/server.js` serves the page and keeps the AI key where visitors can't see it.
- `server/read-plan.js` sends the picture to Claude and gets back a list of rooms, doors and
  exits with their positions.
- `src/blueprint.js` cleans up that list, lines up the walls, turns it into the grid, and
  reports problems such as a room with no way out.
- `src/editor.js` and `src/editor-panel.js` are the map editor.
- `src/renderer.js` draws the map, and `src/main.js` and `src/plan-panel.js`
  run the controls.

## Limits

Walking speeds, reaction times and door flow are estimates that still need to be
checked against published research. Everyone follows their plan or heads for the
nearest open exit, which real crowds may not do. The planner finds good plans, not
always the best possible one. ClearPath is a planning aid, not certified safety software.

## Use of AI

This project is being built with Claude Code, an AI coding assistant, which wrote
the code so far.

The app uses Claude, through the Anthropic API, for one job: reading a floor plan picture.
A person checks the result before running it. The simulation and the planner are regular
algorithms, not AI. Pictures are sent to Anthropic only when you press "Read it with AI".
