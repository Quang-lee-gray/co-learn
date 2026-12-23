def greet(name, greeting="Xin chào"):
    return f"{greeting}, {name}!"
print(greet("An"), greet("Bình", "Chào"), greet(greeting="Hi", name="Chi"))
def stats(*nums, round_to=2, **opts):
    avg = sum(nums) / len(nums)
    return round(avg, round_to), opts
print(stats(1, 2, 4), stats(1, 2, round_to=0, unit="cm"))
def fact(n):
    return 1 if n <= 1 else n * fact(n - 1)
print(fact(10), fact(30))
def fib(n):
    a, b = 0, 1
    for _ in range(n):
        a, b = b, a + b
    return a
print([fib(i) for i in range(15)])
counter = 0
def inc():
    global counter
    counter += 1
inc(); inc()
print(counter)
def make_adder(n):
    def add(x):
        return x + n
    return add
add5 = make_adder(5)
print(add5(10), make_adder(-1)(1))
def make_counter():
    c = 0
    def step():
        nonlocal c
        c += 1
        return c
    return step
s1 = make_counter(); s1(); s1()
print(s1(), make_counter()())
square = lambda x: x * x
print(square(7), (lambda a, b=2: a ** b)(3), sorted([(1, "b"), (2, "a")], key=lambda p: p[1]))
def no_return():
    pass
print(no_return())
def multi():
    return 1, "hai", [3]
a, b, c = multi()
print(a, b, c, multi())
def deco(f):
    def wrapper(*args):
        return "<" + str(f(*args)) + ">"
    return wrapper
@deco
def hello(n):
    return "hello " * n
print(hello(2))
def kwonly(a, *, b, c=3):
    return a + b + c
print(kwonly(1, b=2), kwonly(1, b=2, c=10))
def apply(f, items):
    return [f(i) for i in items]
print(apply(str.upper, ["a", "b"]), apply(len, ["abc", "de"]))
def hanoi(n, a="A", b="B", c="C", moves=None):
    if moves is None:
        moves = []
    if n > 0:
        hanoi(n - 1, a, c, b, moves)
        moves.append(a + c)
        hanoi(n - 1, b, a, c, moves)
    return moves
print(len(hanoi(5)), hanoi(2))
def outer():
    x = "outer"
    def inner():
        return x
    x = "changed"
    return inner()
print(outer())
def gen_list(n):
    return [i * 2 for i in range(n) if i != 2]
print(gen_list(5))
x = "global"
def shadow():
    x = "local"
    return x
print(shadow(), x)
def default_list(item, lst=[]):
    lst.append(item)
    return lst
print(default_list(1), default_list(2))
print(greet.__name__, type(greet).__name__, callable(greet), callable(5))
def recursive_sum(lst):
    if not lst:
        return 0
    return lst[0] + recursive_sum(lst[1:])
print(recursive_sum(list(range(101))))
def args_kwargs(*args, **kwargs):
    return args, sorted(kwargs.items())
print(args_kwargs(1, 2, a=3), args_kwargs(*[4, 5], **{"z": 1}))
