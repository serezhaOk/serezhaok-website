/* Страница Process. Схема взята из черновика заказчика (Design process with agents), тексты detail — черновые.
   Уровень — один шаг вглубь. who: me — я, agent — агент, both — вместе.
   x, rx, ry, size — в единицах схемы (ширина 420), центр в нуле. y и dz слегка сбивают ряд: по высоте и по глубине. to: куда ведут линии, '-' в начале — пунктир. */
window.PROCESS = {
  title: 'How I design with AI agents',
  lead: 'Agents run the white steps. Light blue means we work together. The grey ones are me.',
  outro: 'What we learn feeds the next round',
  levels: [
    [{ id: 'start', t: 'Start', rx: 70, ry: 30, size: 20, to: ['-tests', '-studies', '-funnels'], detail: 'Every round starts with what we already know about people and the product. No screens yet.' }],
    [{ id: 'tests', t: 'Usability tests', x: -134, y: 14, dz: -.05, rx: 60, ry: 34, to: ['map'], detail: 'Recordings and notes from past sessions: where people stop, guess or go back.' },
     { id: 'studies', t: 'Research studies', x: 3, y: -20, dz: .05, rx: 60, ry: 34, to: ['map'], detail: 'Interviews and earlier studies that explain why people come and what they expect.' },
     { id: 'funnels', t: 'Popular funnels', x: 136, y: 6, dz: -.02, rx: 60, ry: 34, to: ['map'], detail: 'The routes most people take through the product, from the first screen to the goal.' }],
    [{ id: 'map', t: 'Map the main paths', s: 'Research agent', who: 'agent', rx: 122, ry: 34, to: ['drops'], detail: 'The agent reads all the inputs and puts together one map of the main user paths. I check it against the sources.' }],
    [{ id: 'drops', t: 'Find the drop-offs', s: 'Analytics agent', who: 'agent', rx: 122, ry: 34, to: ['problem'], detail: 'The agent goes through the numbers on every path and marks the steps where people leave.' }],
    [{ id: 'problem', t: 'Dive into the problem', s: 'Me', rx: 122, ry: 34, to: ['-notnow', '-worth'], detail: 'I walk the path myself, screen by screen, and try to name what gets in the way in one sentence.' }],
    [{ id: 'notnow', t: 'Not now', x: -136, y: -16, dz: .05, rx: 58, ry: 34, detail: 'Real, but small or badly timed. It goes back to the list and waits for the next look at the numbers.' },
     { id: 'worth', t: 'Worth solving', s: 'Interface, copy, logic or tech?', x: 78, y: 12, dz: -.04, rx: 106, ry: 42, to: ['-h1', '-h2', '-h3'], detail: 'I decide what kind of problem it is. Sometimes the fix is a sentence or a faster response, and no new screen is needed.' }],
    [{ id: 'h1', t: 'Hypothesis', s: 'Me', x: -135, y: -12, dz: .03, rx: 60, ry: 34, to: ['join'], detail: 'If we change this, people will do that, because… One idea, one expected effect.' },
     { id: 'h2', t: 'Hypothesis', s: 'Me', x: -1, y: 18, dz: -.06, rx: 60, ry: 34, to: ['join'], detail: 'A second angle on the same problem, so the first idea doesn’t win just by being first.' },
     { id: 'h3', t: 'Hypothesis', s: 'Me', x: 134, y: -20, dz: .06, rx: 60, ry: 34, to: ['join'], detail: 'A third one, usually the boldest. It shows how far we could go.' }],
    [{ id: 'app', t: 'Check the app', s: 'Front-end agent', who: 'agent', x: -104, y: 14, dz: -.05, rx: 92, ry: 42, to: ['pick'], detail: 'The agent reads the front-end code and tells what each idea would touch and what we can reuse.' },
     { id: 'server', t: 'Check the server', s: 'Back-end agent', who: 'agent', x: 99, y: -14, dz: .05, rx: 92, ry: 42, to: ['pick'], detail: 'The same for the back end: is the data there, what has to change, what could break.' }],
    [{ id: 'pick', t: 'Pick one hypothesis', s: 'Me: widest reach, biggest effect', rx: 126, ry: 42, to: ['-small', '-concept'], detail: 'With effort and risks on the table I pick the idea that helps the most people for the least work.' }],
    [{ id: 'small', t: 'Small change', s: 'Design system parts, straight in code', who: 'both', x: -100, y: -15, dz: .05, rx: 94, ry: 42, to: ['proto'], detail: 'Familiar parts, new arrangement. We skip mockups and build it from the design system right away.' },
     { id: 'concept', t: 'New concept', s: 'Paper and Figma, then code', who: 'both', x: 105, y: 13, dz: -.04, rx: 94, ry: 42, to: ['proto'], detail: 'Something the product hasn’t had before. I sketch and explore in Figma first, then we move to code.' }],
    [{ id: 'proto', t: 'Prototype in code', s: 'Me + agent. React Native or web', who: 'both', rx: 122, ry: 42, to: ['test'], detail: 'A working prototype with real states and real motion. I direct and polish, the agent writes most of the code.' }],
    [{ id: 'test', t: 'Test with users', s: 'Me', rx: 122, ry: 34, to: ['absmall'], detail: 'I watch people use the prototype. What confuses them gets fixed before anything ships.' }],
    [{ id: 'absmall', t: 'A/B: small group', s: 'Me', rx: 96, ry: 34, to: ['ablarge'], detail: 'A small share of users gets the change first. We make sure nothing breaks and the numbers move the right way.' }],
    [{ id: 'ablarge', t: 'A/B: larger audience', s: 'Me', rx: 132, ry: 34, to: ['sum'], detail: 'Then a bigger audience, long enough to trust the result.' }],
    [{ id: 'sum', t: 'Sum up the results', s: 'Me + agent + analyst', who: 'both', rx: 122, ry: 34, to: ['decide'], detail: 'The agent gathers the numbers, the analyst checks them, and I put together what we learned.' }],
    [{ id: 'decide', t: 'Decide', s: 'Me + product manager', rx: 122, ry: 34, to: ['-roll', '-remove', '-trade'], detail: 'We look at the result together and agree on what happens next.' }],
    [{ id: 'roll', t: 'Roll out', x: -133, y: 10, dz: -.04, rx: 60, ry: 34, detail: 'It works. Everyone gets it.' },
     { id: 'remove', t: 'Remove', x: 2, y: -18, dz: .06, rx: 60, ry: 34, detail: 'It doesn’t. We take it out and keep the lesson.' },
     { id: 'trade', t: 'Trade-offs', x: 136, y: 16, dz: -.05, rx: 60, ry: 34, detail: 'One number went up, another went down. We weigh which matters more, or go for another version.' }],
  ],
  join: { level: 6.5 },                                  // точка, где сходятся гипотезы
  joinTo: ['-app', '-server'],
  back: [{ from: 'decide', to: ['map', 'drops'], x: 216 }, { from: 'notnow', to: ['drops'], x: -216 }], // возвраты вдоль стенок
};
