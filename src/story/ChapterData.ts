/**
 * Authored story content: dialogue beats, Echo memories, tutorial hints,
 * boss lines and both endings. Kept in narrative-sized chunks of
 * information (no lore dumps).
 */

export interface DialogueLine {
  speaker: string;
  text: string;
}

export interface TutorialHint {
  id: string;
  title: string;
  body: string;
  /** Shown when the player presses into the trigger zone. */
}

export interface BossLines {
  intro: DialogueLine[];
  phase2: DialogueLine[];
  defeat: DialogueLine[];
  choicePrompt: string;
}

export const BOSS_LINES: BossLines = {
  intro: [
    { speaker: 'Sada', text: 'Ren. You came back up the path.' },
    { speaker: 'Ren', text: 'You rang the bell without a clapper, Sada. Or someone did.' },
    { speaker: 'Sada', text: 'The clapper rests in your pack, Ren. What do you think rings a bell — the bronze, or the one who refuses to let it go?' },
    { speaker: 'Ren', text: 'Then you understand it has to end tonight.' },
    { speaker: 'Sada', text: 'It already ended, once. Blade first, then the rest.' },
  ],
  phase2: [
    { speaker: 'Sada', text: 'I can hear it in you — the bell you never stopped carrying. Let me ring it out of your hands.' },
    { speaker: 'Ren', text: 'You taught me to listen. I am listening.' },
  ],
  defeat: [
    { speaker: 'Sada', text: 'Enough. Enough. A guardian does not strike a ringing bell again.' },
    { speaker: 'Ren', text: 'Then let it ring once more. Or let it rest — but it’s their choice, not yours.' },
    { speaker: 'Sada', text: 'Choose, Ren. The tower is listening.' },
  ],
  choicePrompt: 'The bell waits above. Ring it, and the valley wakes. Keep it silent, and the survivors walk free — unseen, and free.',
};

export interface EndingDef {
  id: 'open' | 'hidden';
  kicker: string;
  title: string;
  subtitle: string;
  epilogue: string;
  choiceVerb: string;
  choiceTag: string;
  choiceBody: string;
}

export const ENDINGS: Record<'open' | 'hidden', EndingDef> = {
  open: {
    id: 'open',
    kicker: 'The Open Path',
    title: 'Ring the Bell',
    subtitle: 'The truth of Ashfall Night can finally be shared.',
    epilogue: `The great bell spoke for the first time in years, and its voice fell like rain over Amahara Vale.

Doors opened. Lanterns lifted. Neighbours came up the mountain path with food in their hands and questions in their eyes — and for the first time, the survivors did not have to hide from the answering.

Sada stood in the tower doorway and said nothing at first. Then, quietly: “I kept them safe. I could not keep them whole.”

Ren placed the clapper back into the bell’s throat and stepped aside, so the valley might decide for itself what sound it wanted to make next.`,
    choiceVerb: 'Ring the Bell — The Open Path',
    choiceTag: 'Let the truth be told.',
    choiceBody: 'Ren rings the restored bell. The survivors emerge and the truth of Ashfall Night can finally be shared. It risks exposing them in the short term, but gives them a chance to reconnect with neighbouring settlements.',
  },
  hidden: {
    id: 'hidden',
    kicker: 'The Hidden Path',
    title: 'Keep the Bell Silent',
    subtitle: 'Their names and history remain private.',
    epilogue: `Ren left the bell silent and opened the old smugglers’ path below the shrine — moss-choked, unmapped, and known only to those who had kept its secret.

One by one, the survivors walked down out of the valley under the cover of night mist. No bell announced them. No road remembered their leaving. They carried no banners and told no soldiers anything at all.

Sada watched from the tower and, for the first time in years, let his shoulders fall. “You did what I could not,” he said. “You gave them a leaving instead of a hiding.”

The bell stayed silent above Amahara, but the valley was no longer a prison. Some silences, Ren learned, are not the same as forgetting.`,
    choiceVerb: 'Keep the Bell Silent — The Hidden Path',
    choiceTag: 'Let them leave in peace.',
    choiceBody: 'Ren leaves the bell silent and opens a concealed route for the survivors to leave safely. Their names and history remain private for now, but they are no longer trapped in the valley.',
  },
};

