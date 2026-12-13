// Fill in a URL and a handle to show another profile on the Links section.
const profile = {
  name: 'Haoqian Guo',
  email: 'guohaoqian0709@gmail.com',
  // Optional contact methods. Each entry can link to a URL or use a tel: link.
  contacts: [
    { name: '', handle: '', url: '' }
  ],
  accounts: [
    { name: 'itch.io', handle: 'Sinthome579', url: 'https://sinthome579.itch.io/' },
    { name: 'YouTube', handle: '@sinthome1233', url: 'https://www.youtube.com/@sinthome1233' },
    { name: 'GitHub', handle: '', url: '' },
    { name: 'LinkedIn', handle: '', url: '' },
    { name: 'Bilibili', handle: '', url: '' }
  ],
  intro: 'I love indie games, especially puzzle\u00a0games and roguelikes. I’m drawn to small, beautifully crafted games. I play guitar, too.',
  bio: [
    {
      title: 'Beijing University of Technology', role: 'Digital Media Technology',
      date: 'Expected Jun 2027',
      detail: 'I sketch puzzles on paper before building playable levels in Godot or Unity.'
    },
    {
      title: 'Xiamen YongShi', role: 'Game Design Intern',
      date: 'Jan – Feb 2026',
      detail: 'I studied how players buy items in Honor of Kings: Wanxiang Chess. I also designed a gacha system for an auto-battler in which different combinations of symbols determine the reward.'
    }
  ]
};

const otherGames = [
  {
    id: 'guitar',
    title: 'Guitar Producer',
    date: '2024-10',
    description: 'Build guitars on a retro desktop. Hire workers, research new models and turn a small workshop into a cosmic guitar factory.',
    label: 'itch.io',
    url: 'https://sinthome579.itch.io/guitar-producer'
  }
];

const projects = {
  connection: {
    title: 'The Last Connection',
    genre: 'First-person puzzle',
    role: 'Solo developer',
    tools: 'Godot, Blender',
    date: '2026-08',
    idea: 'Draw a line between two objects of the same color and both disappear. As you move through the museum, a new viewpoint can reveal a connection that seemed impossible.',
    contribution: 'I built the game independently, from puzzle and level design to programming and 3D modeling.',
    video: '6RLGfjEpybQ',
    play: 'https://sinthome579.itch.io/the-last-connection',
    pages: ['Game summary', 'Connecting objects and game flow', 'Inspiration and implementation',
      'Level design', '3D assets', 'Playtesting, feedback and outcome'],
    pageHeight: 1600,
    hotspots: [[11.92,84.7,23.43,3.8], [11.27,88.5,28.26,3.8]]
  },
  attic: {
    title: 'Faded Attic',
    genre: 'Roguelike deckbuilder',
    role: 'Systems designer & programmer',
    tools: 'Unity',
    date: '2025-11',
    idea: 'Rebuild a doll as you climb through an attic. A card picks the action, but swapping the doll’s arm or fist can change how many times a punch lands.',
    contribution: 'On a two-person team, I designed the equipment system and 36 items, programmed gameplay features and built an automated balance testing tool.',
    video: 'TVitARwiEUc',
    play: 'https://sinthome579.itch.io/faded-attic',
    pages: ['Game summary', 'Inspiration and mechanics', 'Mixing body parts and actions',
      'Design iterations', 'Equipment design and testing'],
    pageHeight: 1800,
    hotspots: [[63.11,65.93,36.89,3.52], [71.61,69.45,28.39,3.52]]
  },
  walk: {
    title: 'Walk Alone',
    genre: 'Exploration puzzle',
    role: 'Level designer & programmer',
    tools: 'Godot',
    date: '2026-03',
    idea: 'Guide a robot through a dark maze. Touching a green block protects you from radiation for a few seconds. Switching to blue lets you pass through barriers, at the cost of that protection.',
    contribution: 'I worked with one teammate. I designed the three color abilities, programmed the first prototype and built puzzles around when to switch between abilities.',
    video: 'f24iTsgZMzY',
    play: 'https://qyxx.itch.io/walk-alone',
    pages: ['Game summary', 'Art, abilities and controls', 'Level design', 'Role and inspiration'],
    pageHeight: 1800,
    hotspots: [[16.66,84.83,42.97,3.71], [15.66,88.54,30.98,3.85]]
  },
  sentia: {
    title: 'SENTIA',
    genre: 'VR smart home',
    role: 'Interaction developer',
    tools: 'Unity VR',
    date: '2026-03',
    idea: 'Spend an evening and the following morning in a virtual apartment. Tell the assistant what you want to do and it coordinates the devices in each room.',
    contribution: 'On a five-person team, I built the bedroom and guided tour. I also reworked interactions in the bedroom, game room and bathroom and connected all three rooms to the assistant.',
    video: 'ZT5_clCiXgM',
    pages: ['Game summary', 'Smart home research', 'Mechanics and system flow',
      'From research to level design', 'My role and implementation'],
    pageHeight: 1800,
    hotspots: [[10.97,86.2,29.2,2.69]]
  }
};
