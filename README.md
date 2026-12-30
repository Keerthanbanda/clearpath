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

## Planned

- AI that turns a photo of a floor plan into a map, with an editor to fix mistakes
- Emergencies described in plain words, such as "fire near the cafeteria"

## Run it

You need Python 3 to serve the page, and Node.js to run the tests.

```bash
npm start   # then open http://localhost:4173
npm test
```

## How it works

- `src/school.js` describes the school as a grid of half-meter cells.
- `src/routes.js` works out the walking distance from every cell to the nearest usable exit.
- `src/simulation.js` moves each student one cell at a time. Doors only let people through at a limited rate, which is what creates crowds.
- `src/planner.js` finds the exit that finishes last, tries moving its rooms elsewhere, and
  repeats. Every try is a full simulated evacuation. The winner is scored on 20 crowds it
  never practiced on, and if it isn't faster there, the app says so.
- `src/planner-worker.js` runs the planner in the background so the page stays smooth.
- `src/renderer.js` draws the map, and `src/main.js` and `src/plan-panel.js`
  run the controls.

## Limits

Walking speeds, reaction times and door flow are estimates that still need to be
checked against published research. Everyone follows their plan or heads for the
nearest open exit, which real crowds may not do. The planner finds good plans, not
always the best possible one. ClearPath is a planning aid, not certified safety software.

## Use of AI

This project is being built with Claude Code, an AI coding assistant, which wrote
the code so far. The app itself does not use AI yet: the planner is a regular search
algorithm.
