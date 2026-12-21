from collections import Counter

def sum_list(nums): return sum(nums)
def max_number(nums): return max(nums)
def reverse_string(s): return s[::-1]
def count_vowels(s): return sum(c in 'aeiouAEIOU' for c in s)
def is_even(n): return n % 2 == 0
def double_all(nums): return [x * 2 for x in nums]
def count_positives(nums): return len([x for x in nums if x > 0])
def first_and_last(nums): return [nums[0], nums[-1]]
def count_words(s): return len(s.split())
def to_fahrenheit(c): return c * 9 / 5 + 32
def abs_diff(a, b): return abs(a - b)
def shout(s): return s.upper() + '!'
def count_char(s, c): return s.count(c)
def average(nums): return sum(nums) / len(nums)
def is_palindrome(s): return s == s[::-1]
def fizz_buzz(n):
    if n % 15 == 0: return 'FizzBuzz'
    if n % 3 == 0: return 'Fizz'
    if n % 5 == 0: return 'Buzz'
    return str(n)
def remove_duplicates(nums): return list(dict.fromkeys(nums))
def capitalize_words(s): return ' '.join(w[:1].upper() + w[1:] for w in s.split(' ')) if s else ''
def factorial(n):
    r = 1
    for i in range(2, n + 1): r *= i
    return r
def sum_digits(n): return sum(int(d) for d in str(n))
def find_index(nums, target): return nums.index(target) if target in nums else -1
def is_anagram(a, b): return sorted(a) == sorted(b)
def missing_number(nums):
    n = len(nums) + 1
    return n * (n + 1) // 2 - sum(nums)
def filter_evens(nums): return [x for x in nums if x % 2 == 0]
def longest_word(s): return max(s.split(' '), key=len)
def running_sum(nums):
    out, t = [], 0
    for x in nums:
        t += x; out.append(t)
    return out
def second_largest(nums): return sorted(set(nums))[-2]
def remove_vowels(s): return ''.join(c for c in s if c not in 'aeiouAEIOU')
def is_sorted(nums): return all(nums[i] <= nums[i + 1] for i in range(len(nums) - 1))
def flatten(lists): return [x for l in lists for x in l]
def two_sum(nums, target):
    seen = {}
    for i, x in enumerate(nums):
        if target - x in seen: return [seen[target - x], i]
        seen[x] = i
def is_valid(s):
    st, pairs = [], {')': '(', ']': '[', '}': '{'}
    for c in s:
        if c in pairs:
            if not st or st.pop() != pairs[c]: return False
        else: st.append(c)
    return not st
def fib(n):
    a, b = 0, 1
    for _ in range(n): a, b = b, a + b
    return a
def most_common(s): return Counter(s).most_common(1)[0][0]
def merge_sorted(a, b): return sorted(a + b)
def rotate_right(nums, k): return nums[len(nums) - k:] + nums[:len(nums) - k] if k else nums
def majority(nums): return Counter(nums).most_common(1)[0][0]
def single_number(nums):
    r = 0
    for x in nums: r ^= x
    return r
def compress(s):
    out, i = '', 0
    while i < len(s):
        j = i
        while j < len(s) and s[j] == s[i]: j += 1
        out += s[i] + str(j - i); i = j
    return out
def is_prime(n): return n > 1 and all(n % d for d in range(2, int(n ** 0.5) + 1))
def max_profit(prices):
    lo, best = float('inf'), 0
    for p in prices:
        lo = min(lo, p); best = max(best, p - lo)
    return best
def word_counts(s): return dict(Counter(s.split()))
def common(a, b): return sorted(set(a) & set(b))
def binary_to_int(s): return int(s, 2)
