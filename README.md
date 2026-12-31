# ClearPath

**The nearest exit isn't always the fastest way out.**

ClearPath helps students see how a building shapes the way people leave it. Draw a made-up
school, stand it up in 3D, run a practice drill, change one thing and run it again.

Built for Cosmo Hacks 2026, High School division (theme: Tech for Student & Community Life).

![The ClearPath home page, with a miniature of a made-up school](docs/home.jpg)

## The problem

Students practice drills every year, but a drill doesn't show why a line forms at one door and
not another, or what happens to someone who can't use steps. You can't close an exit in a
real school just to find out. In a made-up one you can.

## See it quickly

Run it (below), then pick one:

- **90 seconds:** open `present.html`, a full-screen presentation in seven parts. The drills, the plan
  reader and the 3D in it run live. Space pauses, the arrow keys change parts, R restarts and F fills the screen.
- **One minute:** open `index.html?tour`, a short tour of five things to try.
- **Three minutes:** open `index.html?demo`. The full tour works the real pages in ten steps, from a drawing to a report.

None of them is a recording, and all three work without the internet after a first visit.

## What you can do

| | |
|---|---|
| **Blueprint Studio** | Go from a drawing to a building in eight steps. Anything the reader guessed at gets a question mark until you've looked at it. Undo, redo, zoom, grid, and full keyboard control |
| **Simulation Lab** | Run a drill, close exits or block a hallway, change what the model assumes, jump to any moment |
| **TwinView** | Two setups with one crowd, one clock and one camera, each side in its own style, with observations worked out from the results |
| **Workspace** | Your models, reports, lessons and recently viewed buildings. Each project has its own page with its story from plan to drill, your notes, and views you kept. Maps keep up to eight earlier versions, and a project can be downloaded as a file and opened on another computer |
| **Model Gallery** | Seven made-up buildings, from a small classroom building to a library, sorted by type, and the campus in four styles |
| **Model Explorer** | The gallery's buildings, your own models and the campus, in eight styles: studio, blueprint, clay, transparent, cutaway, exploded, top-down, and an educational one with notes on ideas from architecture. Eight layers can be taken off one at a time, five materials can be compared with the original, and any view can be saved as a picture |
| **Learning Lab** | Ten short lessons, a review of what you've finished, and an optional quiz before and after |
| **Inclusive Design Lab** | Change a ramp, a sign, an alarm, a door and a screen to see who each version leaves out, then compare the walk to an exit with and without steps |
| **Reports** | Close every exit once, see what changed, and print the result with its assumptions, limits, sources and the lessons you've finished. Name, sort and search saved reports |
| **Classroom Hub** | A teacher toolkit of lessons, activities and short pages to print, each with a goal and a length, plus a worksheet and posters. The lengths are estimates, because no class has tried them yet |
| **Technology Lab** | A diagram of every part with links to its code, a plan being read live, a table of what is AI and what isn't, the results of the last full test run, and six checks that run in your own browser when you press a button |
| **Help** | Answers questions by searching its own topics. It isn't a chatbot, and it won't give emergency directions |
| **Settings** | Text size, contrast, 3D quality, a switch and a short preview for every moving effect, and a graphics check that says how this browser draws the models and why |

| | |
|---|---|
| ![Checking a guess in the studio](docs/studio.jpg) | ![Two drills side by side](docs/twin.jpg) |
| ![The campus cut open](docs/explorer.jpg) | ![A drill report](docs/report.jpg) |
| ![A ramp, drawn to scale, in the Inclusive Design Lab](docs/design.jpg) | ![A lesson on reading a floor plan](docs/learn.jpg) |
| ![The campus in limestone and in timber, side by side](docs/materials.jpg) | ![A library with its furniture taken away](docs/layers.jpg) |
| ![The Model Gallery](docs/gallery.jpg) | ![The 90-second presentation](docs/present.jpg) |

Models, reports and lessons are saved in your browser. There are no accounts and nothing is
uploaded unless you connect the optional Claude reader and choose it. After the first visit it also
works offline. Settings can remove everything that was saved.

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

- Try it with a real class and a teacher, and fix what confuses them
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

```mermaid
flowchart LR
  P[Picture of a plan] --> C[Clean it up] --> T[Follow the walls]
  O[Tesseract reads the names] --> T
  T --> H{{A person checks the guesses}} --> G[Half-meter grid]
  G --> S[Drill simulation]
  S --> R[3D and flat views]
  S --> M[Averages over several crowds]
  M --> K[Reports, TwinView and lessons]
  G --> B[(Saved in the browser)]
  K --> B
```

Plain JavaScript modules, HTML and CSS. There's no framework, no build step and no 3D library.
The server is Node.js and only hands out files (plus the optional Claude reader).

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
- `src/studio-steps.js` and `src/studio-panels.js` are the studio's eight steps, and `src/editor-view.js` is its zoom.
- `src/observations.js` writes the sentences under a comparison from its numbers.
- `src/activities.js` and `src/activity-tools.js` are the six basics lessons, `src/quiz.js` is the quiz, and `src/handouts.js` the class pages.
- `src/demo-steps.js` is the guided demo. Each step presses the real buttons and waits for the real result.
- `src/ask.js` finds the help topic that fits a question. `sw.js` keeps the offline copy.
- `src/view-styles.js` describes the viewing styles, and `src/model-features.js` the notes on the models.
- `src/gl-recovery.js` brings a 3D view back if the graphics card drops it. `src/report-list.js` is the list of saved reports.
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
- `src/present-timeline.js` says what the presentation shows at each second, and `src/present-scenes.js` runs the real parts it shows.
- `src/design-topics.js` holds the sums and questions of the Inclusive Design Lab, and `src/design-lab.js` draws them.
- `src/lesson-list.js` joins every lesson into one list for the review page and the reports. `src/saved-data.js` removes saved work.
- `src/templates.js` describes the seven gallery buildings, and `src/campus-views.js` shows the campus in four styles. `src/trace-show.js` reads the sample plan live for three different pages.
- The home page is one scroll. `src/home-scroll.js` works out what to show at each scroll position, `src/home-scene.js`
  draws it, and the other `src/home-*.js` files run one chapter each. `src/fx-dissolve.js` turns one model into the next in small pieces.
