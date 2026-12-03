/* Short UI copy. */

/* What the hover bubble on the diagonal [MENU] says. */
/** Plain words for each chapter (Nov 28): the one small tag on the picked chapter (THE PLAN) and under the menu's big name. */
export const PLAIN = { stats: 'about me', missions: 'projects', skills: 'what I can do', 'side-quests': 'my jobs', different: 'why me', contact: 'reach me', system: 'sound & motion' };
export const menuTeasers = {
  missions: 'Two projects · the story behind each',
  skills: 'Nine skills, each one proved',
  stats: 'Who I am · why this site exists',
  'side-quests': 'Jobs and teams beyond the keyboard',
  different: 'Four things I do differently',
  contact: 'LinkedIn · email · GitHub · PDF',
  system: 'Quick View · PDF · sound · achievements'
};

/* THE PLAN's preview: three proof stickers for the picked chapter (every fact is from resume.js) */
export const chapterLoot = {
  // never repeats the hub's own stickers (2 live apps · 2,000+ tests); the GPA lives on STATS only (Nov 22, John: "don't repeat stats")
  // (Nov 22, John: "do not allow info, stats, or anything to be repeated twice. Once it's shown, it's not said again"): the preview
  // names what is inside a chapter, never the facts the chapter itself shows
  stats: ['My degree', 'Why this site', 'Off the record'],
  missions: ['Meliona', 'ARCAS', 'The story of each'],
  skills: ['Nine skills', 'Ranked out of 10', 'Where each was proved'],
  'side-quests': ['Team leader', 'AI Solutions Engineer', 'Banquet server'],
  different: ['How I ship', 'How I test', 'How I lead'],
  contact: ['LinkedIn', 'Email', 'Resume PDF']
};
