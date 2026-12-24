import { REPO } from '../App'

const QA: [string, React.ReactNode][] = [
  ['Who is it for?', 'Teachers of a first Python course. You do not need to have studied how beginners misread code; the 20 common ways are built in.'],
  ['What do students need?', 'A browser, or a pencil. On a screen they open your link and type a name. On paper you print a worksheet and type their answers in.'],
  ['How does it know what a student thinks?', <>Each wrong rule is built into a small Python interpreter. When a student’s wrong answer is exactly what one of those prints, that rule becomes the suspect. Several answers together decide how sure it is. <a href="#/method">See how it was tested</a>.</>],
  ['How sure is sure enough?', 'A student joins a stack when the engine is at least 50% sure. Open the student’s page to see the answers behind it, and use your own judgement.'],
  ['What can’t it do?', 'It only reads “what does this print?” questions. It knows 20 rules and looks for at most two at once in a student. It has not been tried with a real class.'],
  ['Where is student work kept?', <>In this browser, on this computer. There is no server. Clearing the browser deletes it, so <a href="#/data">save a backup</a>.</>],
  ['Can I use it on two computers?', <>Yes. <a href="#/data">Save a backup</a> on one and open it on the other.</>],
  ['How do I print?', 'Every lesson, worksheet, handout, student page and mark book has a Print button. Choose “Save as PDF” in the print window to keep a file.'],
  ['Can I use the keyboard?', 'Yes. Tab moves, Enter presses. In an answer box, Ctrl or ⌘ with Enter checks it. In Side by side, the arrow keys step through the program.'],
]
export function Help() {
  return (
    <div className="help">
      <div className="page-top"><h1 className="h1">Help</h1><p className="lead">From a pile of answers to tomorrow’s lesson.</p></div>
      <ol className="how">
        <li><b>Collect</b><span>Make a class. Send its link, or print a worksheet.</span></li>
        <li><b>Sort</b><span>Answers land in stacks, one for each wrong rule.</span></li>
        <li><b>Teach</b><span>Pick a stack. Get a timed lesson, pairs and printouts.</span></li>
        <li><b>Check again</b><span>A short second check shows which rules are gone.</span></li>
      </ol>
      <dl className="qa">{QA.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>
      <p>Something wrong, or a rule we missed? <a href={`${REPO}/issues`}>Open an issue on GitHub</a>. Please don’t include student names.</p>
    </div>
  )
}
