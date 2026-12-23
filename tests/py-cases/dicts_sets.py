d = {"tên": "An", "tuổi": 10}
d["lớp"] = 5
print(d, len(d), d["tên"], d.get("x"), d.get("x", "?"), "tuổi" in d, "An" in d)
print(list(d.keys()), list(d.values()), list(d.items()))
for k, v in d.items():
    print(k, "->", v)
d.update({"tuổi": 11, "trường": "ABC"})
print(d.pop("lớp"), d, d.setdefault("x", 0), d)
del d["x"]
print(d, sorted(d), {k: len(str(v)) for k, v in d.items()})
counts = {}
for ch in "hello world":
    counts[ch] = counts.get(ch, 0) + 1
print(counts)
print(dict(a=1, b=2), dict([("x", 1), ("y", 2)]), {1: "one", 2.0: "two", (1, 2): "tuple", None: "none", True: "bool"})
print({1: "a", 1.0: "b"}, {} == {}, {"a": 1} == {"a": 1}, len({}))
s = {3, 1, 2, 3, 1}
s.add(5); s.discard(9); s.remove(1)
print(sorted(s), len(s), 2 in s, sorted(s | {9}), sorted(s & {2, 3}), sorted(s - {2}), sorted(s ^ {2, 7}))
print(set(), set("aab") == {"a", "b"}, {1, 2} <= {1, 2, 3}, {1, 2} < {1, 2}, sorted(set([3, 3, 2])))
inv = {v: k for k, v in {"a": 1, "b": 2}.items()}
print(inv, list(inv), max({"x": 3, "y": 9}, key=lambda k: {"x": 3, "y": 9}[k]))
nested = {"robot": {"x": 10, "y": 20}, "list": [1, 2]}
nested["robot"]["x"] += 5
print(nested, nested["list"][1])
print(d.keys(), d.values())
print(sorted({"b": 1, "a": 2}.items()), sorted({"b": 1, "a": 2}.items(), key=lambda kv: kv[1]))
