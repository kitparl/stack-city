// "How to play" for first-time players, and the save status shown in every top bar.
// Mission IDs, button names and key names stay the same in both languages.
import type { Locale } from '../../src/platform/locale'

export const guideSections = ['about', 'loop', 'missions', 'controls', 'save'] as const
export type GuideSection = (typeof guideSections)[number]

type Pair = { name: string; text: string }

export type GuideCopy = {
  open: string
  title: string
  intro: string
  contents: string
  close: string
  start: string
  language: string
  headings: Record<GuideSection, string>
  about: string[]
  loop: string[]
  missions: Pair[]
  controls: Pair[]
  save: string[]
  download: string
  nothingYet: string
  badge: {
    saved: string
    idle: string
    off: string
    at: (time: string) => string
    open: string
  }
}

const en: GuideCopy = {
  open: 'How to play',
  title: 'How to play Stack City',
  intro:
    'It is match day and the stadium’s ticket site is struggling. You are the engineer. Each mission is a real problem that busy booking sites face.',
  contents: 'Guide sections',
  close: 'Close',
  start: 'Start playing',
  language: 'Guide language',
  headings: {
    about: 'What is Stack City?',
    loop: 'How every mission works',
    missions: 'The missions',
    controls: 'Buttons and keys',
    save: 'Your progress is saved',
  },
  about: [
    'Build it: add a part, write a query or choose a rule.',
    'Break it: run a test and watch what happens on the field.',
    'Explain it: name what caused the change. Only a finished test earns credit, not a click.',
    'No sign-in and nothing to install. Everything runs in your browser.',
  ],
  loop: [
    'Read the briefing: the story, the goal and your budget.',
    'Look before you change anything. Follow one request, open a table or step through events.',
    'Make one change, then run the test.',
    'Compare it with your last run. If you are stuck, hints open one at a time.',
    'When you pass, a Next button takes you to the following mission.',
  ],
  missions: [
    {
      name: 'TR-01 · The line outside Gate 4',
      text: 'Fans wait for seat pages and the line keeps growing. Trace Asha’s request to see where it waits. Add an API server, an event cache or a bigger database with at most 5 credits. Clear the line by tick 100 without answering live seat checks from an old copy, then keep it working when the traffic changes.',
    },
    {
      name: 'TR-02 · The missing confirmations',
      text: 'Some fans have confirmed tickets but never got a message. Open the tickets and notifications tables. Write a SQL query that lists the ID and seat of every confirmed ticket with no sent notification. Press Ctrl+Enter (⌘+Enter on a Mac) or Run query, select a seat to see why, then try a new challenge.',
    },
    {
      name: 'TR-03 · The last seat',
      text: 'Two fans tap seat B12 at the same moment. Step through both writes to see how the seat gets sold twice. Choose how a seat is claimed and how retries are remembered, then pass five situations and a fresh challenge.',
    },
    {
      name: 'Campaign debrief',
      text: 'Answer three questions about what you found, then run the combined test. Pass it to light up the stadium.',
    },
  ],
  controls: [
    {
      name: 'Mission list',
      text: 'At the top left. Jump to any mission or the debrief. Your work in each one is kept.',
    },
    { name: 'Briefing', text: 'In TR-01. Shows the story and goal again.' },
    {
      name: 'Notebook',
      text: 'In TR-01. What you have shown so far, saved moments, your notes, key words and your progress file.',
    },
    {
      name: 'Reduce motion',
      text: 'Turns off animation. Results appear at once.',
    },
    { name: 'Language', text: 'English or Hinglish. Your work stays as it is.' },
    {
      name: 'Keyboard',
      text: 'Tab and Shift+Tab move, Enter chooses, Escape closes or cancels, Ctrl+Enter runs a query.',
    },
  ],
  save: [
    'The game saves by itself after every change, in this browser on this device. The badge at the top shows it.',
    'Open the site again and you continue where you stopped.',
    'Another browser, another phone, a private window or clearing site data will not have your progress.',
    'To keep a copy or move to another device, download your save file. Load it from the Notebook in TR-01, or from “Your progress file” at the bottom of TR-02, TR-03 and the debrief.',
    'The file contains your SQL and notes. Keep it private.',
  ],
  download: 'Download save file',
  nothingYet: 'Nothing is saved yet. Play a little and it saves by itself.',
  badge: {
    saved: 'Saved on this device',
    idle: 'Autosave on',
    off: 'Not saving',
    at: (time) => `Last saved at ${time}`,
    open: 'About saving',
  },
}

