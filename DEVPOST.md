# Devpost submission: Misinterpreter

**Project name:** Misinterpreter

**Tagline (≤200 chars):** Don't mark the pile, sort it. Misinterpreter groups a class's Python answers by the wrong rule behind them, then turns the biggest stack into tomorrow's lesson.

**Suggested tracks:** App/Software Development. Thematic: Understand and Diagnose (primary), Explain and Explore (side by side).

**Links:**
- Prototype: https://boytiger-1.github.io/misinterpreter/
- GitHub: https://github.com/BoyTiger-1/misinterpreter
- Demo video: script in VIDEO_SCRIPT.md, link to be added

---

## Inspiration

Picture a student who believes `b = a` gives `b` its own copy of a list. They get "predict the output" questions wrong for weeks, and each time all they get back is the right answer. Nobody notices that every one of those mistakes comes from the same wrong rule, the student included.

It turns out researchers have been listing these rules since the 1980s: `range` includes its end, `return` prints, a `while` loop stops the moment its condition turns false, assignment makes two variables stay linked like spreadsheet cells. The rules are well documented. What's mostly missing is a tool that notices them in an ordinary student's ordinary homework answer.

ConstructEd asks for tools built around understanding instead of scores. A wrong answer on a tracing question is a direct look at a student's mental model, and right now we mostly throw it away after marking it wrong.

## What it does

You're a Python teacher with a pile of "what does this print?" answers and a lesson tomorrow. Misinterpreter takes you from one to the other.

1. **Collect.** Send a link, or print a worksheet and type the answers in. Students need no account. On a screen, each next question is the one that best separates the rules still possible.
2. **Sort.** The home page is a marking desk with the pile on it. Push it, and the paper lands in stacks. Right answers go in one stack you don't need to read. Wrong answers go in stacks by the rule behind them, such as "assigning a list makes a copy." Answers that no rule explains are kept apart.
3. **Teach.** Pick a stack and get a timed lesson: a program to predict, the line where Python and the wrong rule split, who should sit together, and an exit slip. Print the plan, the practice sheet and a slip with each student's name, or add the lesson to a calendar.
4. **Look closer.** The mark book shows every student against every rule and saves as a spreadsheet. Each student has a page with what they wrote next to what Python prints.
5. **Check again.** A short second round asks only questions that can show the rules you found, then lists by name which are gone, still there or new. "Gone" means the engine is under 50% sure, so it is evidence, not proof.

There's more on the teacher's shelf:

- **Side by side.** Python and the wrong rule run the same program step by step, with variables, lists in memory and output. One button goes to the step where they first disagree.
- **Questions.** Type a program and see at once what students with each wrong rule would write, and which rules the question can't see.
- **20 wrong rules.** Each has its published source, an example and a lesson sheet with an answer key.
- **Practice.** A student works on one rule until three answers in a row are right.

Everything stays in the teacher's browser. There's no server and no account. A student's answers leave their device only when they send their code. A backup file moves everything to another computer.

The class on the home desk is made up, and the page says so: 24 simulated students and 287 answers, sorted by the real engine.

## How we built it

The core is a Python interpreter written in TypeScript (tokenizer, recursive-descent parser, tree-walking evaluator) covering the subset intro courses use. Every misconception is a flag checked at one specific point in the interpreter. `ALIAS_COPIES` copies a list on `b = a`. `RANGE_INCLUSIVE` extends `range`'s stop. `LINKED_VARS` stores `b = a + 1` as a live formula that's re-evaluated each time `b` is read. `WHILE_WATCHES` re-tests the loop condition after every statement. With all flags off, output matches CPython on all 52 bank questions, and the test suite checks that by running `python3` on each one.

Diagnosis is exact Bayesian inference over 211 hypotheses: no belief, any single belief, or any pair of beliefs. A student is modelled as applying each belief they hold 85% of the time, so on a given question they behave like some subset of their beliefs. Answers are compared line by line with an LCS edit distance, so a typo in one line doesn't wipe out the evidence from the rest. The next question is the one with the highest expected information gain, computed from every machine's actual output on every question.

