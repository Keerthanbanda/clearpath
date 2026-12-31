// The basics: six short lessons that come before the drill lab. Each has a goal,
// something to do, one question with feedback, and more to read if you want it.
export const ACTIVITIES = [
  {
    id: 'symbols', title: 'Read a floor plan',
    idea: 'A row of short lines means stairs. A long box with an arrow means a ramp.',
    kind: 'find',
    goal: 'Name the marks architects use on a floor plan.',
    task: 'Find each symbol on this plan.',
    find: ['door', 'window', 'stairs', 'ramp', 'scale'],
    check: {
      question: 'A plan shows two ways out. One has a row of short lines, the other a long box with an arrow. Which one can someone using a wheelchair take?',
      choices: [
        { text: 'The row of short lines', why: 'Those are stairs. Each short line is the edge of a step.' },
        { text: 'The long box with an arrow', right: true, why: 'That’s a ramp. There are no lines across it because there are no steps.' },
        { text: 'Either one', why: 'The short lines are steps, so only one of these works without help.' },
      ],
    },
    more: 'Symbols save space and work in any language. They aren’t the same everywhere, so real drawings come with a legend: a list of every symbol and what it means.',
  },
  {
    id: 'drawing-model', title: 'Drawing or model?',
    idea: 'A drawing is for measuring. A model is for understanding, and it includes guesses.',
    kind: 'sort', visual: 'drawing-model',
    goal: 'Tell what a flat drawing shows well and what a 3D model shows well.',
    task: 'Which one would you reach for first?',
    groups: ['Flat drawing', '3D model'],
    items: [
      { text: 'Measure how long a hallway is', group: 0, why: 'A drawing has one scale all over. In 3D, far things look smaller.' },
      { text: 'See whether a tall shelf blocks the view', group: 1, why: 'A flat plan doesn’t show height.' },
      { text: 'Count every room at a glance', group: 0, why: 'On a plan, nothing hides behind anything else.' },
      { text: 'Imagine walking in the front door', group: 1, why: 'A model lets you look from where a person stands.' },
    ],
    check: {
      question: 'ClearPath builds a 3D model from a drawing. What does the model know that the drawing didn’t?',
      choices: [
        { text: 'Nothing about the real building', right: true, why: 'The walls get a height, but that height is our guess. A model can look more certain than it is.' },
        { text: 'The true height of the walls', why: 'The plan never says how tall they are. ClearPath uses one height for every wall.' },
        { text: 'Where the furniture is', why: 'The desks are filled in to help you see scale. They didn’t come from the drawing.' },
      ],
    },
    more: 'Architects use both. The plan is for measuring and building. The model is for understanding. When the two disagree, somebody has to find out why.',
  },
  {
    id: 'assumptions', title: 'What a model assumes',
    idea: 'The same building gives different answers with different assumptions.',
    kind: 'try-assumptions',
    goal: 'Explain why a computer model needs assumptions, and why they matter.',
    task: 'Try three different settings. Watch how far the answer moves.',
    check: {
      question: 'Two people use the same model and get different times. What should they check first?',
      choices: [
        { text: 'Whose computer is faster', why: 'A faster computer finishes sooner but gets the same answer.' },
        { text: 'Whether they used the same assumptions', right: true, why: 'Same building, different assumptions, different answer. That’s why a result should always come with its assumptions.' },
        { text: 'Which time is shorter', why: 'Shorter doesn’t mean right. Look at what went in before you compare what came out.' },
      ],
    },
    more: 'Nobody knows exactly how fast a particular crowd will walk. So a model picks a number and says so. A good habit is to change one number at a time. If the answer jumps, that number matters and is worth measuring.',
  },
  {
    id: 'inclusive', title: 'Design for everyone',
    idea: 'A building works for everyone only when everyone has choices.',
    kind: 'try-inclusive',
    goal: 'See how one design choice can change who a building works for.',
    task: 'Change the exits until every room has the same walk for everyone.',
    check: {
      question: 'A building has one step-free exit and one with steps. What’s fair to say?',
      choices: [
        { text: 'It’s accessible, because there’s a step-free exit', why: 'It’s a start. But some people have to go farther, and if that exit is closed they have no way out.' },
        { text: 'Some people have fewer choices than others', right: true, why: 'Both exits count for some people and only one for others. Good design closes that gap.' },
        { text: 'It only matters for wheelchair users', why: 'Steps also slow people with crutches, strollers, sore knees or heavy bags.' },
      ],
    },
    more: 'Accessible design is more than ramps. Doors that open easily, clear signs, alarms you can see as well as hear, and calm places to wait all help. What each person needs is different, so plans for real people are made with them and with trained staff.',
  },
  {
    id: 'charts', title: 'Read the curve',
    idea: 'A steep line means people are leaving fast. A flat one means nobody is getting out.',
    kind: 'try-chart',
    goal: 'Read a chart of people leaving a building over time.',
    task: 'Point at the chart, or use the arrow keys, to find the moment when half the people are out.',
    check: {
      question: 'The line is flat near the start. What was happening then?',
      choices: [
        { text: 'People were leaving fastest', why: 'That’s where the line is steepest.' },
        { text: 'Nobody was getting out', right: true, why: 'Time passed but the number didn’t change. At the start, people are still noticing the alarm and walking.' },
        { text: 'The building was empty', why: 'At the start nobody is out yet, so the building is full.' },
      ],
    },
    more: 'The steepest a line can get is set by the doors: only so many people fit through each second. When you see a long straight slope, a line of people is probably waiting.',
  },
  {
    id: 'real-drills', title: 'Why real drills matter',
    idea: 'A simulation shows patterns. Only your school’s plan and practice tell you what to do.',
    kind: 'sort',
    goal: 'Know what a simulation can teach, and what only your school can tell you.',
    task: 'Who should you ask?',
    groups: ['ClearPath can show this', 'Ask your school'],
    items: [
      { text: 'Why a line forms at a door', group: 0, why: 'That’s a pattern, and a simple model shows it well.' },
      { text: 'Where your class should go', group: 1, why: 'Only your school’s own plan can answer that.' },
      { text: 'What happens if you don’t hear the alarm', group: 1, why: 'Schools plan for this. ClearPath assumes everyone notices.' },
      { text: 'How starting late changes the total time', group: 0, why: 'You can test it in the drill lab.' },
    ],
    check: {
      question: 'You found a faster route in ClearPath. What do you do in the next drill at school?',
      choices: [
        { text: 'Use the faster route', why: 'The staff need to know where everyone is. A person who goes their own way looks like a missing person.' },
        { text: 'Follow the school’s plan', right: true, why: 'The plan covers things a model leaves out, and it only works if everyone does the same thing.' },
        { text: 'Tell your friends to try it', why: 'That would split up the class. If you have an idea, talk to a teacher.' },
      ],
    },
    more: 'Practice is what makes a plan work. In a drill, staff find out which doors stick, who needs help and how long it really takes. No simulation can do that for a real building.',
  },
];