- Browsers without WebGL2 still get a picture. `src/renderer3d-soft.js` draws the school models on a normal 2D canvas, and
  `src/miniature-pictures.js` shows pictures of the miniature taken ahead of time (`models/miniature/`). The page says so when it does.
- `src/fx.js` is the motion engine: one loop and one kind of spring for every effect. The `src/fx-*.js` files are
  the effects: glass cursor, magnetic buttons, pictures that break into pieces and heal, tilting, water and moving type.
  `src/motion-setting.js` decides what may move. Reduced motion always wins. `src/effect-list.js` is the list of previews in Settings.
- `src/materials.js` and `src/furnish.js` choose the surfaces, furniture and planting of the school models. They're decoration and
  never change a drill. `src/model-layers.js` and `src/layer-panel.js` take the model apart, and `src/model-picture.js` saves a picture of it.
- `src/project-card.js`, `src/project-history.js` and `src/workspace-side.js` are the parts of the workspace.
- `src/evidence.js` holds the six live checks. The numbers come from the visitor's computer, so one can fail on a slow one.

## Decisions and hard parts

- **No paid AI.** The first plan reader sent pictures to Claude, which costs money for every visitor. It was replaced with
  code that follows walls in the browser. That can be measured on plans whose answer is known, and the table above shows how it did.
- **The nearest exit can be slower.** In the Modern school, closing the west exit empties the building 8 seconds sooner on
  average, because people share the other doors better. The planner is built on that.
- **One crowd can be lucky.** Results are averages over several crowds, and a new exit plan has to win on 20 it never practiced on.
- **Not every computer has 3D.** Some browsers have WebGL2 turned off. The campus switches to pictures and says so. The school
  models switch to a simpler way of drawing, also when the graphics card is there but rejects our code.
- **Too many menus.** The bottom bar and the chapter menu were removed. Now there are five links and one list of every tool.

## Testing

`npm test` runs 180 quick tests: the simulation, planner, plan reader, saving, undo and redo,
lessons, quiz, help, comparisons, the server and links between pages.

`npm run test:browser` starts a server and works the app in a real browser that has never opened it
before. It needs Chrome or Chromium and no extra packages. `tests/browser/` checks:

- every link in the header and menu, by mouse and touch, also while the home page is loading its model
- names, headings, contrast, touch sizes and cut-off words on every page at five widths from 320 to 1440 pixels,
  the Tab order, and text at 200%
- both tours and the presentation from start to finish
- that each viewing style and material changes the model, and what happens without 3D
- each motion setting by itself, and reduced motion
- every page, a drill and plan reading with the server switched off
- that nothing someone draws, types or saves is sent anywhere, by recording every request
- how quickly pages show up on a first visit, and whether they jump
- every page in WebKit, the engine inside Safari (only on a Mac with Swift)

`npm run test:report` runs all of it and writes `test-report.json`. The Technology Lab shows that file, so
its numbers come from a real run. A quick test fails if the file misses a test.

Checked by looking, not by a test: pages at computer, tablet and phone sizes, printed class pages and reports, and
the 3D views after the graphics card drops them on purpose. Claude Code did that from pictures.

Not checked yet: Firefox, the Safari app itself, real phones, a slower computer, a screen reader, or a real class.

## Limits

Walking speed and door flow are close to common engineering values. People in the simulation
start walking after 4 to 16 seconds, and real drills can be much slower. Wheelchair speed is our
own estimate. `how-it-works.html` lists the sources. Fire doesn't spread. Everyone follows their plan or heads for the
nearest open exit, which real crowds may not do. The planner finds good plans, not
always the best possible one. ClearPath is for learning. It is not certified safety software.

## Use of AI

This project was built with Claude Code, an AI coding assistant. Claude Code wrote the code,
the text and the script that makes the campus model. A student chose the idea and directed the work.

Inside the app, [Tesseract](https://github.com/tesseract-ocr/tesseract), a free neural network
for reading text, reads the names on a floor plan. It runs in the browser. Finding the walls,
rooms and doors, the simulation, and the planner are regular algorithms, not AI. A person
checks the map before running it.

## How it grew

The commit history shows each step. It began as a simulation with exits you could block, then
gained a planner and a plan reader. The first reader used a paid AI, so it was replaced with one that
runs free in the browser. After that came the 3D view, saved models, lessons, reports, TwinView
and the guided tour. Then came the Inclusive Design Lab, the gallery and the presentation, and after that the models themselves
(materials, furniture and layers). The newest work is mostly on trust: browser tests, a graphics check, faster and
steadier loading, project pages and a toolkit for teachers.
Two early designs were thrown out because they were hard to read.

## Credits

`vendor/tesseract` contains [Tesseract.js](https://github.com/naptha/tesseract.js) and its
English language data (Apache License 2.0).