const hi: GuideCopy = {
  open: 'Kaise khelein',
  title: 'Stack City kaise khelein',
  intro:
    'Aaj match day hai aur stadium ki ticket site atak rahi hai. Engineer tum ho. Har mission ek asli problem hai jo badi booking sites ke saath hoti hai.',
  contents: 'Guide ke hisse',
  close: 'Band karo',
  start: 'Khelna shuru karo',
  language: 'Guide ki bhasha',
  headings: {
    about: 'Stack City kya hai?',
    loop: 'Har mission kaise chalta hai',
    missions: 'Missions',
    controls: 'Buttons aur keys',
    save: 'Tumhari progress save hoti hai',
  },
  about: [
    'Banao: koi part lagao, query likho ya rule chuno.',
    'Todo: test chalao aur field par dekho kya hota hai.',
    'Samjhao: batao badlav kis wajah se hua. Credit sirf poore test se milta hai, click se nahi.',
    'Na sign-in, na install. Sab kuch tumhare browser mein chalta hai.',
  ],
  loop: [
    'Briefing padho: kahani, goal aur tumhara budget.',
    'Kuch badalne se pehle dekho. Ek request follow karo, table kholo ya events step karo.',
    'Ek badlav karo, phir test chalao.',
    'Pichle run se compare karo. Atak gaye toh hints ek-ek karke khulte hain.',
    'Pass hote hi Aage button agle mission par le jaata hai.',
  ],
  missions: [
    {
      name: 'TR-01 · Gate 4 ke bahar ki line',
      text: 'Fans seat pages ka wait kar rahe hain aur line badhti ja rahi hai. Asha ki request trace karo aur dekho woh kahan atakti hai. 5 credits ke andar API server, event cache ya bada database lagao. Tick 100 tak line khatam karo, live seat check ka jawab purani copy se mat do, phir traffic badalne par bhi design chalna chahiye.',
    },
    {
      name: 'TR-02 · Gum hue confirmations',
      text: 'Kuch fans ke tickets confirmed hain par unhe message nahi mila. Tickets aur notifications tables kholo. Aisi SQL query likho jo har confirmed ticket ki ID aur seat de jiski sent notification nahi hai. Ctrl+Enter (Mac par ⌘+Enter) ya Query chalao dabao, seat select karke wajah dekho, phir naya challenge karo.',
    },
    {
      name: 'TR-03 · Aakhri seat',
      text: 'Do fans ek hi pal mein seat B12 dabaate hain. Dono writes step karke dekho seat do baar kaise bikti hai. Seat claim karne aur retries yaad rakhne ka tareeka chuno, phir paanch situations aur ek naya challenge pass karo.',
    },
    {
      name: 'Campaign ka nateeja',
      text: 'Jo samjha uske teen sawaalon ke jawab do, phir combined test chalao. Pass karoge toh stadium roshan ho jaayega.',
    },
  ],
  controls: [
    {
      name: 'Mission list',
      text: 'Upar left mein. Kisi bhi mission ya nateeje par jao. Har mission ka kaam rehta hai.',
    },
    { name: 'Mission samjho', text: 'TR-01 mein. Kahani aur goal dobara dikhata hai.' },
    {
      name: 'Notebook',
      text: 'TR-01 mein. Ab tak kya dikhaya, save kiye pal, tumhare notes, kaam ke shabd aur progress file.',
    },
    {
      name: 'Animation kam karo',
      text: 'Animation band. Nateeja turant dikhta hai.',
    },
    { name: 'Bhasha', text: 'English ya Hinglish. Tumhara kaam waisa hi rehta hai.' },
    {
      name: 'Keyboard',
      text: 'Tab aur Shift+Tab se aage-peeche, Enter se chuno, Escape se band ya cancel, Ctrl+Enter se query chalao.',
    },
  ],
  save: [
    'Har badlav ke baad game khud save karta hai, isi browser aur isi device par. Upar wala badge yahi dikhata hai.',
    'Site dobara kholo, wahin se shuru karo jahan ruke the.',
    'Doosre browser, doosre phone, private window ya site data clear karne par progress nahi milegi.',
    'Copy rakhni ho ya doosre device par le jaani ho, toh save file download karo. Use TR-01 ki Notebook se, ya TR-02, TR-03 aur nateeje ke neeche “Tumhari progress file” se load karo.',
    'File mein tumhari SQL aur notes hain. Ise private rakho.',
  ],
  download: 'Save file download karo',
  nothingYet: 'Abhi kuch save nahi hua. Thoda khelo, game khud save karega.',
  badge: {
    saved: 'Is device par saved',
    idle: 'Autosave on',
    off: 'Save nahi ho raha',
    at: (time) => `Aakhri save ${time} par`,
    open: 'Saving ke baare mein',
  },
}

export const guide: Record<Locale, GuideCopy> = { en, 'hi-Latn': hi }
