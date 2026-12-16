/* =====================================================================
   ALL RESUME CONTENT LIVES HERE (plus script.js for John's lines and
   companies.js for ?company= personalization). Edit text here only.
   Never add a phone number to this file, the site is public.
   ===================================================================== */

export const resume = {
  name: 'John Nguyen',
  first: 'JOHN',
  role: 'AI Solutions Engineer in training',
  hook: "I direct AI agents to build software, then test it like it's going to production.",
  // the title screen tells the story; the board keeps the job line above
  titleHook: 'I had AI agents turn my resume into a game.', // (Nov 28, John: too many words on the title: one short line) // (Nov 22: shortened from "...directed a crew of AI agents to turn mine into a game." so its box stays small on the station)
  status: 'Status: open to opportunities',
  // why this site exists, told as a work story (from DESIGN.md: the problem, the 10-second skim, the scrapped portrait, the agent crew)
  siteStory: [
    ['SETUP', 'Persona 5 has been impactful in my life. Its hero is treated as guilty before he can speak, and I know that frustration of being judged unfairly. A paper resume gets judged in seconds too, so I built mine as a game you play first.'], // (Nov 22, John's own reason)
    ['TENSION', 'I kept hearing that the job market waiting for me was doomed. That fear was loud, and for a while it got to me.'], // (Nov 22, John: "a victim of fearmongering about my future job market")
    ['PIVOT', 'I tuned out the noise and got to work building. I pick a problem I ran into myself, build a tool that solves it, and ship it where people can use it. Every project on this site started that way.'], // (John: "put that all behind me and focus everything into my interest, which is AI. And bet everything on it")
    ['LESSON', 'Directing AI agents is its own skill. They wrote the code. I set the plan, checked every step and threw out what was not good enough.']
  ],
  school: 'GSU · Class of 2029',
  location: 'Atlanta Metropolitan Area',

  links: {
    linkedin: 'https://www.linkedin.com/in/john-n-7978b72b8',
    email: 'john4000.nguyen@gmail.com',
    github: 'https://github.com/ricepillow3000',
    pdf: 'assets/John_Nguyen_Resume.pdf'
  },

  motto: {
    text: "It's not the final judgement of good and evil that's important. What matters is that you come to that decision yourself. That you agonize over it and eventually accept it.",
    by: 'Akane Tsunemori'
  },

  education: {
    school: 'Georgia State University',
    place: 'Atlanta, GA',
    degree: 'Bachelor of Business Administration, Computer Information Systems',
    concentration: 'AI & Analytics',
    dates: 'Aug 2025 - Present',
    grad: 'Class of 2029',
    gpa: '3.88',
    honors: "Dean's List: Fall 2025, Spring 2026"
  },

  missions: [
    {
      id: 'meliona',
      name: 'Portfolio Risk Engine',
      resumeTitle: 'Portfolio Risk Engine (Meliona)',
      target: 'Meliona',
      grade: 'S',
      status: 'LIVE',
      dates: 'Jun 2026 - Sep 2026', // (Nov 22, John: "I finished in September 2026"; it said Present)
      stack: ['Python', 'JavaScript', 'Docker'],
      brief: 'How much could a portfolio lose in a bad year?',
      // the work story (Nov 22, John: "make our website sound like it's telling a story... why I made my projects"): setup, tension,
      // pivot, lesson. Every beat comes from the project's own repo (hero.py STORY, README, PROGRESS.md), nothing invented.
      story: [
        ['SETUP', 'My dad kept asking one question. Which stock can I actually rely on and hold for years? A lot of people ask the same thing.'],
        ['TENSION', 'Nobody can promise that answer, and a risk tool that guesses is worse than none. Every number had to come from live data, checked a second way.'],
        ['PIVOT', 'Steady stocks were only half the plan. People also want fast-growing stocks, so I paired each one with a steady stock that carries the same share of the risk.'],
        ['LESSON', 'Check every number twice, and people can trust the answer.']
      ],
      objectives: [
        'Launched a public web app that estimates how much a portfolio of stocks, ETFs, FX or futures could lose in a bad year.',
        'Runs 10,000 simulated years on live data from Yahoo Finance.',
        'Created 350+ test cases and a live-data audit that rechecks the risk engine.',
        'Directed AI coding agents in a three-role workflow (orchestrator, researcher, builder) to write the Python, every change gated by lint, a security scan and three test suites.'
      ],
      loot: ['0 of 832 checks failed', '8,000+ lines of Python', '7 GitHub Actions workflows', '5 checks on every change'],
      // word for word from the PDF resume (Quick View shows these)
      resume: [
        'Launched a public web app that estimates how much a portfolio of stocks, ETFs, FX, or futures could lose in a bad year, using 10,000 simulated years of live data from Yahoo Finance',
        'Created 350+ test cases and a live-data audit that rechecks risk engine results. In the November 2026 run, 0 of 832 checks failed (831 passed, 1 known warning)',
        'Directed AI coding agents in a 3-role workflow (orchestrator, researcher, builder) to write 8,000+ lines of Python, validated by 5 checks: lint, security scan, and 3 test suites, across 7 GitHub Actions workflows'
      ],
      live: 'https://summer-2026-quant-project-risk-engine-blueprint-production.up.railway.app/',
      repo: 'https://github.com/ricepillow3000/Meliona'
    },
    {
      id: 'arcas',
      name: 'Excel Add-in',
      resumeTitle: 'Excel Add-in (Arcas)',
      target: 'ARCAS',
      grade: 'S',
      status: 'LIVE',
      dates: 'Oct 2026 - Dec 2026',
      stack: ['Python', 'Flask', 'JavaScript', 'CI/CD'],
      brief: 'Finds the broken cells in your spreadsheet and explains them in plain English.',
      // the work story: from the repo (README, CLAUDE.md, docs/SYSTEMS-MAP.md)
      story: [
        ['SETUP', 'The longer I spent in Excel, the more boring it got. I did not want to keep worrying whether past data went in right or wrong. I wanted to look forward, so I built a checker to do it for me.'], // (Nov 22, John's own reason)
        ['TENSION', 'A checker that raises too many false alarms gets ignored, and on 30 real public tables mine raised thousands of them.'], // (Nov 25, John: no "cries wolf" idiom; simple words, the same "false alarms" as the loot and the resume)
        ['PIVOT', 'I traced the false alarms to “NA” codes and blank cells that were never errors, and taught it the difference, without losing a planted error it caught before.'],
        ['LESSON', 'Test on data you have never seen. Blind tests on unseen tables found bugs my own tests missed.']
      ],
      objectives: [
        'Shipped a free, open-source Excel add-in for Windows and Excel on the web, with 199 releases, which flags 8 kinds of spreadsheet mistakes, each with a non-technical reason, and fixes you can undo',
        'Every release now passes 2,000+ automated tests plus mutation testing, which plants bugs on purpose to prove the tests catch them'
      ],
      loot: ['199 of 201 planted errors caught', 'Serious false alarms 5,022 → 710 (−86%)', '2,000+ automated tests', '42 unseen test sheets'],
      resume: [
        'Shipped a free, open-source Excel add-in for Windows and Excel on the web, with 199 releases, which flags 8 kinds of spreadsheet mistakes, each with a non-technical reason, and fixes you can undo',
        'Caught 199 of 201 planted errors (99%) with 0 serious false alarms in 6,954 clean rows across 42 unseen sheets, and every release now passes 2,000+ automated tests and mutation testing',
        'Cut serious false alarms by 86% (5,022 to 710) across 30 public tables by teaching it that R’s “NA” codes and scattered blanks mean missing values, without losing a catch'
      ],
      bestStat: '199 / 201',
      live: 'https://ricepillow3000.github.io/Arcas/',
      repo: 'https://github.com/ricepillow3000/Arcas'
    }
  ],

  /* (Nov 23, John: "my skills look a little bit too [inflated]": set by John to agents 7, testing 6, Python 5,
     evaluation 8, GitHub Actions 6, Flask 5, Git 7, JavaScript 4, Docker 4.)
     Ranks 1–10, or 'MAX'. Each one is backed by proof. `uses` = which projects the
     red string on the Heist Board connects it to. */
  skills: [
    { id: 'agents', name: 'AI Agents (Claude Code)', rank: 7, proof: 'Both apps and this site, built by a crew I direct', uses: ['meliona', 'arcas'] },
    { id: 'testing', name: 'Testing / QA', rank: 6, proof: 'Every app ships with its own test suite', uses: ['meliona', 'arcas'] },
    { id: 'python', name: 'Python', rank: 5, proof: 'Meliona’s engine · ARCAS backend', uses: ['meliona', 'arcas'] },
    { id: 'aieval', name: 'AI Evaluation', rank: 8, proof: 'Audits the engine against live market data', uses: ['meliona'] },
    { id: 'cicd', name: 'GitHub Actions (CI/CD)', rank: 6, proof: 'Every push linted, security-scanned and tested', uses: ['meliona', 'arcas'] },
    { id: 'flask', name: 'Flask', rank: 5, proof: 'ARCAS REST API', uses: ['arcas'] },
    { id: 'git', name: 'Git / GitHub', rank: 7, proof: 'Both projects, public repos', uses: ['meliona', 'arcas'] },
    { id: 'js', name: 'JavaScript', rank: 4, proof: 'Office.js task pane · web UIs', uses: ['meliona', 'arcas'] },
    { id: 'docker', name: 'Docker', rank: 4, proof: 'Meliona deployment', uses: ['meliona'] }
  ],

  different: [
    { title: 'I ship, not just study', fact: 'What I build goes out on a public link, not into a drawer, while I’m still in school.' },
    { title: 'I test like it’s production', fact: 'Nothing I build ships until it passes its tests.' },
    { title: 'I manage AI agents', fact: 'Each agent gets one job, and I review everything they write.' },
    { title: 'I lead under pressure', fact: 'When the rush hits, I am the one teaching the new people.' }
  ],

  sideQuests: [
    {
      title: 'Team Leader (elected)',
      place: 'Business Model Canvas',
      dates: 'Aug 2026 - Present',
      did: [
        'Coordinated the team’s assignments across seven weekly rounds.',
        'Won the whole team over to a commuter pivot after spotting missed parking-deck opportunities, then pitched three high-traffic locations and a contactless sampling plan with geofence advertising.'
      ],
      resume: [
        "Coordinated 35 assignments across 7 weekly rounds for a 5-person team, covering 6 canvas blocks from customer segments to costs, and built on teammates' earlier ideas",
        'Won the whole team over to a commuter pivot after uncovering missed parking deck opportunities; pitched 3 high-traffic locations and a contactless sampling plan with geofence advertising'
      ],
      how: 'Ran 7 weekly rounds and found the parking-deck crowd everyone else missed.',
      stat: ['35', 'assignments run for a 5-person team'],
      lesson: 'Won the whole team over to a commuter pivot and pitched 3 high-traffic spots with geofence ads.'
    },
    {
      title: 'AI Solutions Engineer',
      place: 'SwayForm',
      dates: 'Nov 2026 - Present',
      about: 'Robotics and AI platform teaching grades 6-12 Python, AI models, and humanoid robots, online and on real hardware',
      did: [
        'Blocked 3 ways students could cheat quizzes by moving grading and timing to the server.',
        'Built a GitHub guard that scans every push for 11 kinds of leaked keys and risky packages, using 0 AI tokens.',
        'Closed 7 ways a workflow could hand the team’s keys to outside code, each caught by its own test.',
        'Keeps an automatic package fix only after all 700+ tests pass.'
      ],
      resume: [
        'Blocked 3 ways students could cheat quizzes (faked scores, skipped 15-minute retry waits, early lab unlocks) by moving grading and timing to the server, confirmed by 2 independent review rounds',
        'Built a GitHub guard that scans every push to a robotics learning portal for 11 kinds of leaked keys',
        'Closed 7 ways a workflow could hand the team’s keys to outside code, each now caught by its own test',
        'Set the guard to keep an automatic package fix only after all 700+ tests pass, and to report Actions use nightly, at 466 of the team’s 1,600-minute monthly budget',
        'Join the founder on sales calls to learn what customers need from the software'
      ],
      how: 'Scans every push on every branch for leaked keys and risky packages.',
      stat: ['11', 'kinds of leaked keys caught on every push'],
      lesson: 'Built a GitHub guard for a robotics learning portal that uses 0 AI tokens.'
    },
    {
      title: 'Banquet Server',
      place: 'Dunwoody Country Club',
      dates: 'Feb 2026 - Present',
      did: [
        'On the club’s busiest day of the year, served hundreds of guests while explaining the service routine to each new hire, and kept training new hires after.'
      ],
      resume: [
        "Led a section of 5 new servers and temporary workers serving hundreds of guests on July 4th, the club's busiest day of the year, explaining the service routine as the shift ran, and kept training new hires after"
      ],
      org: 'Dunwoody Country Club Inc',
      how: 'Taught the service routine to each new server as the shift ran.',
      stat: ['5', 'new servers and temps led on July 4th'], // (the bullet above no longer repeats it)
      lesson: 'Served hundreds of guests on July 4th, the club’s busiest day, then kept training new hires after.'
    }
  ],

  funFacts: ['I play drums (200+ BPM on a good day).', 'I love Pierce The Veil.', 'Genuinely scared of bees and wasps.'],

  skillsLine: ['Python', 'JavaScript', 'Flask', 'Docker', 'Git', 'GitHub Actions (Continuous Integration and Deployment, CI/CD)', 'REST APIs', 'Large Language Models (LLMs)', 'Claude Code (AI agent teams)', 'AI Evaluation'],

  analytics: { goatcounter: '' } // e.g. 'johnnguyen' → https://johnnguyen.goatcounter.com/count
};
