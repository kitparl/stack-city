import type { Localized } from '../../platform/locale'
import { w } from '../lab/model'

type L = Localized<string>
export type Case = {
  id: string
  title: L
  brief: L
  /** Three of these change the design. The others can wait. */
  asks: { id: string; ask: L; good: boolean; why: L }[]
  facts: L[]
  sums: { ask: L; unit: L; answer: number; how: L }[]
  design: L
  fault: L
  /** What a strong answer covers. The learner compares it with their own text. */
  strong: L[]
}

export const cases: Case[] = [
  {
    id: 'tickets',
    title: w('Sell stadium tickets', 'Stadium tickets becho'),
    brief: w(
      'Design a site that sells tickets for big matches. Fans choose seats on a map and pay.',
      'Badi matches ke tickets bechne wali site design karo. Fans map par seat chunte hain aur pay karte hain.',
    ),
    asks: [
      {
        id: 'peak',
        ask: w('How many fans arrive when the sale opens?', 'Sale khulte hi kitne fans aate hain?'),
        good: true,
        why: w(
          'The opening minute decides the design, not the average day.',
          'Design pehle minute se tay hota hai, average din se nahi.',
        ),
      },
      {
        id: 'twice',
        ask: w('May a seat ever be sold twice?', 'Kya seat kabhi do baar bik sakti hai?'),
        good: true,
        why: w(
          '“Never” means one strict owner for each seat.',
          '“Kabhi nahi” ka matlab har seat ka ek pakka maalik.',
        ),
      },
      {
        id: 'hold',
        ask: w(
          'How long may a fan hold a seat while paying?',
          'Payment ke dauraan seat kitni der rakh sakte hain?',
        ),
        good: true,
        why: w(
          'It decides states, timers and what happens to slow payments.',
          'Isse states, timer aur slow payment ka hal tay hota hai.',
        ),
      },
      {
        id: 'colour',
        ask: w('Which colours does the seat map use?', 'Seat map mein kaunse rang hain?'),
        good: false,
        why: w(
          'Nice to know, but nothing in the design depends on it.',
          'Achha hai, par design mein kuch nahi badalta.',
        ),
      },
      {
        id: 'lang',
        ask: w('Which programming language do you use?', 'Kaunsi programming language hai?'),
        good: false,
        why: w(
          'You may choose. The parts stay the same.',
          'Tum chun sakte ho. Parts wahi rahenge.',
        ),
      },
      {
        id: 'logo',
        ask: w('Will there be a mobile app next year?', 'Kya agle saal mobile app aayega?'),
        good: false,
        why: w('Mention it at the end if there is time.', 'Time bache toh aakhir mein bolo.'),
      },
    ],
    facts: [
      w('300,000 fans in the first 5 minutes', 'Pehle 5 minute mein 300,000 fans'),
      w('Each fan loads the seat map 10 times', 'Har fan seat map 10 baar kholta hai'),
      w('50,000 seats, 2 seats per order', '50,000 seats, har order mein 2 seats'),
    ],
    sums: [
      {
        ask: w(
          'Seat map reads per second in those 5 minutes',
          'Un 5 minutes mein seat map reads per second',
        ),
        unit: w('per second', 'per second'),
        answer: 10000,
        how: w(
          '300,000 × 10 = 3,000,000 reads. 5 minutes are 300 seconds. 3,000,000 / 300 = 10,000.',
          '300,000 × 10 = 3,000,000 reads. 5 minute yaani 300 second. 3,000,000 / 300 = 10,000.',
        ),
      },
      {
        ask: w('Orders until everything is sold', 'Sab bikne tak kitne orders'),
        unit: w('orders', 'orders'),
        answer: 25000,
        how: w(
          '50,000 seats / 2 per order = 25,000. Reads are the big number here, writes are not.',
          '50,000 seats / 2 per order = 25,000. Yahan reads bade hain, writes nahi.',
        ),
      },
    ],
    design: w(
      'Describe the way from “sale opens” to “ticket in the inbox”. Name the parts, the main tables and the calls between them.',
      '“Sale khuli” se “ticket inbox mein” tak ka raasta batao. Parts, main tables aur unke beech ki calls likho.',
    ),
    fault: w(
      'The payment partner answers after 40 seconds instead of 2, and fans press “Pay” again. What happens in your design?',
      'Payment partner 2 ki jagah 40 second mein jawab deta hai, aur fans phir “Pay” dabate hain. Tumhare design mein kya hoga?',
    ),
    strong: [
      w(
        'A waiting room limits how many fans are inside',
        'Waiting room tay karta hai kitne fans andar hain',
      ),
      w(
        'Seat map reads come from a cache, booking does not trust it',
        'Seat map cache se aata hai, booking us par bharosa nahi karti',
      ),
      w(
        'One database rule makes a double sale impossible',
        'Database ka ek rule double sale namumkin karta hai',
      ),
      w(
        'Seat states: free, held until a time, sold',
        'Seat ke states: khaali, ek time tak held, sold',
      ),
      w(
        'Payment has a key per order, so a second press is the same payment',
        'Payment ki key order se hai, toh dobara dabana wahi payment hai',
      ),
      w(
        'A late payment for a released seat is refunded or gets its seat checked again',
        'Chhodi hui seat ka late payment refund hota hai ya seat phir check hoti hai',
      ),
      w(
        'Tickets and mails go out through a queue after the order is stored',
        'Tickets aur mails order save hone ke baad queue se jaate hain',
      ),
      w(
        'You named what to measure: waiting time, failed payments, seats held',
        'Bataya ki kya naapna hai: wait time, fail payments, held seats',
      ),
    ],
  },
  {
    id: 'notify',
    title: w('Send notifications', 'Notifications bhejo'),
    brief: w(
      'Design a service that tells fans about their tickets by push, SMS and mail. Other teams use it.',
      'Aisi service design karo jo push, SMS aur mail se fans ko tickets ke baare mein bataye. Doosri teams ise use karti hain.',
    ),
    asks: [
      {
        id: 'late',
        ask: w(
          'Which messages are worthless when late?',
          'Kaunse messages late hone par bekaar hain?',
        ),
        good: true,
        why: w(
          'A gate change and an advert need different lanes.',
          'Gate change aur advert ko alag lane chahiye.',
        ),
      },
      {
        id: 'twice',
        ask: w(
          'Is a missing message worse than a double one?',
          'Message chhootna bura hai ya do baar aana?',
        ),
        good: true,
        why: w(
          'It decides when you save progress and what repeats do.',
          'Isse tay hota hai progress kab save ho aur repeat ka kya ho.',
        ),
      },
      {
        id: 'limits',
        ask: w(
          'What do the SMS and mail partners allow per second?',
          'SMS aur mail partner har second kitna lete hain?',
        ),
        good: true,
        why: w(
          'Their limit sets your speed, not your servers.',
          'Speed unki limit tay karti hai, tumhare servers nahi.',
        ),
      },
      {
        id: 'font',
        ask: w('Which font is in the mails?', 'Mail mein kaunsa font hai?'),
        good: false,
        why: w(
          'Templates can change without touching the design.',
          'Template badalne se design nahi badalta.',
        ),
      },
      {
        id: 'cloud',
        ask: w('Which cloud do you use?', 'Kaunsa cloud hai?'),
        good: false,
        why: w(
          'Every cloud has queues and databases.',
          'Har cloud mein queues aur databases hain.',
        ),
      },
      {
        id: 'team',
        ask: w('How many people are in the team?', 'Team mein kitne log hain?'),
        good: false,
        why: w(
          'It matters for how you split services, but later.',
          'Services baantne mein kaam aata hai, par baad mein.',
        ),
      },
    ],
    facts: [
      w(
        '5 million fans, 4 messages each per day',
        '50 lakh (5 million) fans, har ek ko din mein 4 messages',
      ),
      w('Peak is 10 times the average', 'Peak average ka 10 guna hai'),
      w('One stored message is about 500 bytes', 'Ek save kiya message lagbhag 500 bytes'),
    ],
    sums: [
      {
        ask: w('Messages per second on average', 'Average messages per second'),
        unit: w('per second', 'per second'),
        answer: 231,
        how: w(
          '5,000,000 × 4 = 20,000,000 a day. A day has 86,400 seconds. That is about 230.',
          '5,000,000 × 4 = 20,000,000 per din. Din mein 86,400 second. Lagbhag 230.',
        ),
      },
      {
        ask: w('Gigabytes stored per day', 'Har din kitne gigabytes'),
        unit: w('GB', 'GB'),
        answer: 10,
        how: w(
          '20,000,000 × 500 bytes = 10,000,000,000 bytes = 10 GB.',
          '20,000,000 × 500 bytes = 10,000,000,000 bytes = 10 GB.',
        ),
      },
    ],
    design: w(
      'Describe the way from “another team asks” to “the phone buzzes”. Where is a message stored, and who picks it up?',
      '“Doosri team ne kaha” se “phone baja” tak ka raasta batao. Message kahan save hota hai, aur kaun uthata hai?',
    ),
    fault: w(
      'A sending program crashes after the SMS went out and before it wrote that down. What does the fan see, and what does your system do?',
      'SMS bhejne ke baad aur likhne se pehle program crash ho gaya. Fan ko kya dikhega, aur system kya karega?',
    ),
    strong: [
      w(
        'Requests are stored first and answered at once',
        'Request pehle save hoti hai, jawab turant',
      ),
      w(
        'Urgent and slow messages have separate queues',
        'Urgent aur dheere messages ki alag queue',
      ),
      w(
        'Each message has an id, and repeats with it are dropped',
        'Har message ki id hai, us id ke repeats chhod diye jaate hain',
      ),
      w(
        'Sending speed follows each partner’s limit',
        'Bhejne ki speed har partner ki limit se chalti hai',
      ),
      w(
        'Retries have growing pauses and an end, then a parking place for failures',
        'Retries mein badhte breaks aur ek ant hai, phir fail messages ki alag jagah',
      ),
      w(
        'What the fan has switched off is checked just before sending',
        'Fan ne kya band kiya hai, ye bhejne se theek pehle check hota hai',
      ),
      w(
        'Order is kept per fan where it matters, not for everyone',
        'Order wahan per fan rakha jahan zaroori hai, sabke liye nahi',
      ),
      w(
        'You named what to measure: age of the oldest waiting message, failures per partner',
        'Bataya ki kya naapna hai: sabse purana ruka message, har partner ke failures',
      ),
    ],
  },
  {
    id: 'links',
    title: w('Shorten links', 'Links chhote karo'),
    brief: w(
      'Design a service that turns long ticket links into short ones and sends visitors on.',
      'Aisi service design karo jo lambe ticket links ko chhota kare aur visitors ko aage bheje.',
    ),
    asks: [
      {
        id: 'ratio',
        ask: w('How many visits per new link?', 'Har naye link par kitni visits?'),
        good: true,
        why: w(
          'Hundreds of reads per write means: cache first.',
          'Har write par saikdon reads yaani: pehle cache.',
        ),
      },
      {
        id: 'life',
        ask: w('Do links ever expire?', 'Kya links kabhi expire hote hain?'),
        good: true,
        why: w(
          'It decides storage, clean-up and whether codes are used again.',
          'Isse storage, safaai aur code dobara dene ka faisla hota hai.',
        ),
      },
      {
        id: 'guess',
        ask: w('Is it bad if someone guesses a link?', 'Koi link guess kar le toh bura hai?'),
        good: true,
        why: w(
          'Counting up is simple but easy to guess. Random codes are not.',
          'Ginti simple hai par guess ho jaati hai. Random code nahi.',
        ),
      },
      {
        id: 'domain',
        ask: w('What is the domain called?', 'Domain ka naam kya hai?'),
        good: false,
        why: w('One line in the settings.', 'Settings mein ek line.'),
      },
      {
        id: 'admin',
        ask: w('Should the admin page have a dark mode?', 'Admin page mein dark mode ho?'),
        good: false,
        why: w('Not today.', 'Aaj nahi.'),
      },
      {
        id: 'os',
        ask: w(
          'Which operating system do the servers run?',
          'Servers par kaunsa operating system hai?',
        ),
        good: false,
        why: w('It changes nothing here.', 'Yahan kuch nahi badalta.'),
      },
    ],
    facts: [
      w(
        '1 million new links per day, kept for 5 years',
        'Har din 10 lakh (1 million) naye links, 5 saal rakhne hain',
      ),
      w('100 visits per link', 'Har link par 100 visits'),
      w('Codes use 62 characters: a–z, A–Z, 0–9', 'Code mein 62 characters: a–z, A–Z, 0–9'),
    ],
    sums: [
      {
        ask: w('Visits per second on average', 'Average visits per second'),
        unit: w('per second', 'per second'),
        answer: 1157,
        how: w(
          '1,000,000 × 100 = 100,000,000 a day. Divided by 86,400 seconds that is about 1,160.',
          '1,000,000 × 100 = 100,000,000 per din. 86,400 second se divide: lagbhag 1,160.',
        ),
      },
      {
        ask: w('Links after 5 years, in billions', '5 saal baad links, billions mein'),
        unit: w('billion', 'billion'),
        answer: 1.8,
        how: w(
          '1,000,000 × 365 × 5 = 1,825,000,000. Six characters give 62⁶ ≈ 57 billion codes, so 6 are enough.',
          '1,000,000 × 365 × 5 = 1,825,000,000. Chhe characters yaani 62⁶ ≈ 57 billion codes, toh 6 kaafi hain.',
        ),
      },
    ],
    design: w(
      'How is a code made, where is it stored, and what happens from click to redirect?',
      'Code kaise banta hai, kahan save hota hai, aur click se redirect tak kya hota hai?',
    ),
    fault: w(
      'A star shares one link and it gets half of all visits. The cache server holding it restarts. What happens?',
      'Ek star ne link share kiya aur aadhi visits usi par hain. Jis cache server par woh hai, woh restart ho gaya. Kya hoga?',
    ),
    strong: [
      w(
        'Codes come from a random choice or a hidden counter, and clashes are handled',
        'Code random ya chhupi ginti se, aur takraav sambhala gaya',
      ),
      w(
        'The code is the key of the table, so one read finds it',
        'Code hi table ki key hai, ek read mein mil jaata hai',
      ),
      w(
        'Popular links sit in a cache close to the visitors',
        'Popular links visitors ke paas cache mein hain',
      ),
      w(
        'After a restart only one request refills the cache',
        'Restart ke baad ek hi request cache bharti hai',
      ),
      w(
        'You said whether the browser may remember the redirect, and what that hides from your counts',
        'Bataya ki browser redirect yaad rakhe ya nahi, aur usse ginti par kya asar hai',
      ),
      w(
        'Visits are counted on the side, not during the redirect',
        'Visits alag se gini jaati hain, redirect ke dauraan nahi',
      ),
      w(
        'Harmful targets are checked and can be switched off',
        'Kharab links check hote hain aur band kiye ja sakte hain',
      ),
      w(
        'You named what to measure: redirect time, cache hits, unknown codes',
        'Bataya ki kya naapna hai: redirect time, cache hits, anjaan codes',
      ),
    ],
  },
  {
    id: 'score',
    title: w('Show live scores', 'Live score dikhao'),
    brief: w(
      'Design the live score for a cricket final. Millions watch the same number change.',
      'Cricket final ka live score design karo. Laakhon log ek hi number ko badalte dekhte hain.',
    ),
    asks: [
      {
        id: 'delay',
        ask: w(
          'How old may the score on the screen be?',
          'Screen par score kitna purana ho sakta hai?',
        ),
        good: true,
        why: w(
          'Two seconds allow caching everywhere. Zero does not.',
          'Do second chalein toh har jagah cache. Zero mein nahi.',
        ),
      },
      {
        id: 'viewers',
        ask: w('How many people watch at the same time?', 'Ek saath kitne log dekhte hain?'),
        good: true,
        why: w(
          'Millions of open connections are a different problem from a few thousand.',
          'Laakhon open connections aur kuch hazaar alag problem hain.',
        ),
      },
      {
        id: 'miss',
        ask: w('May a viewer skip an update?', 'Kya viewer koi update chhod sakta hai?'),
        good: true,
        why: w(
          'If only the newest score matters, lost updates repair themselves.',
          'Sirf naya score chahiye toh khoya update khud theek ho jaata hai.',
        ),
      },
      {
        id: 'sound',
        ask: w('Is there a sound at a wicket?', 'Wicket par awaaz aati hai?'),
        good: false,
        why: w('The phone can do that by itself.', 'Phone khud kar sakta hai.'),
      },
      {
        id: 'history',
        ask: w('Do you support matches from 1983?', '1983 ke matches bhi chahiye?'),
        good: false,
        why: w(
          'Old scores are just files. Do live first.',
          'Purane scores bas files hain. Pehle live karo.',
        ),
      },
      {
        id: 'db',
        ask: w('Is the database open source?', 'Database open source hai?'),
        good: false,
        why: w('It does not change the flow.', 'Flow nahi badalta.'),
      },
    ],
    facts: [
      w('12 million people watch at once', '1.2 crore (12 million) log ek saath'),
      w('Phones ask for the score every 6 seconds', 'Phones har 6 second mein score poochte hain'),
      w('One answer is 1 kilobyte', 'Ek jawab 1 kilobyte'),
    ],
    sums: [
      {
        ask: w('Questions per second', 'Har second kitne sawaal'),
        unit: w('per second', 'per second'),
        answer: 2000000,
        how: w(
          '12,000,000 / 6 = 2,000,000. No single database answers that. Caches near the viewers can.',
          '12,000,000 / 6 = 2,000,000. Koi ek database ye nahi sambhalega. Viewers ke paas wale caches sambhalenge.',
        ),
      },
      {
        ask: w('Gigabytes sent per second', 'Har second kitne gigabytes'),
        unit: w('GB', 'GB'),
        answer: 2,
        how: w(
          '2,000,000 × 1 KB = 2 GB every second. Sending only what changed makes that much smaller.',
          '2,000,000 × 1 KB = har second 2 GB. Sirf jo badla woh bhejo toh bahut kam.',
        ),
      },
    ],
    design: w(
      'Follow one run from the scorer’s tablet to a phone in a train. Which steps are there, and where are copies kept?',
      'Ek run ko scorer ke tablet se train mein baithe phone tak follow karo. Kaunse steps hain, aur copies kahan hain?',
    ),
    fault: w(
      'The scorer’s connection drops for 90 seconds during the last over. What do 12 million people see?',
      'Aakhri over mein scorer ka connection 90 second ke liye chala gaya. 1.2 crore log kya dekhenge?',
    ),
    strong: [
      w(
        'One place takes in scores, and each has a rising number',
        'Score ek jagah aata hai, har update ka badhta number',
      ),
      w('Viewers never reach the database', 'Viewers database tak pahunchte hi nahi'),
      w(
        'Copies near the viewers live for a second or two',
        'Viewers ke paas ki copies ek-do second jeeti hain',
      ),
      w(
        'You compared asking again and again with an open connection',
        'Baar-baar poochne aur open connection ko compare kiya',
      ),
      w('An older number never replaces a newer one', 'Purana number naye ko kabhi nahi hatata'),
      w(
        'The screen says how old the score is when updates stop',
        'Updates ruk jaayein toh screen batati hai score kitna purana hai',
      ),
      w('A second input path exists for the scorer', 'Scorer ke liye doosra raasta hai'),
      w(
        'You named what to measure: age of the score on real phones',
        'Bataya ki kya naapna hai: asli phones par score kitna purana hai',
      ),
    ],
  },
]
