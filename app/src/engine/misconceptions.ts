// The catalogue of "wrong machines". Each id is a switch inside the interpreter
// (see interp.ts) that changes one rule of Python's semantics the way a student
// holding that belief would. Sources are the papers each belief is documented in.

export type MisId =
  | 'LINKED_VARS'
  | 'ASSIGN_RIGHTWARD'
  | 'SWAP_IN_ORDER'
  | 'ALIAS_COPIES'
  | 'ARG_COPIES_LIST'
  | 'PARAM_BY_REF'
  | 'ONE_BIG_SCOPE'
  | 'RETURN_PRINTS'
  | 'RETURN_SAVES_ARG'
  | 'RANGE_INCLUSIVE'
  | 'RANGE_FROM_ONE'
  | 'INDEX_FROM_ONE'
  | 'FOR_VAR_OVERSHOOTS'
  | 'WHILE_WATCHES'
  | 'ELIF_ALL'
  | 'APPEND_RETURNS'
  | 'STR_MUTABLE'
  | 'INT_DIVISION'
  | 'NUMERIC_STRINGS'
  | 'OR_DISTRIBUTES'

export type Concept = 'Variables & assignment' | 'References & mutation' | 'Functions & scope' | 'Loops & ranges' | 'Control flow' | 'Values & operators'

export interface Misconception {
  id: MisId
  short: string // student-facing name
  concept: Concept
  belief: string // first-person statement of the wrong rule
  truth: string // what Python actually does
  source: string
}

export const CONCEPTS: Concept[] = [
  'Variables & assignment',
  'References & mutation',
  'Functions & scope',
  'Loops & ranges',
  'Control flow',
  'Values & operators',
]

// Prerequisite edges between concepts (from -> to means "from" underpins "to").
export const CONCEPT_EDGES: [Concept, Concept][] = [
  ['Values & operators', 'Variables & assignment'],
  ['Variables & assignment', 'References & mutation'],
  ['Variables & assignment', 'Loops & ranges'],
  ['Control flow', 'Loops & ranges'],
  ['References & mutation', 'Functions & scope'],
]

const SORVA = 'Sorva (2012), Visual Program Simulation in Introductory Programming Education, App. A'
const DUBOULAY = 'du Boulay (1986), Some difficulties of learning to program'
const KACZ = 'Kaczmarczyk et al. (2010), Identifying student misconceptions of programming, SIGCSE'
const SMOL = 'Lu & Krishnamurthi (2024), Identifying and Correcting Programming Language Behavior Misconceptions, OOPSLA'
const PEA = 'Pea (1986), Language-independent conceptual "bugs" in novice programming'
const SWIDAN = 'Swidan, Hermans & Smit (2018), Programming misconceptions for school students, ICER'

