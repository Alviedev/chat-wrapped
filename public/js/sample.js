// Made-up demo chats, generated right here in the browser. The people and messages are fictional.
function makeSample(kind) {
  let seed = kind === 'duo' ? 7 : 3;
  const rand = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(rand() * a.length)];
  const wpick = (items, weights) => { let r = rand() * weights.reduce((a, b) => a + b, 0); for (let i = 0; i < items.length; i++) { r -= weights[i]; if (r < 0) return items[i]; } return items[0]; };

  const common = ['who is coming saturday?', 'I literally just woke up', 'ok but hear me out', 'tacos tonight??', 'did you see that video', 'that is so true',
    'running 10 min late sorry', 'traffic is insane today', 'the playlist is fire', 'pizza or sushi', 'my boss called me again', 'brunch sunday?', 'I need a vacation',
    'where are we meeting', 'send the pics!!', 'the concert was unreal', 'new phone who dis', 'I found the best coffee place', 'football later?', 'happy friday',
    'that movie was a masterpiece', 'karaoke was a mistake', 'my cat knocked everything over', 'is the gym open tomorrow', 'remind me to buy tickets', 'beach trip in july',
    'who has the charger', 'the group photo is cursed', 'I made pasta from scratch', 'road trip playlist ready', 'birthday plans!!', 'cannot believe it is december already'];
  const jokes = ['I tripped in front of the entire office', 'my mom just liked a post from 2014', 'the waiter called me sir and I said you too', 'accidentally sent my boss a heart emoji',
    'I waved back at someone who was waving at the person behind me', 'the dog ate my airpod. again.', 'I googled my own symptoms and now I have 3 days to live', 'autocorrect changed meeting to meatball'];
  const laughs = ['jajaja', 'JAJAJAJA', 'hahaha', '😂😂😂', 'lmao', '💀', 'jajajaja no puede ser', 'hahaha stop', '🤣'];
  const media = ['<Media omitted>', 'image omitted', 'sticker omitted', 'audio omitted', 'video omitted'];
  const emoji = [' 😂', ' 🔥', ' 🙌', ' 😭', ' 🎉', ' 👀', ' ✨', '', '', '', ''];

  let people, love = [], weights, dayRate, perSession;
  if (kind === 'duo') {
    people = ['Alex', 'Sam']; weights = [1.15, 1]; dayRate = 0.86; perSession = [6, 34];
    love = ['love you', 'love you too ❤️', 'I miss you', 'miss you more 🥺', 'good morning ☀️', 'good morning love', 'good night ❤️', 'night night 😘', 'sorry I fell asleep',
      'can you call me', 'what do you want for dinner', 'I am outside', 'thinking about you', 'you are the best', 'ily', 'dinner date friday?', 'sorry sorry sorry 🙏', 'te amo 💕'];
  } else {
    people = ['Mariana', 'Diego', 'Sofi', 'Beto', 'Lu', 'Carlos']; weights = [1.6, 1.3, 1.1, 0.8, 0.6, 0.25]; dayRate = 0.62; perSession = [5, 45];
  }
  const out = [];
  const start = new Date(2024, 8, 3);
  const end = new Date(2025, 11, 14);
  const pad = n => String(n).padStart(2, '0');
  const stamp = d => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    if (rand() > dayRate) continue;
    const sessions = 1 + (rand() < 0.45) + (rand() < 0.2);
    for (let s = 0; s < sessions; s++) {
      const hour = wpick([8, 10, 13, 16, 19, 21, 23, 1], [kind === 'duo' ? 4 : 1, 2, 3, 3, 4, 5, 3, 1]);
      let t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, Math.floor(rand() * 60)).getTime();
      const n = perSession[0] + Math.floor(rand() * (perSession[1] - perSession[0]));
      let who = wpick(people, weights), lastJoke = null;
      for (let i = 0; i < n; i++) {
        let text;
        if (lastJoke && lastJoke !== who && rand() < 0.75) text = pick(laughs);
        else if (kind === 'duo' && rand() < 0.22) {
          text = pick(love);
          if (/good morning/.test(text)) t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 8, Math.floor(rand() * 50)).getTime();
          if (/good night|night night/.test(text) && new Date(t).getHours() < 21) text = pick(love.filter(x => !/good (morning|night)|night night/.test(x)));
        } else if (rand() < 0.07) { text = pick(jokes); lastJoke = who; out.push(`${stamp(new Date(t))} - ${who}: ${text}`); t += (0.3 + rand() * 2) * 60e3; who = wpick(people.filter(p => p !== who), weights.filter((_, k) => people[k] !== who)); continue; }
        else if (rand() < 0.14) text = pick(media);
        else text = pick(common) + pick(emoji);
        if (!/jaj|hah|lmao|😂|💀|🤣/.test(text)) lastJoke = null;
        out.push(`${stamp(new Date(t))} - ${who}: ${text}`);
        t += (0.2 + rand() * rand() * 9) * 60e3;
        if (rand() < 0.62) { const others = people.filter(p => p !== who); who = wpick(others, weights.filter((_, k) => people[k] !== who)); }
      }
    }
  }
  const header = '01/09/2024, 10:00 - Messages and calls are end-to-end encrypted. No one outside of this chat can read or listen to them.';
  return { text: header + '\n' + out.join('\n'), title: kind === 'duo' ? 'Alex & Sam (sample)' : 'Weekend Crew (sample)' };
}
