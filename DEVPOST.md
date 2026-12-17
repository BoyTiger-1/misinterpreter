# Devpost submission: Misinterpreter

**Project name:** Misinterpreter

**Tagline (≤200 chars):** A student predicts what a Python program prints. We run it on 211 deliberately broken interpreters, one per known misconception, to find the wrong rule they're actually using.

**Suggested tracks:** App/Software Development. Thematic: Understand and Diagnose (primary), Explain and Explore (the replay).

**Links:**
- Prototype: (GitHub Pages URL, added by main session)
- GitHub: (repo URL, added by main session)
- Demo video: optional, not included

---

## Inspiration

Picture a student who believes `b = a` gives `b` its own copy of a list. They get "predict the output" questions wrong for weeks, and each time all they get back is the right answer. Nobody notices that every one of those mistakes comes from the same wrong rule, the student included. (Ronit: swap in your own story here if you have one.)

It turns out researchers have been listing these rules since the 1980s: `range` includes its end, `return` prints, a `while` loop stops the moment its condition turns false, assignment makes two variables stay linked like spreadsheet cells. The rules are well documented. What's mostly missing is a tool that notices them in an ordinary student's ordinary homework answer.

ConstructEd asks for tools built around understanding instead of scores. A wrong answer on a tracing question is a direct look at a student's mental model, and right now we mostly throw it away after marking it wrong.

## What it does

Misinterpreter has five parts:

1. Diagnose. A student answers up to 15 short "what does this print?" questions. After each answer, the engine updates a probability for each of 20 documented misconceptions and picks the next question that best splits the remaining suspects. At the end the student gets a report: which wrong rules explain their answers, how sure the engine is, the questions that count as evidence, and where those rules sit on a prerequisite map of the course.
2. Replay. Real Python and "Python as you imagine it" run the same program side by side: same code, live variables, list memory with aliasing shown, printed output. One button jumps to the first step where the two machines disagree. That step is where a teacher's explanation should start.
3. Question auditor. A teacher pastes any program and sees every distinct wrong answer it can produce and which belief produces each one, plus which beliefs the question can't detect at all. Paste a student's answer and it names the belief behind it.
4. Evaluation page with the simulated-student results.
5. Catalogue of the 20 beliefs with sources.

It runs entirely in the browser. There's no login and no server, and no student data goes anywhere, so it works on a locked-down school Chromebook.

## How we built it

The core is a Python interpreter written in TypeScript (tokenizer, recursive-descent parser, tree-walking evaluator) covering the subset intro courses use. Every misconception is a flag checked at one specific point in the interpreter. `ALIAS_COPIES` copies a list on `b = a`. `RANGE_INCLUSIVE` extends `range`'s stop. `LINKED_VARS` stores `b = a + 1` as a live formula that's re-evaluated each time `b` is read. `WHILE_WATCHES` re-tests the loop condition after every statement. With all flags off, output matches CPython on all 52 bank questions, and the test suite checks that by running `python3` on each one.

Diagnosis is exact Bayesian inference over 211 hypotheses: no belief, any single belief, or any pair of beliefs. A student is modelled as applying each belief they hold 85% of the time, so on a given question they behave like some subset of their beliefs. Answers are compared line by line with an LCS edit distance, so a typo in one line doesn't wipe out the evidence from the rest. The next question is the one with the highest expected information gain, computed from every machine's actual output on every question.

Stack: React, TypeScript, Vite, Vitest. Charts are hand-written SVG. Fonts are Instrument Serif and IBM Plex. No AI model runs inside the app.

## Challenges we ran into

- **Making wrong rules precise.** "Students think variables are linked" is easy to say and surprisingly hard to turn into an interpreter. What happens with `x = x + 1` under that belief? (We evaluate it eagerly, because a formula that refers to itself has no meaning.) What happens inside a function? Each belief needed rules for edge cases the papers don't cover.
- **Telling beliefs apart.** Our first question bank couldn't detect two of the beliefs at all, and others always showed up together. Building the auditor to look at our own questions is how we found that out. We then wrote composite questions where different beliefs produce different wrong outputs.
- **Slips vs. beliefs.** A student who misreads one number shouldn't be labelled with a misconception. Line-level likelihoods, plus the rule that answers no machine explains carry no evidence, keep false alarms at zero for students who answer correctly.

## Accomplishments that we're proud of

- Over 400 simulated students, after 15 questions, every belief the engine flagged was one the student actually held (100% precision). It found 67% of held beliefs, against 43% when the same bank is asked in random order. The simulator is deliberately harsher than the model's own assumptions, and 10% of its students hold three beliefs, which the model can't represent.
- The replay. Watching the two machines step through `b = a; b.append(3)` and split on that exact line explains aliasing better than anything I could write.
- The interpreter matches CPython exactly on every question we ask students, and the tests prove it on every run.

## What we learned

- A misconception you can execute is far more useful than one written as a sentence. Once a belief runs as code, diagnosis, explanation, and question design all come from the same object.
- Question design matters as much as inference. A smarter model can't recover a belief the questions never reach, and the auditor made that measurable.
- Adaptive testing paid off even with a small bank: choosing by information gain gave about 1.5x the recall of random order for the same number of questions.

## What's next for Misinterpreter

- A real classroom pilot, comparing the engine's labels with think-aloud interviews.
- Mining answers that no rule explains to discover misconceptions we haven't encoded.
- Automatic question generation: search over program templates for questions that split specific pairs of beliefs.
- Variable-value questions ("what is `x` after line 4?") using the same machines, and more of the language (dicts, classes, recursion).
- A teacher class view: run the diagnosis for a whole class and show which beliefs are common, to decide what to reteach on Monday.

## Built with

typescript, react, vite, vitest, svg, python (CPython as the test oracle), bayesian-inference, information-theory

## AI use disclosure

The hackathon encourages disclosure. This project was built with heavy help from Claude Code (Anthropic's coding agent), which wrote much of the code and the first drafts of the text. The misconception catalogue is grounded in the published papers cited in the app. The app itself uses no AI model at runtime; every diagnosis comes from running the program on the interpreters.
