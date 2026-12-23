# Devpost submission: Misinterpreter

**Project name:** Misinterpreter

**Tagline (≤200 chars):** A student predicts what a Python program prints. We test the answer against 20 known misconceptions, alone and in pairs, to find the wrong rule they're actually using.

**Suggested tracks:** App/Software Development. Thematic: Understand and Diagnose (primary), Explain and Explore (the replay).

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

Misinterpreter is a diagnostic tool for intro Python classes, built around one loop: students answer, the engine finds the wrong rules behind their answers, and the teacher sees what to reteach.

1. The teacher creates a class and copies a join link. The class setup lives inside the link, so there's nothing to host and no accounts for anyone.
2. Students open the link, type a name and answer up to 15 short "what does this print?" questions. After each answer the engine updates a probability for each of 20 documented misconceptions and picks the next question that best splits the remaining suspects.
3. Each student gets a report: which wrong rules explain their answers, how sure the engine is, the questions that count as evidence, what they wrote next to what Python prints, and where those rules sit on a prerequisite map of the course. They send it back as a short result code or a small file.
4. The teacher pastes the codes in. The class dashboard shows what to reteach first and who holds each belief, a students-by-beliefs heatmap, a class concept map, a printable report per student and a CSV export.

Around that loop:

- Replay. Real Python and "Python as you imagine it" run the same program side by side, with live variables, list memory with aliasing shown, and printed output. One button jumps to the first step where the two machines disagree. That's where a teacher's explanation should start.
- Question studio. A teacher writes a question and the studio runs it on every broken interpreter as they type. It won't save a question that doesn't parse, doesn't finish or can't catch any belief. It warns when two beliefs give the same wrong answer and names the belief behind any student answer you paste. Saved questions can go into any class.
- Practice mode with saved sessions, for students working on their own.
- A sample class of 24 simulated students, so a teacher can see a full dashboard in one click.
- An evaluation page, the catalogue of 20 beliefs with sources, and a data page for backup, restore and delete.

It all runs in the browser. There's no login and no server, and student answers stay on the device until the student sends them, so it works on a locked-down school Chromebook.

After a diagnosis, three things turn the result into action:

- Work on a rule. A student sees one program split on the exact line where their rule kicks in, then predicts programs picked because that rule would print something different from Python, until they get three right in a row.
- Reteach handout. The teacher gets one printable page per rule: a worked example, three questions, and an answer key that also shows the wrong answer a student still holding the rule will write.
- Follow-up check. One button makes a short follow-up class that only asks questions able to show the rules found in round one. When the same students take it, the class page lists by name which rules are gone, still there or new. "Gone" means the engine is now under 50% sure, so it is evidence, not proof.

## How we built it

The core is a Python interpreter written in TypeScript (tokenizer, recursive-descent parser, tree-walking evaluator) covering the subset intro courses use. Every misconception is a flag checked at one specific point in the interpreter. `ALIAS_COPIES` copies a list on `b = a`. `RANGE_INCLUSIVE` extends `range`'s stop. `LINKED_VARS` stores `b = a + 1` as a live formula that's re-evaluated each time `b` is read. `WHILE_WATCHES` re-tests the loop condition after every statement. With all flags off, output matches CPython on all 52 bank questions, and the test suite checks that by running `python3` on each one.

Diagnosis is exact Bayesian inference over 211 hypotheses: no belief, any single belief, or any pair of beliefs. A student is modelled as applying each belief they hold 85% of the time, so on a given question they behave like some subset of their beliefs. Answers are compared line by line with an LCS edit distance, so a typo in one line doesn't wipe out the evidence from the rest. The next question is the one with the highest expected information gain, computed from every machine's actual output on every question.

A session is stored as its list of answers. The result code a student sends is that list compressed (deflate plus base64url), and the teacher's dashboard replays it through the same engine, so both sides always see the same diagnosis without a server in between. Classes, saved questions and sessions live in localStorage, with a backup file for moving between machines.

We tested the full product with a headless browser script that plays both roles: it creates a class, joins it as a student on a phone-sized screen, sends the code back, checks the roster, saves a studio question and downloads a backup, and it fails on any console error. 88 unit tests cover the interpreter against CPython, detectability of every belief, the diagnosis of sample students and the result-code round trip.

Stack: React, TypeScript, Vite, Vitest, Playwright for the end-to-end test. Charts are hand-written SVG. Fonts are Instrument Serif and IBM Plex. No AI model runs inside the app.

## Challenges we ran into

- Making wrong rules precise: "Students think variables are linked" is easy to say and surprisingly hard to turn into an interpreter. What happens with `x = x + 1` under that belief? (We evaluate it eagerly, because a formula that refers to itself has no meaning.) What happens inside a function? Each belief needed rules for edge cases the papers don't cover.
- Telling beliefs apart: our first question bank couldn't detect two of the beliefs at all, and others always showed up together. Building the auditor (now the question studio) to look at our own questions is how we found that out. We then wrote composite questions where different beliefs produce different wrong outputs.
- Sharing results with no backend: we wanted zero accounts and zero hosting, so a join link has to carry the class and a result has to fit in something a student can paste into a chat box. Storing answers instead of conclusions kept the codes short, and it means a teacher's copy can never disagree with the student's.
- Slips vs. beliefs: a student who misreads one number shouldn't be labelled with a misconception. Line-level likelihoods, plus the rule that answers no machine explains carry no evidence, keep false alarms at zero for students who answer correctly.

## Accomplishments that we're proud of

- Over 400 simulated students, after 15 questions, every belief the engine flagged was one the student actually held (100% precision). It found 67% of held beliefs, against 43% when the same bank is asked in random order. The simulator is deliberately harsher than the model's own assumptions, and 10% of its students hold three beliefs, which the model can't represent.
- The replay. Watching the two machines step through `b = a; b.append(3)` and split on that exact line explains aliasing better than anything I could write.
- The class dashboard. A teacher can go from "create class" to a reteach list for 24 students without anyone making an account.
- The interpreter matches CPython exactly on every question we ask students, and the tests prove it on every run.

## What we learned

- A misconception you can execute is far more useful than one written as a sentence. Once a belief runs as code, diagnosis, explanation, and question design all come from the same object.
- Question design matters as much as inference. A smarter model can't recover a belief the questions never reach, and the question studio made that measurable.
- Adaptive testing paid off even with a small bank: choosing by information gain gave about 1.5x the recall of random order for the same number of questions.

## What's next for Misinterpreter

- A real classroom pilot, comparing the engine's labels with think-aloud interviews.
- Mining answers that no rule explains to discover misconceptions we haven't encoded.
- Automatic question generation: search over program templates for questions that split specific pairs of beliefs.
- Variable-value questions ("what is `x` after line 4?") using the same machines, and more of the language (dicts, classes, recursion).
- Following a class over more than two rounds, and matching students by something sturdier than a typed name.

## Built with

typescript, react, vite, vitest, playwright, svg, localstorage, compression-streams, python (CPython as the test oracle), bayesian-inference, information-theory

## AI use disclosure

The hackathon encourages disclosure. This project was built with heavy help from Claude Code (Anthropic's coding agent), which wrote much of the code and the first drafts of the text. The misconception catalogue is grounded in the published papers cited in the app. The app itself uses no AI model at runtime; every diagnosis comes from running the program on the interpreters.
