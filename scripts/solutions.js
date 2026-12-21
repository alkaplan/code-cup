function sumList(nums) { return nums.reduce((a, b) => a + b, 0); }
function maxNumber(nums) { return Math.max(...nums); }
function reverseString(s) { return [...s].reverse().join(''); }
function countVowels(s) { return [...s].filter((c) => 'aeiouAEIOU'.includes(c)).length; }
function isEven(n) { return n % 2 === 0; }
function doubleAll(nums) { return nums.map((x) => x * 2); }
function countPositives(nums) { return nums.filter((x) => x > 0).length; }
function firstAndLast(nums) { return [nums[0], nums[nums.length - 1]]; }
function countWords(s) { return s ? s.split(' ').length : 0; }
function toFahrenheit(c) { return (c * 9) / 5 + 32; }
function absDiff(a, b) { return Math.abs(a - b); }
function shout(s) { return s.toUpperCase() + '!'; }
function countChar(s, c) { return s.split(c).length - 1; }
function average(nums) { return sumList(nums) / nums.length; }
function isPalindrome(s) { return s === reverseString(s); }
function fizzBuzz(n) { return n % 15 === 0 ? 'FizzBuzz' : n % 3 === 0 ? 'Fizz' : n % 5 === 0 ? 'Buzz' : String(n); }
function removeDuplicates(nums) { return [...new Set(nums)]; }
function capitalizeWords(s) { return s.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '); }
function factorial(n) { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }
function sumDigits(n) { return [...String(n)].reduce((a, d) => a + Number(d), 0); }
function findIndex(nums, target) { return nums.indexOf(target); }
function isAnagram(a, b) { return [...a].sort().join('') === [...b].sort().join(''); }
function missingNumber(nums) { const n = nums.length + 1; return (n * (n + 1)) / 2 - sumList(nums); }
function filterEvens(nums) { return nums.filter((x) => x % 2 === 0); }
function longestWord(s) { return s.split(' ').reduce((b, w) => (w.length > b.length ? w : b), ''); }
function runningSum(nums) { let t = 0; return nums.map((x) => (t += x)); }
function secondLargest(nums) { return [...new Set(nums)].sort((a, b) => b - a)[1]; }
function removeVowels(s) { return s.replace(/[aeiou]/gi, ''); }
function isSorted(nums) { return nums.every((x, i) => i === 0 || nums[i - 1] <= x); }
function flatten(lists) { return lists.flat(); }
function twoSum(nums, target) { const seen = new Map(); for (let i = 0; i < nums.length; i++) { if (seen.has(target - nums[i])) return [seen.get(target - nums[i]), i]; seen.set(nums[i], i); } }
function isValid(s) { const st = [], p = { ')': '(', ']': '[', '}': '{' }; for (const c of s) { if (p[c]) { if (st.pop() !== p[c]) return false; } else st.push(c); } return st.length === 0; }
function fib(n) { let a = 0, b = 1; for (let i = 0; i < n; i++) [a, b] = [b, a + b]; return a; }
function mostCommon(s) { const c = {}; for (const x of s) c[x] = (c[x] || 0) + 1; let best = s[0]; for (const x of s) if (c[x] > c[best]) best = x; return best; }
function mergeSorted(a, b) { return [...a, ...b].sort((x, y) => x - y); }
function rotateRight(nums, k) { return k ? [...nums.slice(-k), ...nums.slice(0, nums.length - k)] : nums; }
function majority(nums) { return nums.sort((a, b) => a - b)[Math.floor(nums.length / 2)]; }
function singleNumber(nums) { return nums.reduce((a, b) => a ^ b, 0); }
function compress(s) { return s.replace(/(.)\1*/g, (m, c) => c + m.length); }
function isPrime(n) { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; }
function maxProfit(prices) { let lo = Infinity, best = 0; for (const p of prices) { lo = Math.min(lo, p); best = Math.max(best, p - lo); } return best; }
function wordCounts(s) { const o = {}; if (!s) return o; for (const w of s.split(' ')) o[w] = (o[w] || 0) + 1; return o; }
function common(a, b) { return [...new Set(a)].filter((x) => b.includes(x)).sort((x, y) => x - y); }
function binaryToInt(s) { return parseInt(s, 2); }