export const NARRATION: Record<string, DialogueLine[]> = {
  'road-intro': [
    { speaker: 'Ren', text: 'Years since I walked this road east. The bell rang last night — clear as Ashfall — with no clapper in it.' },
    { speaker: 'Ren', text: 'Someone is pulling the rope. I need to know who.' },
  ],
  'road-depth': [
    { speaker: 'The Path', text: 'W / S — move through the depth of the lane. A D — travel the road. A guard can be met head-on, or stepped around.' },
  ],
  'road-echo': [
    { speaker: 'The Path', text: 'Press Q near marked stones and bells. The Echo charm listens for what the valley still remembers. Space — jump. Shift — dodge.' },
  ],
  'road-first-guard': [
    { speaker: 'Wayfinder Guard', text: 'Hold there. The road is closed. State your business, traveller.' },
    { speaker: 'The Path', text: 'J — quick sword. K — heavy sword. L just before his strike lands — deflect. Shift — dodge through.' },
  ],
  'village-intro': [
    { speaker: 'Ren', text: 'The village still stands. Nobody lives in it — or nobody lives where the road can see.' },
    { speaker: 'Ren', text: 'Hidden doors, unlit windows. Forty-one names in chalk. Sada has been keeping this valley quiet for a very long time.' },
  ],
  'village-stealth': [
    { speaker: 'The Path', text: 'Ctrl — crouch and move quietly. E — silent takedown from behind. Q — ring the Echo bell to draw their eyes somewhere else.' },
  ],
  'village-exit': [
    { speaker: 'Ren', text: 'The bamboo path. The guards watch it close. I will have to move like the wind through it.' },
  ],
  'bamboo-intro': [
    { speaker: 'Ren', text: 'Bamboo keeps secrets better than people. Listen first. Move second.' },
  ],
  'bamboo-elite': [
    { speaker: 'The Path', text: 'Iron Guard ahead. His heavy swings break a careless guard — dodge them, or deflect with perfect timing. K — heavy attacks shatter his posture faster.' },
  ],
  'bamboo-exit': [
    { speaker: 'Ren', text: 'The shrine. I can smell pine smoke and old bronze. Whatever Sada is hiding, it is kept here.' },
  ],
  'shrine-intro': [
    { speaker: 'Ren', text: 'The shrine of the three bells. Sada used to say a valley that cannot hear itself cannot heal.' },
    { speaker: 'The Path', text: 'Listen to the stones with Q. The memory teaches the order the bells expect.' },
  ],
  'shrine-solved': [
    { speaker: 'Sada', text: 'You rang them right. The Reed answers first, the Deep carries, the Crane calls them home.' },
    { speaker: 'Ren', text: 'You taught me that. Then you spent ten years making sure nobody else could hear it.' },
    { speaker: 'Sada', text: 'I kept them alive, Ren. Every winter. Every patrol. Come to the tower. We will settle what protection means.' },
  ],
  'shrine-exit': [
    { speaker: 'Ren', text: 'Up to the tower, then. The last bell. The last guardian.' },
  ],
  'tower-intro': [
    { speaker: 'Ren', text: 'The tower. The great bell. And Sada, waiting at the top of the stairs.' },
  ],
  'boss-start': BOSS_LINES.intro,
  'boss-phase2': BOSS_LINES.phase2,
  'boss-defeat': BOSS_LINES.defeat,
};

export const TUTORIAL_TOASTS: Record<string, string> = {
  'road-start': 'A / D — walk the road · W / S — the depth lane',
  'road-jump': 'Space — jump the ledge',
  'road-dodge': 'Shift — dodge',
};
