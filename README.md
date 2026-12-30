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

## Planned

- A planner that finds a better exit for each room by testing plans in the simulation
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
- `src/renderer.js` draws the map, and `src/main.js` runs the controls.

## Limits

Walking speeds, reaction times and door flow are estimates that still need to be
checked against published research. Everyone heads for the nearest open exit, which
real crowds may not do. ClearPath is a planning aid, not certified safety software.

## Use of AI

This project is being built with Claude Code, an AI coding assistant, which wrote
the code in this first version. The app itself does not use AI yet.