A session is stored as its list of answers. The result code a student sends is that list compressed (deflate plus base64url), and the teacher's dashboard replays it through the same engine, so both sides always see the same diagnosis without a server in between. Classes, saved questions and sessions live in localStorage, with a backup file for moving between machines.

The desk is a three.js scene. Every sheet on it is one real answer from the class, drawn with the program and the handwriting-style answer, and it lands in the stack the engine chose. If 3D isn't available, the same stacks appear as plain buttons, and with reduced motion the pile sorts at once.

100 unit tests check the interpreter against CPython, that every rule can be detected, the diagnosis of sample students, the result codes and the lesson plans. A 29-step browser test then does the whole job as a teacher and as a student on a phone, on paper too, plus keyboard only, no 3D and running from a sub-folder.

Stack: React, TypeScript, Vite, three.js, Vitest, and Playwright for the browser tests. The charts are hand-written SVG.

## Challenges we ran into

- Making wrong rules precise: "Students think variables are linked" is easy to say and surprisingly hard to turn into an interpreter. What happens with `x = x + 1` under that belief? (We evaluate it eagerly, because a formula that refers to itself has no meaning.) What happens inside a function? Each belief needed rules for edge cases the papers don't cover.
- Telling beliefs apart: our first question bank couldn't detect two of the beliefs at all, and others always showed up together. Building a checker (now the Questions page) to look at our own questions is how we found that out. We then wrote composite questions where different beliefs produce different wrong outputs.
- Sharing results with no backend: we wanted zero accounts and zero hosting, so a join link has to carry the class and a result has to fit in something a student can paste into a chat box. Storing answers instead of conclusions kept the codes short, and it means a teacher's copy can never disagree with the student's.
- Slips vs. beliefs: a student who misreads one number shouldn't be labelled with a misconception. Line-level likelihoods, plus the rule that answers no machine explains carry no evidence, keep false alarms at zero for students who answer correctly.

## Accomplishments that we're proud of

- Over 400 simulated students, after 15 questions, every belief the engine flagged was one the student actually held (100% precision). It found 67% of held beliefs, against 43% when the same bank is asked in random order. The simulator is deliberately harsher than the model's own assumptions, and 10% of its students hold three beliefs, which the model can't represent.
- The pile. Sorting 287 sheets into stacks shows what the engine does before you read a word about it.
- The end of the job. It doesn't stop at a chart. It ends with paper in your hand for tomorrow's lesson.
- Side by side. Watching the two run `b = a; b.append(3)` and split on one line makes the mistake visible.
- The interpreter matches CPython exactly on every question we ask students, and the tests prove it on every run.

## What we learned

- A diagnosis isn't the end of a teacher's job. Our first version stopped at a dashboard. This one starts at the pile and ends at the lesson.
- A misconception you can execute is far more useful than one written as a sentence. Once a belief runs as code, diagnosis, explanation, and question design all come from the same object.
- Question design matters as much as inference. A smarter model can't recover a belief the questions never reach, and the Questions page made that measurable.
- Adaptive testing paid off even with a small bank: choosing by information gain gave about 1.5x the recall of random order for the same number of questions.

## What's next for Misinterpreter

- A real classroom pilot. So far we have tested only on simulated students. We want to compare the engine's labels with think-aloud interviews.
- Mining answers that no rule explains to discover misconceptions we haven't encoded.
- Automatic question generation: search over program templates for questions that split specific pairs of beliefs.
- Variable-value questions ("what is `x` after line 4?") using the same machines, and more of the language (dicts, classes, recursion).
- Following a class over more than two rounds, and matching students by something sturdier than a typed name.

## Built with

typescript, react, vite, three.js, webgl, vitest, playwright, svg, localstorage, compression-streams, python (CPython as the test oracle), bayesian-inference, information-theory
