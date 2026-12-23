for n in [5, 12, 0, -3]:
    if n > 10:
        print(n, "lớn")
    elif n > 0:
        print(n, "vừa")
    elif n == 0:
        print(n, "không")
    else:
        print(n, "âm")
i = 0
while i < 10:
    i += 1
    if i % 2 == 0:
        continue
    if i > 7:
        break
    print("lẻ", i)
else:
    print("không chạy")
for i in range(3):
    pass
else:
    print("for xong", i)
for x in range(5):
    if x == 3:
        print("tìm thấy", x)
        break
else:
    print("không thấy")
total = 0
for i in range(1, 4):
    for j in range(1, 4):
        if j == i:
            continue
        total += i * j
print(total)
def check(v):
    try:
        r = 10 / v
    except ZeroDivisionError:
        return "chia 0"
    except (TypeError, ValueError) as e:
        return "kiểu sai: " + type(e).__name__
    else:
        return "ok " + str(r)
    finally:
        print("finally", v)
print(check(2), check(0), check("a"))
try:
    try:
        int("abc")
    except ValueError as e:
        print("bên trong:", e)
        raise
except Exception as e:
    print("bên ngoài:", type(e).__name__)
try:
    raise ValueError("lỗi của em")
except ValueError as e:
    print(e, e.args, repr(e))
try:
    [1, 2][5]
except IndexError as e:
    print("IndexError:", e)
try:
    {}["k"]
except KeyError as e:
    print("KeyError:", e)
try:
    undefined_name
except NameError as e:
    print("NameError:", e)
def loop_with_finally():
    for i in range(3):
        try:
            if i == 1:
                continue
            if i == 2:
                break
            print("thân", i)
        finally:
            print("dọn", i)
    return "xong"
print(loop_with_finally())
def ret_in_try():
    try:
        return "từ try"
    finally:
        print("finally chạy trước khi return")
print(ret_in_try())
x = 5
print("lớn" if x > 3 else "nhỏ", (lambda: "lambda")(), [y if y % 2 else -y for y in range(5)])
print(not True, not 0, True and "a", 0 and "b", "" or "rỗng", None or 0 or "cuối", 1 < 2 and 2 < 3)
assert x == 5, "x phải là 5"
try:
    assert x == 6, "x không phải 6"
except AssertionError as e:
    print("Assert:", e)
count = 0
while True:
    count += 1
    if count >= 100:
        break
print(count)
for ch in "abc":
    print(ch, end=" ")
print()
print("a", "b", sep="-", end="!\n")
print(1, 2, 3, sep="")
