# Misinterpreter

Misinterpreter figures out which wrong version of Python a student is running in their head, and then shows the teacher which of those wrong versions are common across the whole class.

A student reads a short program and types what they think it prints. We run the same program on 210 interpreters that are broken on purpose, plus real Python. Each one has a switch flipped for a misconception that turns up again and again in studies of beginner programmers: assigning a list to a new name copies it, `range(2, 5)` includes 5, `return` prints its value, a `while` loop quits partway through its body once the test turns false, and 16 more. If one of the broken interpreters prints exactly what the student wrote, that interpreter is our explanation for the answer.

The home page is the tool itself: type what a short program prints, and real Python and "your Python" (the broken interpreter that prints your answer) run side by side and split on the exact line where your rule kicks in.

![Home page](docs/1-home.png)

## Why

"Predict the output" is one of the most common question types in intro programming, and it usually gets marked right or wrong and nothing more. A student who writes `[1, 2]` where Python prints `[1, 2, 3]` didn't guess at random. They followed a rule, and the rule is wrong. If nobody finds the rule, it comes back in the next unit as a bug the student can't explain, and that's often about when students decide they're "not a programming person."

Researchers have catalogued these rules for decades (du Boulay 1986, Pea 1986, Sorva 2012, Kaczmarczyk et al. 2010, Swidan et al. 2018, Lu & Krishnamurthi 2024). Classroom tools mostly turn them into hand-written multiple-choice distractors, one question at a time. Misinterpreter turns each rule into code, so it works on any program, including one a teacher typed five minutes ago.

## Using it with a class

1. The teacher creates a class (name, question pool, how many questions) and copies a join link. The link carries the whole class setup inside it, so there's nothing to host and no accounts.
2. Students open the link on any device, type a name and answer up to 15 short tracing questions. The engine picks each next question to split the beliefs it still suspects.
3. At the end each student sees their own report and sends it back as a short result code or a small file (paste it into the LMS, email it, whatever the class already uses).
4. The teacher pastes the codes or drops the files into the class page. The dashboard updates: which beliefs to reteach first and who holds them, a students-by-beliefs heatmap, a concept map of where the trouble sits, and a printable report for every student.

![Class dashboard with reteach cards](docs/2-class-dashboard.png)

There's a one-click sample class of 24 simulated students, so you can see a full dashboard before inviting anyone.

![Heatmap and class concept map](docs/3-heatmap.png)

## What's in the app

- Practice and My sessions: anyone can take a diagnosis without a class. Sessions are saved in the browser and can be reopened later.
- Student report: the beliefs the engine is confident about, the evidence for each (which questions the rule reproduces exactly, and where the student got it right anyway), what they wrote next to what Python prints, a prerequisite map of the course and the full answer history. Prints to a single PDF.

  ![Student report](docs/4-student-report.png)

