export interface Question {
  id: string;
  tier: 1 | 2 | 3;
  lang: 'py' | 'js';
  code: string;
  /** choices[0] is the correct answer */
  choices: [string, string, string, string];
}

export const ROUND_TIERS = [1, 1, 2, 2, 3] as const;
export const ROUNDS = ROUND_TIERS.length;
export const COUNTDOWN_MS = 3_000;
export const ROUND_MS = 9_000;
export const REVEAL_MS = 1_800;
export const MATCH_MS = COUNTDOWN_MS + ROUNDS * (ROUND_MS + REVEAL_MS);

const q = (id: string, tier: 1 | 2 | 3, lang: 'py' | 'js', code: string, choices: Question['choices']): Question => ({ id, tier, lang, code, choices });

export const QUESTIONS: Question[] = [
  // tier 1
  q('py-add', 1, 'py', `x = 3\nx = x + 2\nprint(x)`, ['5', '6', '32', '3']),
  q('py-repeat', 1, 'py', `print("ha" * 3)`, ['hahaha', 'ha3', 'ha ha ha', 'Error']),
  q('py-len', 1, 'py', `print(len("hello"))`, ['5', '4', '6', 'hello']),
  q('py-index', 1, 'py', `nums = [4, 8, 15]\nprint(nums[1])`, ['8', '4', '15', '1']),
  q('py-floordiv', 1, 'py', `print(10 // 3)`, ['3', '3.33', '4', '1']),
  q('py-mod', 1, 'py', `print(7 % 2)`, ['1', '3', '0', '3.5']),
  q('py-concat', 1, 'py', `name = "Ada"\nprint("Hi " + name)`, ['Hi Ada', 'Hi name', 'HiAda', 'Hi + Ada']),
  q('py-pow', 1, 'py', `print(2 ** 3)`, ['8', '6', '9', '23']),
  q('py-upper', 1, 'py', `print("abc".upper())`, ['ABC', 'abc', 'Abc', 'aBC']),
  q('py-if', 1, 'py', `x = 5\nif x > 3:\n    print("big")\nelse:\n    print("small")`, ['big', 'small', '5', 'True']),
  q('py-max', 1, 'py', `print(max([3, 9, 2]))`, ['9', '3', '2', '14']),
  q('py-sum', 1, 'py', `print(sum([1, 2, 3]))`, ['6', '123', '3', '[1, 2, 3]']),
  q('py-swap', 1, 'py', `a = 1\nb = 2\na, b = b, a\nprint(a, b)`, ['2 1', '1 2', '1 1', '2 2']),
  q('js-plus-eq', 1, 'js', `let a = 2;\na += 5;\nconsole.log(a);`, ['7', '2', '25', '5']),
  q('js-length', 1, 'js', `console.log("cat".length);`, ['3', '2', '4', 'undefined']),
  q('js-and', 1, 'js', `console.log(10 > 3 && 2 > 5);`, ['false', 'true', '2', 'undefined']),
  q('js-index', 1, 'js', `const arr = [5, 6, 7];\nconsole.log(arr[0]);`, ['5', '6', '7', 'undefined']),
  q('js-max', 1, 'js', `console.log(Math.max(4, 11, 7));`, ['11', '4', '7', '22']),
  q('js-stars', 1, 'js', `let s = "";\nfor (let i = 0; i < 3; i++) s += "*";\nconsole.log(s);`, ['***', '**', '****', '*']),
  q('js-lower', 1, 'js', `console.log("Hello".toLowerCase());`, ['hello', 'HELLO', 'Hello', 'hELLO']),
  q('js-ternary', 1, 'js', `const age = 20;\nconsole.log(age >= 18 ? "adult" : "kid");`, ['adult', 'kid', 'true', '20']),

  // tier 2
  q('py-range', 2, 'py', `for i in range(3):\n    print(i, end="")`, ['012', '123', '0123', '3']),
  q('py-count', 2, 'py', `print("banana".count("a"))`, ['3', '2', '1', '6']),
  q('py-append', 2, 'py', `x = [1, 2, 3]\nx.append(4)\nprint(len(x))`, ['4', '3', '5', '10']),
  q('py-reverse', 2, 'py', `print("hello"[::-1])`, ['olleh', 'hello', 'h', 'Error']),
  q('py-split', 2, 'py', `print("a,b,c".split(","))`, ["['a', 'b', 'c']", 'abc', "['a,b,c']", "('a', 'b', 'c')"]),
  q('py-even-sum', 2, 'py', `total = 0\nfor n in [1, 2, 3, 4]:\n    if n % 2 == 0:\n        total += n\nprint(total)`, ['6', '10', '4', '2']),
  q('py-slice', 2, 'py', `print("Python"[0:3])`, ['Pyt', 'Pyth', 'yth', 'Py']),
  q('py-sorted', 2, 'py', `print(sorted([3, 1, 2]))`, ['[1, 2, 3]', '[3, 2, 1]', '[3, 1, 2]', '1']),
  q('py-dict', 2, 'py', `d = {"a": 1, "b": 2}\nprint(d["b"])`, ['2', '1', 'b', 'Error']),
  q('py-int', 2, 'py', `print(int("4") + 4)`, ['8', '44', 'Error', '4']),
  q('py-comp', 2, 'py', `print([x * 2 for x in [1, 2, 3]])`, ['[2, 4, 6]', '[1, 2, 3, 1, 2, 3]', '12', '[1, 4, 9]']),
  q('py-last', 2, 'py', `nums = [7, 8, 9]\nprint(nums[-1])`, ['9', '7', 'Error', '-9']),
  q('py-while', 2, 'py', `n = 1\nwhile n < 20:\n    n = n * 3\nprint(n)`, ['27', '9', '20', '81']),
  q('py-join', 2, 'py', `print("-".join(["a", "b", "c"]))`, ['a-b-c', '-a-b-c-', 'abc', "['a', 'b', 'c']"]),
  q('js-concat', 2, 'js', `console.log("5" + 3);`, ['53', '8', '15', 'NaN']),
  q('js-minus', 2, 'js', `console.log("5" - 3);`, ['2', '53', 'NaN', 'Error']),
  q('js-map', 2, 'js', `console.log([1, 2, 3].map(x => x * 10).join(","));`, ['10,20,30', '1,2,3', '60', '102030']),
  q('js-while', 2, 'js', `let n = 0;\nwhile (n < 10) n += 3;\nconsole.log(n);`, ['12', '9', '10', '3']),
  q('js-indexof', 2, 'js', `console.log([4, 5, 6].indexOf(6));`, ['2', '3', '6', '-1']),
  q('js-reverse', 2, 'js', `console.log("abc".split("").reverse().join(""));`, ['cba', 'abc', 'c,b,a', 'Error']),
  q('js-typeof', 2, 'js', `console.log(typeof 42);`, ['number', '42', 'int', 'object']),
  q('js-filter', 2, 'js', `console.log([1, 2, 3, 4].filter(x => x > 2).length);`, ['2', '3', '4', '7']),
  q('js-floor', 2, 'js', `console.log(Math.floor(9.99));`, ['9', '10', '9.9', '9.99']),
  q('js-push', 2, 'js', `const a = [1, 2];\na.push(3);\nconsole.log(a.length);`, ['3', '2', '4', 'Error']),

  // tier 3
  q('py-float', 3, 'py', `print(0.1 + 0.2 == 0.3)`, ['False', 'True', '0.3', 'Error']),
  q('py-alias', 3, 'py', `a = [1, 2]\nb = a\nb.append(3)\nprint(a)`, ['[1, 2, 3]', '[1, 2]', '[3]', 'Error']),
  q('py-true-sum', 3, 'py', `print(True + True)`, ['2', 'True', 'TrueTrue', 'Error']),
  q('py-str-times', 3, 'py', `print("10" * 2)`, ['1010', '20', '102', 'Error']),
  q('py-bool-str', 3, 'py', `print(bool("False"))`, ['True', 'False', 'Error', 'None']),
  q('py-scope', 3, 'py', `x = 10\ndef f():\n    x = 5\nf()\nprint(x)`, ['10', '5', 'None', 'Error']),
  q('py-nested-len', 3, 'py', `print(len([[1, 2], [3]]))`, ['2', '3', '1', '4']),
  q('py-neg-floordiv', 3, 'py', `print(-7 // 2)`, ['-4', '-3', '-3.5', '3']),
  q('py-round', 3, 'py', `print(round(2.5))`, ['2', '3', '2.5', '3.0']),
  q('js-float', 3, 'js', `console.log(0.1 + 0.2 === 0.3);`, ['false', 'true', '0.3', 'NaN']),
  q('js-sort', 3, 'js', `console.log([10, 9, 1].sort().join(","));`, ['1,10,9', '1,9,10', '10,9,1', '9,10,1']),
  q('js-typeof-null', 3, 'js', `console.log(typeof null);`, ['object', 'null', 'undefined', 'string']),
  q('js-banana', 3, 'js', `console.log("b" + "a" + +"a" + "a");`, ['baNaNa', 'baaa', 'ba+aa', 'Error']),
  q('js-one-one', 3, 'js', `console.log(1 + "1" - 1);`, ['10', '1', '11', 'NaN']),
  q('js-chain', 3, 'js', `console.log(3 > 2 > 1);`, ['false', 'true', '1', 'Error']),
  q('js-nan', 3, 'js', `console.log(typeof NaN);`, ['number', 'NaN', 'undefined', 'object']),
  q('js-loose', 3, 'js', `console.log("10" == 10);`, ['true', 'false', '10', 'Error']),
  q('js-bool-zero', 3, 'js', `console.log(Boolean("0"));`, ['true', 'false', '0', 'Error']),
];

export const BY_ID = new Map(QUESTIONS.map((x) => [x.id, x]));

export function pickQuestions(): string[] {
  const used = new Set<string>();
  return ROUND_TIERS.map((t) => {
    const pool = QUESTIONS.filter((x) => x.tier === t && !used.has(x.id));
    const id = pool[Math.floor(Math.random() * pool.length)].id;
    used.add(id);
    return id;
  });
}
