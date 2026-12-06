export interface GuideTopic {
  id: string;
  category: 'weekend' | 'racecraft' | 'controls' | 'shortcut';
  title: string;
  keywords: string[];
  summary: string;
  steps: string[];
  quickAction?: 'free_practice' | 'qualifying' | 'quick_race' | 'garage' | 'shortcut';
  quickActionLabel?: string;
}

export const APEX_GUIDE_TOPICS: GuideTopic[] = [
  {
    id: 'apexracer00-overview',
    category: 'weekend',
    title: 'Welcome to ApexRacer00 Play Assistant',
    keywords: ['apexracer00', 'help', 'guide', 'start', 'play', 'how to play', 'web'],
    summary:
      'ApexRacer00 (Apex Formula GP) lets you race across 15 Small, Medium, and Large circuits with Free Practice, Qualifying Shootout, Grand Prix Races, Time Trials, and Custom Championships.',
    steps: [
      'Choose from 15 circuits (compact Sprint bowls, classic GP tracks, and floodlit endurance street runs) in Select Track or Garage.',
      'Start with Free Practice (FP1) to learn corner braking points and test tyre compounds & wing setups.',
      'Enter Qualifying (Q1) to set a flying lap and lock in your Pole Position or Top-8 starting grid slot.',
      'Launch the Grand Prix straight from your qualified grid position with pit stops, dynamic rain, DRS, and ERS.',
    ],
    quickAction: 'free_practice',
    quickActionLabel: 'Launch Free Practice (FP1)',
  },
  {
    id: 'free-practice-guide',
    category: 'weekend',
    title: 'Free Practice (FP1) Guide',
    keywords: ['free practice', 'practice', 'fp1', 'setup', 'warm up', 'test', 'laps'],
    summary:
      'Use the 5-minute Free Practice session to test car balance, fuel load, and Soft/Medium/Hard/Inter/Wet tyres with zero grid pressure.',
    steps: [
      'Cars spawn cleanly spaced on track with an immediate green flag so you can push straight away.',
      'Watch live Sector 1, Sector 2, and Sector 3 splits at the top-left to measure setup changes.',
      'Press [B] (or tap BOX on mobile) anytime to test pit entry and swap compounds before Qualifying.',
      'Click End Session anytime when ready to view lap times and jump straight into Qualifying.',
    ],
    quickAction: 'free_practice',
    quickActionLabel: 'Start Free Practice',
  },
  {
    id: 'qualifying-guide',
    category: 'weekend',
    title: 'Qualifying (Q1) & Pole Position',
    keywords: ['qualifying', 'quali', 'q1', 'pole', 'grid', 'hotlap', 'shootout'],
    summary:
      'Set your fastest valid lap within 3 flying laps (or 3:00 session clock) to earn P1 Pole Position and set your starting grid slot for the race.',
    steps: [
      'Stay strictly inside the white track lines — cutting corners invalidates your current lap time.',
      'Run Soft tyres and deploy ERS [Shift] + DRS [F] on the long straights for maximum top speed.',
      'After Qualifying ends, tap "Start Grand Prix from P{X}" to race directly from your earned grid slot.',
    ],
    quickAction: 'qualifying',
    quickActionLabel: 'Start Qualifying (Q1)',
  },
  {
    id: 'tyres-pit-weather',
    category: 'racecraft',
    title: 'Tyres, Weather & Pit Stop Strategy',
    keywords: ['tires', 'tyres', 'rain', 'wet', 'inter', 'soft', 'medium', 'hard', 'pit', 'box', 'weather'],
    summary:
      'Matching your tyre compound to track wetness is critical: dry slicks aquaplane in rain, while Inter/Wet tyres overheat on dry tarmac.',
    steps: [
      'Dry track: Soft (C5) gives fastest qualifying grip, Medium balances pace & wear, Hard goes longest.',
      'Drizzle / Light Rain: Pit [B] for green Intermediates [4] before slicks lose braking grip.',
      'Heavy Storm: Switch to blue Full Wet [5] tyres to cut standing water aquaplaning.',
    ],
    quickAction: 'garage',
    quickActionLabel: 'Open Garage & Setup',
  },
  {
    id: 'drs-ers-controls',
    category: 'controls',
    title: 'Controls: Keyboard, Mobile Touch & Gamepad',
    keywords: ['controls', 'wasd', 'mobile', 'phone', 'steer', 'tilt', 'drag', 'drs', 'ers', 'wheel'],
    summary:
      'Drive on PC with W/A/S/D or Arrows, connect a controller/wheel, or race on your phone with Buttons, Drag Wheel, or Tilt Phone steering.',
    steps: [
      'PC Keys: W/Up = Throttle, S/Down = Brake/Reverse, A/D = Steer, F = DRS, Shift = ERS Boost, B = Pit Box, C = Camera.',
      'Phone Touch: Tap "Steer: Buttons" in the bottom-left to cycle between Buttons, Slide Drag Wheel, and Tilt Phone.',
      'Tap "Manual" / "Auto Gas" on the right to toggle automatic throttle for comfortable one-thumb cornering.',
    ],
    quickAction: 'quick_race',
    quickActionLabel: 'Launch Quick Race',
  },
  {
    id: 'custom-shortcut-guide',
    category: 'shortcut',
    title: 'Customize Your Device App Shortcut',
    keywords: ['shortcut', 'app', 'icon', 'install', 'home screen', 'pwa', 'customize', 'logo'],
    summary:
      'Personalize how ApexRacer00 appears on your phone or desktop home screen with custom shortcut names, icon artwork, colors, and window mode.',
    steps: [
      'Tap "Add App Shortcut" on the main menu to open the Shortcut Customizer.',
      'Pick a shortcut name (like ApexRacer00 or Apex GP), choose an emblem style, theme color, and icon shape.',
      'Select Standalone App or Fullscreen mode, preview your tile live, and tap Install or Download Icon.',
    ],
    quickAction: 'shortcut',
    quickActionLabel: 'Customize App Shortcut',
  },
];

export function searchApexGuide(query: string): GuideTopic[] {
  const q = query.trim().toLowerCase();
  if (!q) return APEX_GUIDE_TOPICS;
  const tokens = q.split(/\s+/).filter(Boolean);
  return APEX_GUIDE_TOPICS.filter((topic) => {
    const haystack = [
      topic.title,
      topic.summary,
      ...topic.keywords,
      ...topic.steps,
    ]
      .join(' ')
      .toLowerCase();
    return tokens.every((tok) => haystack.includes(tok));
  });
}
