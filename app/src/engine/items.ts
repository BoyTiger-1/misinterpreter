// Item bank: short tracing questions. The student writes what each program prints.
// Every item was written so that at least one wrong machine prints something
// different from Python; tests/bank.test.ts checks that, and checks the real
// output against CPython.

export interface Item {
  id: string
  title: string
  code: string
}

const t = (s: string) => s.replace(/^\n/, '').replace(/\n\s*$/, '')

export const ITEMS: Item[] = [
  { id: 'v1', title: 'Two variables', code: t(`
a = 3
b = a + 1
a = 10
print(a, b)
`) },
  { id: 'v2', title: 'Copying a value', code: t(`
x = 5
y = 8
x = y
print(x, y)
`) },
  { id: 'v3', title: 'Swap', code: t(`
a = 1
b = 2
a, b = b, a
print(a, b)
`) },
  { id: 'v4', title: 'Running total', code: t(`
price = 4
total = price * 2
price = price + 1
print(total)
`) },
  { id: 'v5', title: 'Hand-off', code: t(`
first = "red"
second = "blue"
second = first
first = "green"
print(first, second)
`) },
  { id: 'v6', title: 'Shuffle three', code: t(`
x, y, z = 1, 2, 3
x, y, z = z, x, y
print(x, y, z)
`) },
  { id: 'r1', title: 'Two names, one list', code: t(`
a = [1, 2]
b = a
b.append(3)
print(a)
`) },
  { id: 'r2', title: 'Changing a list in a function', code: t(`
def add_zero(nums):
    nums.append(0)

data = [5, 6]
add_zero(data)
print(data)
`) },
  { id: 'r3', title: 'append and assign', code: t(`
nums = [1, 2, 3]
nums = nums.append(4)
print(nums)
`) },
  { id: 'r4', title: 'Shouting', code: t(`
name = "ada"
name.upper()
print(name)
`) },
  { id: 'r5', title: 'Edit a copy?', code: t(`
scores = [70, 80]
backup = scores
scores[0] = 100
print(backup[0], len(backup))
`) },
  { id: 'r6', title: 'Clean up a word', code: t(`
word = "  hi  "
word.strip()
word = word.replace(" ", "-")
print(word)
`) },
  { id: 'r7', title: 'Building a list', code: t(`
result = []
for n in range(1, 4):
    result.append(n * 10)
print(result, result[1])
`) },
  { id: 'r8', title: 'Pop inside a function', code: t(`
def take_last(stack):
    return stack.pop()

pile = [3, 6, 9]
top = take_last(pile)
print(top, pile)
`) },
  { id: 'r9', title: 'What append gives back', code: t(`
basket = ["egg"]
extra = basket.append("milk")
print(extra, len(basket))
`) },
  { id: 'f1', title: 'Add one', code: t(`
def bump(n):
    n = n + 1
    return n

x = 5
bump(x)
print(x)
`) },
  { id: 'f2', title: 'Same name, different place', code: t(`
count = 0

def tally():
    count = 10
    return count

tally()
print(count)
`) },
  { id: 'f3', title: 'Square it', code: t(`
def square(n):
    return n * n

y = square(3)
print(y + 1)
`) },
  { id: 'f4', title: 'Double', code: t(`
def double(n):
    return n * 2

x = 4
double(x)
print(x)
`) },
  { id: 'f5', title: 'Reset', code: t(`
def reset(v):
    v = 0

v = 7
reset(v)
print(v)
`) },
  { id: 'f6', title: 'Greeting', code: t(`
def greet(name):
    return "Hi " + name

greet("Sam")
print("done")
`) },
  { id: 'f7', title: 'Fresh list', code: t(`
def refill(items):
    items = [9, 9]
    items.append(1)

box = [1]
refill(box)
print(box)
`) },
  { id: 'f8', title: 'Helper variables', code: t(`
total = 1

def scale(k):
    total = k * 3
    return total

answer = scale(2)
print(answer, total)
`) },
  { id: 'l1', title: 'Count up', code: t(`
for i in range(3):
    print(i)
`) },
  { id: 'l2', title: 'Range with a start', code: t(`
for i in range(2, 5):
    print(i)
`) },
  { id: 'l3', title: 'Summing', code: t(`
total = 0
for k in range(1, 4):
    total = total + k
print(total)
`) },
  { id: 'l4', title: 'After the loop', code: t(`
for i in range(4):
    pass
print(i)
`) },
  { id: 'l5', title: 'First item', code: t(`
colors = ["red", "green", "blue"]
print(colors[1])
`) },
  { id: 'l6', title: 'Walk by index', code: t(`
letters = ["a", "b", "c"]
for i in range(len(letters)):
    print(i, letters[i])
`) },
  { id: 'l7', title: 'Steps of two', code: t(`
for n in range(0, 8, 2):
    print(n)
`) },
  { id: 'l8', title: 'Last one', code: t(`
nums = [4, 8, 15, 16]
last = 0
for i in range(1, 3):
    last = nums[i]
print(last, i)
`) },
  { id: 'c1', title: 'Countdown', code: t(`
n = 3
while n > 0:
    n = n - 1
    print(n)
`) },
  { id: 'c2', title: 'Grade', code: t(`
score = 85
if score > 80:
    print("B")
elif score > 50:
    print("C")
else:
    print("F")
`) },
  { id: 'c3', title: 'Doubling', code: t(`
x = 1
while x < 10:
    x = x * 2
    print("x is", x)
print("end")
`) },
  { id: 'c4', title: 'Size label', code: t(`
size = 12
if size > 5:
    label = "big"
elif size > 10:
    label = "huge"
else:
    label = "small"
print(label)
`) },
  { id: 'c5', title: 'Stop and go', code: t(`
fuel = 2
trips = 0
while fuel > 0:
    fuel = fuel - 1
    trips = trips + 1
print(trips)
`) },
  { id: 'o1', title: 'Splitting the bill', code: t(`
bill = 7
people = 2
print(bill / people)
`) },
  { id: 'o2', title: 'Even split', code: t(`
print(6 / 3)
`) },
  { id: 'o3', title: 'Text numbers', code: t(`
a = "3"
b = "4"
print(a + b)
`) },
  { id: 'o4', title: 'Menu choice', code: t(`
choice = "c"
if choice == "a" or "b":
    print("valid")
else:
    print("invalid")
`) },
  { id: 'o5', title: 'Room number', code: t(`
floor = "2"
room = "15"
print(floor + room, int(floor) + int(room))
`) },
  { id: 'o6', title: 'Lucky number', code: t(`
n = 4
if n == 7 or 11:
    print("lucky")
print(n)
`) },
  { id: 'o7', title: 'Average', code: t(`
marks = [8, 9]
print(sum(marks) / len(marks))
`) },
  { id: 'm1', title: 'Bonus points', code: t(`
def add_bonus(scores, bonus):
    scores.append(bonus)
    bonus = 0
    return len(scores)

marks = [7, 9]
b = 5
n = add_bonus(marks, b)
print(n, marks, b)
`) },
  { id: 'm2', title: 'Sum and halve', code: t(`
total = 0
for i in range(1, 4):
    total = total + i
print(total, i, total / 2)
`) },
  { id: 'm3', title: 'Cat and copy', code: t(`
word = "cat"
copy = word
word.upper()
pets = [word, copy]
print(pets[0], pets[1])
`) },
  { id: 'm4', title: 'Down by fours', code: t(`
n = 10
while n > 3:
    n = n - 4
    print("n =", n)
if n > 0:
    print("positive")
elif n > -5:
    print("small")
print(n / 2)
`) },
  { id: 'm5', title: 'Show and double', code: t(`
def show(x):
    print(x)
    return x * 2

y = show(3)
show(y)
print(y)
`) },
  { id: 'm6', title: 'Five and zero', code: t(`
x = "5"
y = x + "0"
x = "7"
print(y, x == "5" or "7")
`) },
  { id: 'm7', title: 'Fibonacci step', code: t(`
a = 3
b = 6
a, b = b, a + b
c = b / a
print(a, b, c)
`) },
  { id: 'm8', title: 'Day trip', code: t(`
count = 0

def visit(places):
    count = len(places)
    places.append("home")
    return count

trip = ["park", "zoo"]
visit(trip)
print(count, len(trip))
`) },
  { id: 'm9', title: 'One or big', code: t(`
for i in range(3):
    if i == 1:
        print("one")
    elif i >= 1:
        print("big")
print(i)
`) },
]

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]))
