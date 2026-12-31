// The Inclusive Design Lab: the sums behind each station, and one question for each.
export const RAMP_RUN = 12; // inches of ramp for every inch of height (ADA 405.2)
export const HIGHEST_RUN = 30; // inches one ramp can climb before a landing (ADA 405.6)
export const NARROWEST_DOOR = 32; // inches of clear width (ADA 404.2.3)
export const SCREEN_CONTRAST = 4.5; // WCAG 2.2, for normal text on a screen
export const CHAIR_WIDTH = 26; // inches; an example, chairs differ

export const rampFeet = (riseInches) => (riseInches * RAMP_RUN) / 12;
export const spareEachSide = (doorInches) => (doorInches - CHAIR_WIDTH) / 2;

// How different two colors are in brightness, from 1 (the same) to 21 (black on white).
export function contrast(first, second) {
  const light = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [low, high] = [light(first), light(second)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

// Who an alarm reaches. The example people each rely on one sense.
export const PEOPLE = [
  { name: 'Someone who can’t hear it', by: ['light'] },
  { name: 'Someone who can’t see it', by: ['sound'] },
  { name: 'Someone in a noisy workshop', by: ['light'] },
  { name: 'Someone facing away', by: ['sound'] },
];
export const reached = (person, signals) => person.by.some((signal) => signals.includes(signal));

export const TOPICS = [
  {
    id: 'design-entrance', title: 'A way in for everyone',
    idea: 'A ramp needs 12 inches of length for every inch of height, so it has to be planned early.',
    question: 'A front door is 24 inches above the sidewalk. About how long is a 1:12 ramp?',
    choices: [
      { text: '2 feet', why: 'That slope would be 45 degrees. Each inch of height needs 12 inches of ramp.' },
      { text: '12 feet', why: 'That’s half of it. 24 inches of height times 12 is 288 inches.' },
      { text: '24 feet', right: true, why: '24 inches times 12 is 288 inches, or 24 feet. That’s why ramps get planned early.' },
    ],
  },
  {
    id: 'design-signs', title: 'Signs people can read',
    idea: 'Strong contrast helps people with low vision, and everyone else in a dim hallway.',
    question: 'Which change helps the most people read a sign?',
    choices: [
      { text: 'A fancier typeface', why: 'Decoration makes letters harder to tell apart.' },
      { text: 'More difference between the letters and the background', right: true, why: 'Contrast helps people with low vision, and everyone else in a dim hallway.' },
      { text: 'A longer explanation', why: 'Fewer words are quicker to read, above all when you’re in a hurry.' },
    ],
  },
  {
    id: 'design-alarm', title: 'An alarm that reaches everyone',
    idea: 'Sound misses some people and light misses others. Saying it both ways leaves far fewer out.',
    question: 'Why does an alarm need sound and light?',
    choices: [
      { text: 'Because the two together are louder', why: 'Light adds no sound. It reaches people the sound doesn’t.' },
      { text: 'In case one of them breaks', why: 'A spare is nice, but that isn’t the main reason.' },
      { text: 'Because each one misses some people', right: true, why: 'Say it two ways and far fewer people are left out. That works for announcements too.' },
    ],
  },
  {
    id: 'design-doors', title: 'Room to get through',
    idea: 'Clear width is the gap left when the door is open, not the width of the frame.',
    question: 'The door frame is 34 inches wide, but the open door sticks out 3 inches into it. What’s the clear width?',
    choices: [
      { text: '34 inches', why: 'That’s the frame. The open door takes some of it away.' },
      { text: '31 inches', right: true, why: 'Clear width is what’s left when the door is open. 31 is just under the 32 inch minimum.' },
      { text: '37 inches', why: 'The door takes space away, so the answer has to be smaller than 34.' },
    ],
  },
  {
    id: 'design-screens', title: 'Screens that don’t rely on color',
    idea: 'Put a symbol or a word next to every color that means something.',
    question: 'A map shows closed exits in red and open ones in green. What’s the best fix?',
    choices: [
      { text: 'Use brighter red and green', why: 'Some people still can’t tell them apart, however bright they are.' },
      { text: 'Add a symbol and a word to each one', right: true, why: 'Then color is a bonus. It also survives a black and white printer.' },
      { text: 'Add a note saying red means closed', why: 'A note doesn’t help someone who can’t see which one is red.' },
    ],
  },
];
