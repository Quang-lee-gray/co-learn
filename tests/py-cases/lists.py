a = [5, 3, 8, 1]
a.append(9); a.insert(0, 7); a.extend([2, 2])
print(a, len(a), a.count(2), a.index(8))
a.remove(2); x = a.pop(); y = a.pop(0)
print(a, x, y)
a.sort(); print(a)
a.sort(reverse=True); print(a)
a.reverse(); print(a, a[::-1], a[1:3], a[-2:])
b = a.copy(); b[0] = 100; print(a[0], b[0])
c = a; c.append(42); print(a[-1])
print([1, 2] + [3], [0] * 4, 3 in [1, 2, 3], 4 not in [1, 2, 3], [1, 2] == [1, 2], [1, 2] < [1, 3], [] == [])
m = [[0] * 3 for _ in range(3)]
m[1][1] = 5
print(m)
print([i for i in range(10) if i % 3 == 0], [(i, j) for i in range(2) for j in range(2)], [x * y for x in [1, 2] for y in [10, 20]])
sq = {i: i * i for i in range(5)}
print(sq, {c for c in "hello"} == set("helo"), sorted({3, 1, 2}))
words = ["kiwi", "apple", "fig", "banana"]
print(sorted(words), sorted(words, key=len), sorted(words, key=lambda w: w[-1]), sorted(words, key=len, reverse=True))
print(min(words), max(words, key=len), list(reversed(words)), words[::-1])
nums = [3, -1, 4, -1, 5, -9, 2, 6]
print(sum(nums), max(nums), min(nums), sorted(nums), [n for n in nums if n > 0], list(filter(lambda n: n < 0, nums)))
print(list(map(abs, nums)), list(map(str, [1, 2])), any(n > 5 for n in nums), all(n > -10 for n in nums))
print(list(zip([1, 2, 3], "abc")), list(enumerate(["x", "y"])), dict(zip("ab", [1, 2])))
del nums[0]; del nums[-1]; print(nums)
nums[1:3] = [100, 200, 300]; print(nums)
nums[::2] = [0] * len(nums[::2]); print(nums)
del nums[1:3]; print(nums)
t = (1, 2, 3)
p, q, r = t
print(t, t[1], len(t), t + (4,), t * 2, (5,), (), tuple([1, 2]), t.count(2), t.index(3), p + q + r)
first, *rest = [10, 20, 30]
*init, last = [10, 20, 30]
print(first, rest, init, last)
x, y = 1, 2
x, y = y, x
print(x, y)
grid = [[1, 2, 3], [4, 5, 6]]
print([row[1] for row in grid], [[r[i] for r in grid] for i in range(3)], sum(sum(r) for r in grid))
stack = []
stack.append(1); stack.append(2); print(stack.pop(), stack)
queue = [1, 2, 3]; print(queue.pop(0), queue)
print(list(range(5)), list(range(2, 10, 3)), list(range(10, 0, -2)), range(5)[2], len(range(0, 100, 7)), 49 in range(0, 100, 7))
print(range(10)[2:8:2], list(range(10)[::-3]), list(range(0)))
nested = [1, [2, [3, [4]]]]
print(nested, nested[1][1][1][0], len(nested))
l2 = [1, 2, 3]
l2 += [4]
l2 *= 2
print(l2, l2.clear(), l2)
print([1, 2, 3].index(2), [[]] * 2, [None, True, 1.5, "s"], list("abc") * 2)
