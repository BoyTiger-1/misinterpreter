# Misinterpreter

**Don't mark the pile. Sort it.** Misinterpreter takes a class's answers to "what does this program print?" and sorts them by the wrong rule behind each one. Then it turns the biggest stack into tomorrow's lesson.

Live: https://boytiger-1.github.io/misinterpreter/

![A pile of student answers on an orange desk, with the words "Don't mark the pile."](docs/01-pile.png)

## Why

A student who writes `[1, 2]` where Python prints `[1, 2, 3]` didn't guess. They followed a rule, and the rule is wrong. Most marking says "wrong" and stops there. If nobody finds the rule, it comes back in the next unit as a bug the student can't explain.

Researchers have listed these rules for decades (sources below). Misinterpreter builds 20 of them into a small Python interpreter. When a broken interpreter prints exactly what the student wrote, that is the explanation for the answer. It works on questions a teacher types in too, as long as they use the parts of Python listed below.

## The job, start to finish

1. **Collect.** Send a class link, or print a worksheet and type the answers in (or paste them from a spreadsheet). Students need no account. On a screen, each next question is the one that best separates the rules still possible.
2. **Sort.** The pile becomes stacks: right answers in one, wrong answers grouped by rule, and the ones no rule explains kept apart.

   ![The pile sorted into stacks, with the biggest open](docs/02-stacks.png)

3. **Teach.** Pick a stack. You get a lesson of 10 to 30 minutes with an example, seating pairs and an exit slip. Print it, or add it to a calendar.

   ![A timed lesson for tomorrow](docs/03-tomorrow.png)
   ![A lesson plan, exit slips and a worksheet, printed](docs/04-printouts.png)

4. **Look closer.** The mark book shows every student and rule. A student's page shows each answer next to what Python prints. Both print, and the mark book saves as a spreadsheet.

   ![The mark book](docs/05-mark-book.png)
   ![One student's work, marked](docs/06-student.png)

5. **Check again.** A short second round asks only questions that can show the rules you found, then lists who has moved on.

   ![Which rules are gone after the second check](docs/07-check-again.png)

The class on the home desk is made up: 24 simulated students and 287 answers. The second check in the pictures is simulated too, and assumes each student drops each rule with a 60% chance. It shows how the page works. It is not a result.

## Also in the app

- **Side by side:** Python and the wrong rule run the same program, step by step, and one button goes to the line where they split.
- **Questions:** write your own and see at once which rules it can catch.
- **20 wrong rules:** each with its source, an example and a lesson sheet with an answer key.
- **Practice:** a student works on one rule until three answers in a row are right.
- **Your data:** save everything to one file, open it on another computer, or delete it.

![Collecting work on paper](docs/08-paper.png)
![Python and the wrong rule side by side](docs/09-side-by-side.png)
![On a phone](docs/11-phone.png)

More: [who it is for](docs/PRODUCT.md), [how it could keep going](docs/BUSINESS.md), [the first 60 seconds](docs/FIRST_RUN.md).

## How it works

- `app/src/engine/parser.ts` and `interp.ts`: a tokenizer, parser and tree-walking interpreter for the part of Python intro courses use (ints, floats, strings, lists, tuples, slicing, `if/elif/else`, `while`, `for`, functions, the usual list and string methods, `print` with `sep` and `end`). It can record a full trace of every step for the replay.
- Each misconception is a flag checked at one place in the interpreter. `ALIAS_COPIES` copies a list on `b = a`. `WHILE_WATCHES` re-checks the loop condition after every statement in the body. `LINKED_VARS` stores `b = a + 1` as a live formula and re-evaluates it whenever `b` is read. With every flag off, the output matches CPython on all 52 bank questions, and the test suite checks this by running `python3` on each one.
- `diagnose.ts`: a hypothesis is a set of at most two beliefs (1 + 20 + 190 = 211). The model assumes a student applies each belief they hold 85% of the time, so on any one question they act like some subset of their beliefs. Answers are compared line by line with an LCS edit distance, so a typo in one line doesn't throw out the whole answer. The posterior is exact because the hypothesis space is small enough to enumerate.
- The next question maximises the mutual information between the student's answer and their hypothesis, using the precomputed output of every machine on every question.
- `session.ts` keeps a session as a list of answers. A result code is just those answers compressed (deflate plus base64url), and the teacher's copy replays them through the same engine, so the student and the teacher always see the same diagnosis.
- `desk/pile.ts` turns diagnosed work into stacks, a lesson plan, seating pairs and a calendar file. `desk/paper.ts` picks the worksheet questions and reads typed or pasted answers. `desk/scene.ts` draws the desk with three.js; without WebGL the page shows the same stacks as plain labels.
- `store.ts` keeps classes, questions and sessions in localStorage. There's no server and no account, and nothing a student types leaves their device unless they send it.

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

From `app/` (setup in [RUN.md](RUN.md)):

- `npm test`: 100 unit tests. Among other things, the interpreter matches CPython on every built-in question, every rule changes the output of at least two questions, a result code gives the same diagnosis as the live session, the sample on the home desk is what the simulator and engine really produce, and lesson minutes add up.
- `npm run flow`: 29 steps in a real browser. Sort the pile, plan and export the lesson, make a class, join it on a phone, bring the code back, type in a worksheet, check again, back up and restore. It also covers keyboard only, reduced motion, no WebGL, running from a sub-folder and work saved by the earlier version, and fails if any request leaves the site.
- `npm run pages`: every page at 1440x900, 1200x750 and 390x844, checked for sideways scroll, overlapping words, small text and errors.
- `npm run eval`: the 400-student simulation above.

## Limits and next steps

- The beliefs are fixed and hand-built. Students hold beliefs we haven't encoded, and those answers show up as "no rule fits" instead of getting a wrong label. Next: study unexplained answers from real classes to find new rules.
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

Built for ConstructEd 2026.
