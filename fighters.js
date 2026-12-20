'use strict';

const fighters = [
  {
    id: 'akshat',
    name: 'Akshat',
    title: 'The Charmer',
    icon: 'heart',
    color: '#ff529d',
    speed: 390,
    moves: ['Flirt Jab', 'Heartbreaker', 'Flying Kiss'],
    tactic: 'Blow a heart across the rooftop. Follow it in with a high kick.',
    intro: [
      'Game is game.',
      'Stop staring. Or don’t.',
      'Is it hot up here, or is that you?',
      'Careful. I’m a hell of a catch.',
    ],
    hit: ['Did you feel that spark?', 'Game is game.', 'You’re blushing. Cute.'],
    special: ['Catch this, sweetheart!', 'Sealed with a kiss.', 'One kiss. Lights out.'],
    win: ['Same time tomorrow, gorgeous?', 'I knew you’d fall for me.'],
  },
  {
    id: 'adwika',
    name: 'Adwika',
    scale: 0.75,
    title: 'The Wildcat',
    icon: 'claws',
    color: '#c489ff',
    speed: 425,
    moves: ['Wild Slap', 'Pounce & Bite', 'Hair Snatch'],
    tactic: 'Pounce to close the gap. Grab their hair up close to break a block.',
    intro: ['Psspsspss me again. I dare you.', 'Run. I like the chase.', 'Grrrr… who woke me up?'],
    hit: ['HISSS!', 'Claws out!', 'I said I bite!'],
    special: ['Got your hair!', 'Bad hair day!', 'Down, human!'],
    win: ['Nine lives. Didn’t need the other eight.', 'Now I can nap.'],
  },
  {
    id: 'shantanu',
    name: 'Shantanu',
    title: 'The Foodie',
    icon: 'burger',
    color: '#34f5d2',
    speed: 360,
    moves: ['Snack Attack', 'Gut Punch', 'Feast Kick'],
    tactic: 'Take a bite to heal, then launch a flying kick. The uppercut sends rivals airborne.',
    intro: [
      'Six damn burgers. That was breakfast.',
      'I’m hungry as hell. Make it quick.',
      'Who the hell ate my fries?',
    ],
    flirt: ['Hey, cutie. Biryani after this?', 'Damn, girl. Dinner’s on me.'],
    hit: ['Oh hell yeah!', 'Where’s my damn lunch?', 'Holy shit, that landed!'],
    special: ['Bite, kick, repeat!', 'Get the hell off my plate!', 'Extra damn cheese!'],
    win: ['Abs of steel. Stomach of a damn god.', 'Shit, I’m starving again.'],
  },
];

if (typeof module !== 'undefined') module.exports = fighters;