export const MISCONCEPTIONS: Misconception[] = [
  {
    id: 'LINKED_VARS',
    short: 'Variables stay linked',
    concept: 'Variables & assignment',
    belief: 'After b = a + 1, b keeps following a, like a spreadsheet cell. Change a later and b changes too.',
    truth: 'Assignment computes the value once, at that moment, and stores it. Later changes to a do not touch b.',
    source: SORVA,
  },
  {
    id: 'ASSIGN_RIGHTWARD',
    short: 'Assignment goes left to right',
    concept: 'Variables & assignment',
    belief: 'a = b copies the value of a into b, reading it like "a goes into b".',
    truth: 'The value on the right is stored in the name on the left. a = b changes a, never b.',
    source: DUBOULAY,
  },
  {
    id: 'SWAP_IN_ORDER',
    short: 'Tuple assignment runs one at a time',
    concept: 'Variables & assignment',
    belief: 'a, b = b, a does a = b first and then b = a, so both end up equal.',
    truth: 'Python evaluates the whole right side first, then assigns. a, b = b, a really swaps.',
    source: SWIDAN,
  },
  {
    id: 'ALIAS_COPIES',
    short: 'Assigning a list makes a copy',
    concept: 'References & mutation',
    belief: 'b = a gives b its own copy of the list, so appending to b leaves a alone.',
    truth: 'b = a makes b a second name for the same list. Mutating through either name changes the one list.',
    source: SMOL,
  },
  {
    id: 'ARG_COPIES_LIST',
    short: 'Functions get a copy of a list',
    concept: 'References & mutation',
    belief: 'Passing a list into a function hands over a copy, so changes inside the function are lost.',
    truth: 'The parameter names the same list as the caller. Appending to it inside the function is visible outside.',
    source: SMOL,
  },
  {
    id: 'PARAM_BY_REF',
    short: 'Reassigning a parameter changes the caller',
    concept: 'Functions & scope',
    belief: 'If a function does x = x + 1 on its parameter, the caller\'s variable goes up too.',
    truth: 'Assigning to a parameter rebinds a local name. The caller\'s variable is untouched.',
    source: SMOL,
  },
  {
    id: 'ONE_BIG_SCOPE',
    short: 'All variables share one table',
    concept: 'Functions & scope',
    belief: 'A variable set inside a function is the same variable as one with that name outside.',
    truth: 'Assignment inside a function creates a local variable. The global one with the same name is not changed.',
    source: SMOL,
  },
  {
    id: 'RETURN_PRINTS',
    short: 'return displays the value',
    concept: 'Functions & scope',
    belief: 'return x shows x on the screen, the same way print does.',
    truth: 'return hands the value back to the caller silently. Nothing appears unless someone prints it.',
    source: KACZ,
  },
  {
    id: 'RETURN_SAVES_ARG',
    short: 'Calling a function updates its argument',
    concept: 'Functions & scope',
    belief: 'double(x) on its own line stores the result back into x.',
    truth: 'A return value that is not assigned or used is thrown away. x is unchanged.',
    source: KACZ,
  },
  {
    id: 'RANGE_INCLUSIVE',
    short: 'range includes its end',
    concept: 'Loops & ranges',
    belief: 'range(2, 5) gives 2, 3, 4, 5.',
    truth: 'range stops before the end value: range(2, 5) is 2, 3, 4.',
    source: SWIDAN,
  },
  {
    id: 'RANGE_FROM_ONE',
    short: 'range(n) counts 1 to n',
    concept: 'Loops & ranges',
    belief: 'range(3) means "three times", counting 1, 2, 3.',
    truth: 'range(3) is 0, 1, 2. It starts at 0 and has n values.',
    source: SWIDAN,
  },
  {
    id: 'INDEX_FROM_ONE',
    short: 'Lists start at position 1',
    concept: 'Loops & ranges',
    belief: 'nums[1] is the first item of the list.',
    truth: 'Indexing starts at 0. nums[1] is the second item.',
    source: SORVA,
  },
  {
    id: 'FOR_VAR_OVERSHOOTS',
    short: 'Loop variable ends one past',
    concept: 'Loops & ranges',
    belief: 'After for i in range(5), i is 5, like a counting loop that stops when the test fails.',
    truth: 'A for loop over range(5) leaves i at the last value it took, 4.',
    source: SORVA,
  },
  {
    id: 'WHILE_WATCHES',
    short: 'while stops the instant its test fails',
    concept: 'Control flow',
    belief: 'A while loop watches its condition all the time and jumps out mid-body as soon as it turns false.',
    truth: 'The condition is only checked at the top. The rest of the body still runs on that pass.',
    source: PEA,
  },
  {
    id: 'ELIF_ALL',
    short: 'Every true branch runs',
    concept: 'Control flow',
    belief: 'In an if/elif chain, each branch whose condition is true gets run.',
    truth: 'Only the first true branch runs. The rest of the chain is skipped.',
    source: SORVA,
  },
  {
    id: 'APPEND_RETURNS',
    short: 'append gives back the list',
    concept: 'References & mutation',
    belief: 'nums = nums.append(4) stores the longer list in nums.',
    truth: 'append changes the list in place and returns None, so nums becomes None.',
    source: SMOL,
  },
  {
    id: 'STR_MUTABLE',
    short: 'String methods change the string',
    concept: 'References & mutation',
    belief: 'name.upper() turns name into capitals.',
    truth: 'Strings never change. upper() returns a new string; name keeps its old value unless reassigned.',
    source: SORVA,
  },
  {
    id: 'INT_DIVISION',
    short: '/ keeps whole numbers',
    concept: 'Values & operators',
    belief: '7 / 2 is 3, because both numbers are whole.',
    truth: 'In Python 3, / always gives a float: 7 / 2 is 3.5 and 6 / 2 is 3.0. Use // for whole-number division.',
    source: SWIDAN,
  },
  {
    id: 'NUMERIC_STRINGS',
    short: '"3" + "4" is 7',
    concept: 'Values & operators',
    belief: 'Strings that look like numbers add like numbers.',
    truth: '+ on strings joins them: "3" + "4" is "34". The quotes make them text.',
    source: SWIDAN,
  },
  {
    id: 'OR_DISTRIBUTES',
    short: 'x == 1 or 2 checks both',
    concept: 'Values & operators',
    belief: 'x == "a" or "b" asks whether x is "a" or x is "b".',
    truth: 'It is (x == "a") or "b". A non-empty "b" is truthy, so the test is always true.',
    source: SORVA,
  },
]

export const MIS_BY_ID = Object.fromEntries(MISCONCEPTIONS.map((m) => [m.id, m])) as Record<MisId, Misconception>
export const MIS_IDS = MISCONCEPTIONS.map((m) => m.id)
