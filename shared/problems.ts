export type Value = unknown;
export interface Problem {
  id: string;
  tier: 1 | 2 | 3;
  title: string;
  prompt: string;
  py: string;
  js: string;
  params: string[];
  tests: [Value[], Value][];
}

const p = (
  id: string,
  tier: 1 | 2 | 3,
  title: string,
  py: string,
  js: string,
  params: string[],
  prompt: string,
  tests: [Value[], Value][],
): Problem => ({ id, tier, title, py, js, params, prompt, tests });

export const PROBLEMS: Problem[] = [
  p('sum-list', 1, 'Add them up', 'sum_list', 'sumList', ['nums'],
    'Return the sum of all the numbers in the list. An empty list adds up to 0.',
    [[[[1, 2, 3]], 6], [[[]], 0], [[[-5, 5, 10]], 10], [[[100]], 100], [[[-1, -2]], -3]]),
  p('max-number', 1, 'Biggest number', 'max_number', 'maxNumber', ['nums'],
    'Return the biggest number in the list. The list is never empty.',
    [[[[3, 9, 2]], 9], [[[-4, -2, -8]], -2], [[[7]], 7], [[[1, 1, 1]], 1], [[[0, -1, 5, 5]], 5]]),
  p('reverse-string', 1, 'Backwards', 'reverse_string', 'reverseString', ['s'],
    'Return the string backwards.',
    [[['hello'], 'olleh'], [['Code Cup'], 'puC edoC'], [[''], ''], [['a'], 'a'], [['racecar'], 'racecar']]),
  p('count-vowels', 1, 'Count the vowels', 'count_vowels', 'countVowels', ['s'],
    'Return how many vowels (a, e, i, o, u) are in the string. Count both lowercase and uppercase.',
    [[['hello'], 2], [['AEIOU'], 5], [['xyz'], 0], [[''], 0], [['Programming is fun'], 5]]),
  p('is-even', 1, 'Even or odd', 'is_even', 'isEven', ['n'],
    'Return true if n is even, false if it is odd.',
    [[[4], true], [[7], false], [[0], true], [[-2], true], [[-3], false]]),
  p('double-all', 1, 'Double everything', 'double_all', 'doubleAll', ['nums'],
    'Return a new list with every number doubled.',
    [[[[1, 2, 3]], [2, 4, 6]], [[[]], []], [[[-1, 0]], [-2, 0]], [[[5]], [10]]]),
  p('count-positives', 1, 'Count the positives', 'count_positives', 'countPositives', ['nums'],
    'Return how many numbers in the list are greater than 0.',
    [[[[1, -2, 3]], 2], [[[]], 0], [[[0, 0]], 0], [[[-1, -2]], 0], [[[5, 6, 7, 8]], 4]]),
  p('first-and-last', 1, 'First and last', 'first_and_last', 'firstAndLast', ['nums'],
    'Return a list with the first and the last number of the list. The list is never empty.',
    [[[[1, 2, 3]], [1, 3]], [[[5]], [5, 5]], [[[9, 8]], [9, 8]], [[[4, 0, 0, 7]], [4, 7]]]),
  p('count-words', 1, 'Count the words', 'count_words', 'countWords', ['s'],
    'Return how many words are in the string. Words are separated by one space. An empty string has 0 words.',
    [[['hello world'], 2], [['one'], 1], [[''], 0], [['a b c d'], 4]]),
  p('to-fahrenheit', 1, 'Celsius to Fahrenheit', 'to_fahrenheit', 'toFahrenheit', ['c'],
    'Convert c degrees Celsius to Fahrenheit: multiply by 9, divide by 5, then add 32.',
    [[[0], 32], [[100], 212], [[-40], -40], [[37], 98.6], [[25], 77]]),
  p('abs-diff', 1, 'How far apart', 'abs_diff', 'absDiff', ['a', 'b'],
    'Return the distance between a and b. It is never negative.',
    [[[3, 10], 7], [[10, 3], 7], [[-2, 2], 4], [[5, 5], 0]]),
  p('shout', 1, 'Shout it', 'shout', 'shout', ['s'],
    'Return the string in uppercase with a "!" at the end.',
    [[['hi'], 'HI!'], [['hello world'], 'HELLO WORLD!'], [[''], '!'], [['Ok'], 'OK!']]),
  p('count-char', 1, 'Count a letter', 'count_char', 'countChar', ['s', 'c'],
    'Return how many times the letter c appears in s.',
    [[['banana', 'a'], 3], [['hello', 'z'], 0], [['', 'a'], 0], [['aaa', 'a'], 3]]),
  p('average', 1, 'Average', 'average', 'average', ['nums'],
    'Return the average of the numbers. The list is never empty.',
    [[[[1, 2, 3]], 2], [[[10]], 10], [[[1, 2]], 1.5], [[[-2, 2]], 0]]),

  p('is-palindrome', 2, 'Palindrome', 'is_palindrome', 'isPalindrome', ['s'],
    'Return true if the string reads the same forwards and backwards.',
    [[['racecar'], true], [['hello'], false], [[''], true], [['a'], true], [['abba'], true], [['abca'], false]]),
  p('fizz-buzz', 2, 'FizzBuzz', 'fizz_buzz', 'fizzBuzz', ['n'],
    'Return "FizzBuzz" if n divides by 3 and 5, "Fizz" if only by 3, "Buzz" if only by 5. Otherwise return n as a string.',
    [[[3], 'Fizz'], [[5], 'Buzz'], [[15], 'FizzBuzz'], [[7], '7'], [[30], 'FizzBuzz'], [[1], '1']]),
  p('remove-duplicates', 2, 'No repeats', 'remove_duplicates', 'removeDuplicates', ['nums'],
    'Return the list without repeated numbers. Keep each number where it first appears.',
    [[[[1, 2, 2, 3, 1]], [1, 2, 3]], [[[]], []], [[[5, 5, 5]], [5]], [[[3, 1, 3, 2]], [3, 1, 2]]]),
  p('capitalize-words', 2, 'Capitalize', 'capitalize_words', 'capitalizeWords', ['s'],
    'Make the first letter of every word uppercase. Words are separated by one space.',
    [[['hello world'], 'Hello World'], [['a b'], 'A B'], [[''], ''], [['code cup rocks'], 'Code Cup Rocks']]),
  p('factorial', 2, 'Factorial', 'factorial', 'factorial', ['n'],
    'Return n! (1 × 2 × ... × n). 0! is 1.',
    [[[5], 120], [[0], 1], [[1], 1], [[10], 3628800]]),
  p('sum-digits', 2, 'Add the digits', 'sum_digits', 'sumDigits', ['n'],
    'Return the sum of the digits of n. n is never negative.',
    [[[123], 6], [[0], 0], [[9999], 36], [[105], 6]]),
  p('find-index', 2, 'Find it', 'find_index', 'findIndex', ['nums', 'target'],
    'Return the index of the first time target appears in the list, or -1 if it is not there.',
    [[[[4, 5, 6], 5], 1], [[[1, 2, 3], 7], -1], [[[], 1], -1], [[[2, 2], 2], 0]]),
  p('is-anagram', 2, 'Anagram', 'is_anagram', 'isAnagram', ['a', 'b'],
    'Return true if a and b use exactly the same letters, the same number of times.',
    [[['listen', 'silent'], true], [['abc', 'abd'], false], [['aab', 'abb'], false], [['', ''], true], [['rat', 'tar'], true]]),
  p('missing-number', 2, 'Missing number', 'missing_number', 'missingNumber', ['nums'],
    'The list has the numbers from 1 to n in any order, with one missing (n is the list length + 1). Return the missing one.',
    [[[[1, 2, 4]], 3], [[[2, 3]], 1], [[[1]], 2], [[[5, 3, 1, 2]], 4]]),
  p('filter-evens', 2, 'Evens only', 'filter_evens', 'filterEvens', ['nums'],
    'Return only the even numbers, in the same order.',
    [[[[1, 2, 3, 4]], [2, 4]], [[[]], []], [[[1, 3]], []], [[[-2, 0, 7]], [-2, 0]]]),
  p('longest-word', 2, 'Longest word', 'longest_word', 'longestWord', ['s'],
    'Return the longest word. If two words tie, return the first one. Words are separated by one space.',
    [[['I love programming'], 'programming'], [['a bb cc'], 'bb'], [['hello'], 'hello'], [['big cat ran far'], 'big']]),
  p('running-sum', 2, 'Running total', 'running_sum', 'runningSum', ['nums'],
    'Return a list where each spot is the sum of all numbers up to and including that spot.',
    [[[[1, 2, 3]], [1, 3, 6]], [[[]], []], [[[5]], [5]], [[[1, -1, 1]], [1, 0, 1]]]),
  p('second-largest', 2, 'Second biggest', 'second_largest', 'secondLargest', ['nums'],
    'Return the second biggest different number. The list always has at least two different numbers.',
    [[[[1, 5, 3]], 3], [[[10, 10, 9]], 9], [[[-1, -2]], -2], [[[4, 4, 5, 5]], 4]]),
  p('remove-vowels', 2, 'No vowels', 'remove_vowels', 'removeVowels', ['s'],
    'Return the string with every vowel (a, e, i, o, u, lowercase or uppercase) removed.',
    [[['hello'], 'hll'], [['AEIOUx'], 'x'], [[''], ''], [['Code Cup'], 'Cd Cp']]),
  p('is-sorted', 2, 'In order?', 'is_sorted', 'isSorted', ['nums'],
    'Return true if every number is at least as big as the one before it.',
    [[[[1, 2, 2, 5]], true], [[[3, 1]], false], [[[]], true], [[[7]], true], [[[1, 3, 2]], false]]),
  p('flatten', 2, 'Flatten', 'flatten', 'flatten', ['lists'],
    'You get a list of lists. Return one list with all the numbers, in order.',
    [[[[[1, 2], [3], []]], [1, 2, 3]], [[[]], []], [[[[5], [4]]], [5, 4]], [[[[], []]], []]]),

  p('two-sum', 3, 'Two Sum', 'two_sum', 'twoSum', ['nums', 'target'],
    'Find the two numbers that add up to target and return their indexes, smaller index first. There is always exactly one answer.',
    [[[[2, 7, 11, 15], 9], [0, 1]], [[[3, 2, 4], 6], [1, 2]], [[[3, 3], 6], [0, 1]], [[[1, 5, 9, 2], 11], [2, 3]]]),
  p('valid-parentheses', 3, 'Balanced brackets', 'is_valid', 'isValid', ['s'],
    'The string only has ( ) [ ] { }. Return true if every bracket is closed by the same kind, in the right order.',
    [[['()'], true], [['()[]{}'], true], [['(]'], false], [['([)]'], false], [['{[]}'], true], [[''], true], [['('], false], [['))'], false]]),
  p('fib', 3, 'Fibonacci', 'fib', 'fib', ['n'],
    'fib(0) is 0, fib(1) is 1, and every next number is the sum of the two before it. Return fib(n).',
    [[[0], 0], [[1], 1], [[2], 1], [[10], 55], [[20], 6765]]),
  p('most-common', 3, 'Most common letter', 'most_common', 'mostCommon', ['s'],
    'Return the letter that appears the most. If there is a tie, return the one that appears first in the string.',
    [[['banana'], 'a'], [['abc'], 'a'], [['aabbb'], 'b'], [['abab'], 'a'], [['xyzzy'], 'y']]),
  p('merge-sorted', 3, 'Merge two sorted lists', 'merge_sorted', 'mergeSorted', ['a', 'b'],
    'a and b are sorted from small to big. Return one sorted list with all their numbers.',
    [[[[1, 3, 5], [2, 4]], [1, 2, 3, 4, 5]], [[[], [1]], [1]], [[[], []], []], [[[1, 1], [1]], [1, 1, 1]]]),
  p('rotate-right', 3, 'Rotate', 'rotate_right', 'rotateRight', ['nums', 'k'],
    'Move the last k numbers to the front. k is never bigger than the list length.',
    [[[[1, 2, 3, 4, 5], 2], [4, 5, 1, 2, 3]], [[[1, 2, 3], 0], [1, 2, 3]], [[[1, 2, 3], 3], [1, 2, 3]], [[[], 0], []], [[[1, 2], 1], [2, 1]]]),
  p('majority', 3, 'Majority', 'majority', 'majority', ['nums'],
    'One number appears in more than half the list. Return it.',
    [[[[3, 2, 3]], 3], [[[2, 2, 1, 1, 1, 2, 2]], 2], [[[7]], 7], [[[1, 4, 4]], 4]]),
  p('single-number', 3, 'The lonely number', 'single_number', 'singleNumber', ['nums'],
    'Every number appears twice except one. Return that one.',
    [[[[2, 2, 1]], 1], [[[4, 1, 2, 1, 2]], 4], [[[9]], 9], [[[0, 3, 3]], 0]]),
  p('compress', 3, 'Compress', 'compress', 'compress', ['s'],
    'Replace each run of the same letter with the letter and how many times it repeats. "aaabcc" becomes "a3b1c2".',
    [[['aaabcc'], 'a3b1c2'], [[''], ''], [['a'], 'a1'], [['abc'], 'a1b1c1'], [['zzzz'], 'z4'], [['aabaa'], 'a2b1a2']]),
  p('is-prime', 3, 'Prime', 'is_prime', 'isPrime', ['n'],
    'Return true if n is prime: bigger than 1 and only divisible by 1 and itself.',
    [[[2], true], [[1], false], [[0], false], [[17], true], [[18], false], [[97], true], [[9], false]]),
  p('max-profit', 3, 'Best time to sell', 'max_profit', 'maxProfit', ['prices'],
    'prices[i] is a stock price on day i. Buy on one day and sell on a later day. Return the biggest profit, or 0 if you can\'t make any.',
    [[[[7, 1, 5, 3, 6, 4]], 5], [[[7, 6, 4, 3, 1]], 0], [[[1, 2]], 1], [[[5]], 0]]),
  p('word-counts', 3, 'Count each word', 'word_counts', 'wordCounts', ['s'],
    'Return a dictionary (object in JavaScript) from each word to how many times it appears. Words are separated by one space.',
    [[['a b a'], { a: 2, b: 1 }], [[''], {}], [['hi'], { hi: 1 }], [['to be or not to be'], { to: 2, be: 2, or: 1, not: 1 }]]),
  p('common', 3, 'In both lists', 'common', 'common', ['a', 'b'],
    'Return the numbers that are in both lists, sorted from small to big, without repeats.',
    [[[[1, 2, 3], [2, 3, 4]], [2, 3]], [[[1, 1, 2], [1]], [1]], [[[], [1]], []], [[[5, 1], [1, 5]], [1, 5]]]),
  p('binary-to-int', 3, 'Binary', 'binary_to_int', 'binaryToInt', ['s'],
    's is a number written in binary, like "101". Return it as a normal number (5).',
    [[['101'], 5], [['0'], 0], [['1111'], 15], [['10000'], 16]]),
];

export const BY_ID = new Map(PROBLEMS.map((x) => [x.id, x]));
export const PROBLEMS_PER_MATCH = 3;
export const MATCH_MS = 6 * 60 * 1000;

export function pickProblems(): string[] {
  return ([1, 2, 3] as const).map((t) => {
    const pool = PROBLEMS.filter((x) => x.tier === t);
    return pool[Math.floor(Math.random() * pool.length)].id;
  });
}

export function sameValue(a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 1e-6;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => sameValue(x, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k) => k in (b as object) && sameValue((a as any)[k], (b as any)[k]));
  }
  return a === b;
}
