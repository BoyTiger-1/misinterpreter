# Misinterpreter

Misinterpreter works out which wrong version of Python a student is running in their head.

A student reads a short program and types what they think it prints. We run that same program on 211 interpreters that are broken on purpose. Each one has a switch flipped for a misconception that shows up again and again in studies of beginner programmers: a list assigned to a new name gets copied, `range(2, 5)` includes 5, `return` prints its value, a `while` loop quits halfway through its body once the test turns false, and 16 more. When one of the broken interpreters prints exactly what the student wrote, that's our explanation for the answer.

![A question in progress, with the engine's current beliefs on the right](docs/1-diagnose.png)

## Why

In intro programming, "predict the output" is one of the most common question types, and it usually gets marked right or wrong and nothing more. A student who writes `[1, 2]` where Python prints `[1, 2, 3]` didn't guess at random. They followed a rule, and the rule is wrong. If nobody finds that rule, it turns up again in the next unit as a bug the student can't explain, and plenty of students decide around then that they're "not a programming person."

Research has catalogued these rules for decades (du Boulay 1986, Pea 1986, Sorva 2012, Kaczmarczyk et al. 2010, Swidan et al. 2018, Lu & Krishnamurthi 2024). Classroom tools have mostly turned them into multiple-choice distractors written by hand, one at a time. Misinterpreter turns each rule into code instead, so it covers any program, including one a teacher typed five minutes ago.

## What's in the app

### Diagnose (for students)

Up to 15 short tracing questions. After each answer the engine updates a probability for every belief and picks the next question by expected information gain: the program whose output the remaining suspects disagree about most. It stops early when nothing left in the bank would teach it much. Students see whether they matched Python and, if not, which wrong rule prints exactly what they wrote.

![Report for a sample student](docs/2-report.png)

The report lists the beliefs it's confident about, gives the evidence for each (which questions the rule reproduces exactly, and where the student got it right anyway), and places them on a small prerequisite map of the course.

### Replay

Real Python on the left, the student's version on the right, both stepping through the same program, with variables, lists in memory (shared lists carry the same letter tag, so aliasing is visible), and printed output. One button jumps to the first step where the two machines disagree. The idea comes from constructivist teaching: you don't fix a mental model by repeating the right answer, you show the student a case where their model predicts something false.

![Replay: the step where the two machines split](docs/3-replay.png)

### Question auditor (for teachers)

Paste any program. The auditor runs it on every broken interpreter and groups the outputs, showing which beliefs the question can catch, which ones it can't see at all, and which wrong answers are ambiguous because two beliefs print the same thing. Paste a student's answer and it tells you which belief, or pair of beliefs, produces it.

![Question auditor](docs/4-auditor.png)

### Does it work?

The evaluation described below, with charts and tables.

### The 20 beliefs

The catalogue, each one with its source and a replay.

## How it works

- `app/src/engine/parser.ts`, `interp.ts`: a tokenizer, parser and tree-walking interpreter for the part of Python that intro courses use (ints, floats, strings, lists, tuples, slicing, `if/elif/else`, `while`, `for`, functions, the usual list and string methods, `print` with `sep`/`end`). It can record a full trace of every step for the replay.
- Each misconception is a flag checked at exactly one place in the interpreter. `ALIAS_COPIES` copies a list on `b = a`. `WHILE_WATCHES` re-checks the loop condition after every statement in the body. `LINKED_VARS` stores `b = a + 1` as a live formula and re-evaluates it whenever `b` is read. With every flag off, the interpreter's output matches CPython on all 52 bank questions, and the test suite checks this by running `python3` on each one.
- `diagnose.ts`: a hypothesis is a set of at most two beliefs (1 + 20 + 190 = 211). The model assumes a student applies each belief they hold 85% of the time, so on any one question they act like some subset of their beliefs. Answers are compared line by line (an LCS edit distance) instead of all-or-nothing, so a typo in one line doesn't throw out the whole answer. The posterior is exact, because the hypothesis space is small enough to enumerate.
- Question choice maximises the mutual information between the student's answer and their hypothesis, using the precomputed output of every machine on every question.
- Everything runs in the browser. No server, no account, no LLM, and nothing the student types leaves the page.

## Evaluation

We haven't been able to test it with a class yet, so we built a simulated-student harness (`app/eval/run-eval.test.ts`) and made it harsher than the engine's own assumptions: simulated students apply their beliefs 75% of the time (the engine assumes 85%), slip on 12% of answers, and one in ten holds three beliefs, which the engine has no hypothesis for.

Over 400 simulated students, after 15 questions:

| | Adaptive (ours) | Same bank, random order |
|---|---|---|
| Flagged beliefs that were really held | 100% | 96% |
| Held beliefs that were found | 67% | 43% |
| Whole diagnosis exactly right | 62% | 38% |

A student who answers every question correctly gets zero false alarms. The per-belief chart in the app shows where the remaining misses are: mostly beliefs the bank can only reach through one or two questions. The auditor is how we found those gaps, and better questions are the main fix.

![Evaluation page](docs/5-evidence.png)

## Running it

See [RUN.md](RUN.md). Short version: `cd app && npm install && npm run dev`, then open http://localhost:5103/.

## Limits and next steps

- The beliefs are fixed and hand-built. Students hold beliefs we haven't encoded, and those answers show up as "no rule fits" rather than getting a wrong label. Next: mine unexplained answers from real classes to find new rules.
- At most two beliefs per student. Three-belief students are in the evaluation for that reason.
- Only print-prediction questions so far. Variable-value questions ("what is `x` after line 4?") would use the same machines.
- The question bank (52 items) is the bottleneck. A generator that searches over program templates for questions that split specific belief pairs would raise the recall numbers directly.
- Real classroom validation: compare the engine's labels with think-aloud interviews.

## Sources for the catalogue

- B. du Boulay (1986). Some difficulties of learning to program. *J. Educational Computing Research*.
- R. Pea (1986). Language-independent conceptual "bugs" in novice programming. *J. Educational Computing Research*.
- J. Sorva (2012). *Visual Program Simulation in Introductory Programming Education*, Appendix A. Aalto University.
- L. Kaczmarczyk, E. Petrick, J. P. East, G. Herman (2010). Identifying student misconceptions of programming. SIGCSE.
- A. Swidan, F. Hermans, M. Smit (2018). Programming misconceptions for school students. ICER.
- K.-C. Lu, S. Krishnamurthi (2024). Identifying and Correcting Programming Language Behavior Misconceptions. OOPSLA.

Built for ConstructEd 2026. Code was written with help from Claude Code (an AI coding assistant); see DEVPOST.md.