- Classes: join link, result codes or files, "run a student on this device" for a shared classroom computer, reteach cards, heatmap (click a cell for that student's report), CSV export with all 20 probabilities per student, print or save as PDF, and per-class control over which questions are in the pool.
- Replay: real Python on the left and the student's version on the right, stepping through the same program with variables, list memory (shared lists carry the same letter tag, so aliasing is visible) and printed output. One button jumps to the first step where the two machines disagree. You don't fix a mental model by repeating the right answer. You show the student a case where their own model predicts something false.

  ![Replay: the step where the two machines split](docs/5-replay.png)

- Question studio: write your own question and the studio runs it on every broken interpreter as you type. It checks that the code parses, finishes and catches at least one belief before it can be saved, warns when two beliefs give the same wrong answer, lists the beliefs the question can't see, and explains any student answer you paste in. Saved questions can be added to any class pool.

  ![Question studio](docs/6-studio.png)

- Work on a rule: from a report or the catalogue, a student sees one program run on both machines, split on the marked line, then predicts short programs chosen because that rule would print something different from Python. Three right in a row ends it; the finished page prints. If the bank runs out of questions for that rule first, it says so.

  ![Working on one rule](docs/7-fix.png)

- Reteach handout: one printable page per rule for the teacher. It has the rule next to what Python does, a worked example with the split line marked, three predict-the-output questions, and an answer key that lists the wrong answer a student who still holds the rule will write. Opened from a class, it also says how many students in that class hold the rule.

  ![Reteach handout](docs/8-handout.png)

- Follow-up check: after reteaching, one button on the class page makes a short follow-up class (up to 8 questions) that only asks questions able to show the rules found in round one. Send its link to the same students. Its dashboard then lists, by name, which rules are gone, still there or new. The sample class can simulate a follow-up; that simulation assumes each student loses each rule with a 60% chance, and the page says so. It is not a measured effect.

  ![Follow-up: since last time](docs/9-followup.png)

- Does it work?: the evaluation below, with charts and a live panel that runs one simulated student through the real engine and shows the 211 suspects narrowing.
- The 20 beliefs: the catalogue. Each rule sits next to the shortest bank program it changes, run on both machines.
- Your data: download a backup of everything, restore it on another machine, or delete it all.

The student side works on a phone:

<p>
<img src="docs/m-join.png" width="260" alt="Joining a class on a phone">
<img src="docs/m-question.png" width="260" alt="Answering a question on a phone">
</p>

## How it works

- `app/src/engine/parser.ts` and `interp.ts`: a tokenizer, parser and tree-walking interpreter for the part of Python intro courses use (ints, floats, strings, lists, tuples, slicing, `if/elif/else`, `while`, `for`, functions, the usual list and string methods, `print` with `sep` and `end`). It can record a full trace of every step for the replay.
- Each misconception is a flag checked at one place in the interpreter. `ALIAS_COPIES` copies a list on `b = a`. `WHILE_WATCHES` re-checks the loop condition after every statement in the body. `LINKED_VARS` stores `b = a + 1` as a live formula and re-evaluates it whenever `b` is read. With every flag off, the output matches CPython on all 52 bank questions, and the test suite checks this by running `python3` on each one.
- `diagnose.ts`: a hypothesis is a set of at most two beliefs (1 + 20 + 190 = 211). The model assumes a student applies each belief they hold 85% of the time, so on any one question they act like some subset of their beliefs. Answers are compared line by line with an LCS edit distance, so a typo in one line doesn't throw out the whole answer. The posterior is exact because the hypothesis space is small enough to enumerate.
- The next question maximises the mutual information between the student's answer and their hypothesis, using the precomputed output of every machine on every question.
- `session.ts` keeps a session as a list of answers. A result code is just those answers compressed (deflate plus base64url), and the teacher's copy replays them through the same engine, so the student and the teacher always see the same diagnosis.
- `store.ts` keeps classes, questions and sessions in localStorage. There's no server, no account and no AI model at runtime, and nothing a student types leaves their device unless they send it.

## Evaluation

We haven't tested it with a real class yet, so we built a simulated-student harness (`app/eval/run-eval.test.ts`) and made it harsher than the engine's own assumptions: simulated students apply their beliefs 75% of the time (the engine assumes 85%), slip on 12% of answers, and one in ten holds three beliefs, which the engine has no hypothesis for.

Over 400 simulated students, after 15 questions:

| | Adaptive (ours) | Same bank, random order |
|---|---|---|
| Flagged beliefs that were really held | 100% | 96% |
| Held beliefs that were found | 67% | 43% |
| Whole diagnosis exactly right | 62% | 38% |

A student who answers every question correctly gets zero false alarms. The per-belief chart in the app shows where the remaining misses are, mostly beliefs that only one or two bank questions can reach. Better questions are the main fix, which is what the studio is for.

## Tests

From `app/`:

- `npm test`: 88 tests. The interpreter matches CPython on every bank question, every belief changes the output of at least two questions, the sample personas are diagnosed exactly, answers are normalised sensibly, a replayed result code gives the same diagnosis as the live session, the sample class builds, and the new pieces work: targeted questions really differ from Python for each rule, the drill passes after three in a row and resets on a wrong answer, and a follow-up round only uses its targeted pool and matches students by name.
- `npm run eval`: re-runs the 400-student simulation.
- `node e2e/flow.mjs <screenshot dir>` (with the dev server running): a headless browser goes through the whole loop. It opens the sample class, creates a class, joins it as a student on a phone-sized screen, sends the result code back, checks the roster, saves a studio question, runs a practice session, jumps in the replay and downloads a backup. It fails on any console error.
- `node e2e/pages.mjs <dir>` (dev server running): opens every page at 1440x900, 1920x1080 and 390x844, saves a screenshot of each and fails on horizontal overflow or page errors.

## Running it

See [RUN.md](RUN.md). Short version: `cd app && npm install && npm run dev`, then open http://localhost:5103/.

## Limits and next steps

- The beliefs are fixed and hand-built. Students hold beliefs we haven't encoded, and those answers show up as "no rule fits" instead of getting a wrong label. Next: mine unexplained answers from real classes to find new rules.
- At most two beliefs per student per diagnosis. That's why three-belief students are in the evaluation.
- Only print-prediction questions so far. Variable-value questions ("what is `x` after line 4?") would use the same machines.
- Results move by code or file because there's no server. A school that wants live syncing would need a small backend, which we left out on purpose.
- The follow-up comparison matches students by typed name, so a different spelling counts as a new student. A follow-up has fewer questions than round one, so "gone" is evidence, not proof.
- Real classroom validation: compare the engine's labels with think-aloud interviews.

## Sources for the catalogue

- B. du Boulay (1986). Some difficulties of learning to program. *J. Educational Computing Research*.
- R. Pea (1986). Language-independent conceptual "bugs" in novice programming. *J. Educational Computing Research*.
- J. Sorva (2012). *Visual Program Simulation in Introductory Programming Education*, Appendix A. Aalto University.
- L. Kaczmarczyk, E. Petrick, J. P. East, G. Herman (2010). Identifying student misconceptions of programming. SIGCSE.
- A. Swidan, F. Hermans, M. Smit (2018). Programming misconceptions for school students. ICER.
- K.-C. Lu, S. Krishnamurthi (2024). Identifying and Correcting Programming Language Behavior Misconceptions. OOPSLA.

Built for ConstructEd 2026. The code was written with help from Claude Code, an AI coding assistant; see DEVPOST.md.
