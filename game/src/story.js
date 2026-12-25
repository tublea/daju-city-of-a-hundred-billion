// Story content: the quest chain, NPC cast and dialogue.
//
// The arc mirrors Daju's first day: wake in the rental, commute to the
// tower, hear the inheritance news, then prove "independent survival" —
// buy fish at the market, deliver a document across the river, help a
// neighbour, and finally sign (with the right paw) at Grandpa's Bank.

export const QUESTS = [
  {
    id: 'commute', title: 'Clock in at Jinghai Tower',
    hint: 'Follow the golden route north-east. Your bike is by the door (F).',
    x: 1620, y: 790, reward: 0,
    dialogue: [
      ['Receptionist Mimi', 'Daju! Top-floor meeting room. The agent is waiting for you.'],
      ['Daju (inner voice)', 'A meeting? I only earn 4,500 a month. What did I break?'],
    ],
  },
  {
    id: 'news', title: 'Hear the news at the plaza statue',
    hint: 'Meet the agent by Grandpa’s statue, south of the tower.',
    x: 1620, y: 880, reward: 0,
    dialogue: [
      ['The Agent', 'Your grandfather left you one hundred billion. Or sign the coward clause: ten million, walk away.'],
      ['Daju', 'One hundred billion?! …I knew it. What are the conditions?'],
      ['The Agent', 'Pass his trials. The first tests independent survival.'],
    ],
  },
  {
    id: 'fish', title: 'Buy fresh fish at the Morning Market',
    hint: 'Trial one: feed yourself. Ride west to the market stalls.',
    x: 620, y: 1240, reward: 30,
    dialogue: [
      ['Auntie Fen', 'Fresh mackerel for the little clerk! Cooking at home again?'],
      ['Daju', 'Rent is 1,800. Home cooking is how I survive.'],
    ],
  },
  {
    id: 'deliver', title: 'Deliver the document to East Food Street',
    hint: 'Cross the Rainbow Bridge — the river only opens at road bridges.',
    x: 3120, y: 1210, reward: 60,
    dialogue: [
      ['Chef Bao', 'The contract, on time! Your grandpa delivered on this same bike.'],
      ['Daju', 'Grandpa… rode a bicycle too?'],
    ],
  },
  {
    id: 'help', title: 'Help Granny Turtle in Riverside Park',
    hint: 'She dropped her shopping by the fountain path.',
    x: 2050, y: 2140, reward: 40,
    dialogue: [
      ['Granny Turtle', 'Thank you, dear. Your grandfather built this park for everyone.'],
      ['Daju (inner voice)', 'A hundred billion, and he still cared about a park bench.'],
    ],
  },
  {
    id: 'sign', title: 'Sign at Grandpa’s Bank — right paw!',
    hint: 'Final stop of the day. No coward clause. Take the hundred billion.',
    x: 2150, y: 720, reward: 100,
    dialogue: [
      ['The Agent', 'Well? Ten million safe, or the hundred billion and the trials?'],
      ['Daju', 'Grandpa taught me: always play it safe — so I refuse the coward clause. The hundred billion is mine!'],
      ['The Agent', 'Ha! That is your grandfather’s spirit. Trial one: passed.'],
    ],
  },
];

export const NPC_DEFS = [
  { name: 'Mimi', species: 'cat', color: '#f7f3ea', accent: '#ff6b9d', x: 1560, y: 800, home: [1560, 800], lines: ['Top floor, Daju. And fix your tie!', 'The agent never smiles. Today he smiled.'] },
  { name: 'Auntie Fen', species: 'cat', color: '#c98d5e', accent: '#19b5a6', x: 660, y: 1270, home: [660, 1270], lines: ['Mackerel is freshest before nine!', 'You cook better than my son-in-law.'] },
  { name: 'Chef Bao', species: 'panda', color: '#ffffff', accent: '#e07b12', x: 3060, y: 1240, home: [3060, 1240], lines: ['Noodles first, billionaire later.', 'Your grandpa loved my scallion oil noodles.'] },
  { name: 'Granny Turtle', species: 'turtle', color: '#8fce7a', accent: '#7a6a9c', x: 2010, y: 2180, home: [2010, 2180], lines: ['Slow and steady, dear.', 'This park was your grandpa’s gift to the city.'] },
  { name: 'Old Chen', species: 'dog', color: '#b08968', accent: '#3d4451', x: 900, y: 1430, home: [900, 1430], lines: ['Bus is late again. One hour, every day.', 'Heard the news, kid? Stay grounded.'] },
  { name: 'Xiaoyu', species: 'rabbit', color: '#f2f2f2', accent: '#ffc93c', x: 1700, y: 1120, home: [1700, 1120], lines: ['The plaza fountain makes rainbows at noon!', 'I collect golden fish cans too. Race you!'] },
  { name: 'Captain Hu', species: 'cat', color: '#5d6d7e', accent: '#22304a', x: 2565, y: 1300, home: [2565, 1300], lines: ['Bridge is clear. Mind the traffic.', 'East bank sunsets are the best in Jinghai.'] },
  { name: 'Teacher Lin', species: 'owl', color: '#a98a68', accent: '#19b5a6', x: 3120, y: 2190, home: [3120, 2190], lines: ['Kittens, line up! Field trip to the park.', 'Reading is also independent survival.'] },
];

export const CAR_COLORS = ['#e74c3c', '#3498db', '#f39c12', '#2ecc71', '#9b59b6', '#ecf0f1', '#e67e22', '#1abc9c'];
