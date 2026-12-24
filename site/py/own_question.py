# One question about a program that already works, as facts (js/own-question.js puts them into words), or None if nothing is worth asking.
# The program is run once more with a counter in front of each line of its loops, so the answer is what really happened.
# shortcut: only loops outside functions, and lines not inside a second loop; lesson 8 onwards needs functions too.
import ast, contextlib, io, json

MOST, FEWEST, WIDEST, LONGEST = 12, 4, 8, 30  # rounds that fit the picture; fewer rounds are too easy; characters of a value; lines of a program


def short(value):
    text = repr(value) if type(value) in (int, float, str, bool) else None
    return text if text and len(text) <= WIDEST else None


def ask(before, source):
    try:
        return _ask(before, source)
    except Exception:  # a question is an extra: the student must never see it fail
        return None


def _ask(before, source):
    if source.rstrip().count("\n") >= LONGEST:
        return None  # on a phone the marked line and the answers would be too far apart
    tree, g, loops = ast.parse(source), {"__name__": "__main__"}, []
    starts = [n.lineno for n in ast.walk(tree) if isinstance(n, ast.stmt)]
    call = lambda name, *args: ast.Expr(ast.Call(ast.Name(name, ast.Load()), [ast.Constant(a) for a in args], []))

    def walk(body, loop, whys):
        out = []
        for s in body:
            if isinstance(s, (ast.Assign, ast.AugAssign, ast.Expr)) and s.end_lineno == s.lineno and starts.count(s.lineno) == 1:
                loop["lines"].append({"line": s.lineno, "whys": whys, "ran": []})
                out.append(call("_hit", loop["id"], len(loop["lines"]) - 1))
                names = [t.id for t in (s.targets if isinstance(s, ast.Assign) else [getattr(s, "target", None)]) if isinstance(t, ast.Name)]
                loop["names"] += names
                # A name worked out from its own old value remembers something, as a total or a counter does.
                loop["keeps"] |= {n for n in names if isinstance(s, ast.AugAssign) or any(isinstance(x, ast.Name) and x.id == n for x in ast.walk(s.value))}
            elif isinstance(s, ast.If):
                test = ast.get_source_segment(source, s.test)
                s.body, s.orelse = walk(s.body, loop, whys + [[test, True]]), walk(s.orelse, loop, whys + [[test, False]])
            out.append(s)
        return out

    top = []
    for s in tree.body:
        top.append(s)
        if isinstance(s, (ast.For, ast.While)):
            loop = {"id": len(loops), "target": s.target.id if isinstance(s, ast.For) and isinstance(s.target, ast.Name) else None,
                    "jumps": [n.lineno for n in ast.walk(s) if isinstance(n, (ast.Continue, ast.Break))], "lines": [], "names": [], "keeps": set(), "values": [], "after": []}
            loops.append(loop)
            s.body = [call("_round", loop["id"]), *walk(s.body, loop, [])]
            top.append(call("_end", loop["id"]))
    tree.body = top

    def end(i):
        if loops[i]["values"]:
            loops[i]["after"].append({n: short(g.get(n)) for n in loops[i]["names"]})

    def start(i):
        end(i)
        loops[i]["values"].append(short(g.get(loops[i]["target"])))

    g.update(_round=start, _end=end, _hit=lambda i, n: loops[i]["lines"][n]["ran"].append(len(loops[i]["values"]) - 1))
    with contextlib.redirect_stdout(io.StringIO()):
        exec(before, g)
        exec(compile(ast.fix_missing_locations(tree), "main.py", "exec"), g)
    loops = [p for p in loops if FEWEST <= len(p["values"]) <= MOST]
    some = [q for p in loops for q in times(p)]
    often = [q for q in some if int(q["right"]) > 1]
    return next(iter(sorted(often, key=lambda q: (-q["deep"], -q["line"])) or [q for p in loops for q in value(p)] or some), None)


def shown(loop):  # the loop's own values, if all of them fit
    return loop["values"] if loop["target"] and all(loop["values"]) else None


# "How many times does this line run?", for lines that do not run in every round.
def times(loop):
    rounds, counts = len(loop["values"]), {len(x["ran"]) for x in loop["lines"]}
    for x in loop["lines"]:
        n = len(x["ran"])
        if not 0 < n < rounds:
            continue
        less, more = sorted(c for c in counts | {1} if 0 < c < n), sorted(c for c in counts | {n + 1} if n < c < rounds)
        # The third choice is below an odd answer and above an even one, so the answer has no usual place.
        other = (less or more)[0] if n % 2 else (more or less)[-1]
        whys = x["whys"] if x["whys"] and not any(j < x["line"] for j in loop["jumps"]) and all(len(t) <= 40 and "\n" not in t for t, _ in x["whys"]) else None
        yield {"kind": "times", "line": x["line"], "right": str(n), "options": [str(c) for c in sorted({n, other, rounds})],
               "rounds": rounds, "ran": x["ran"], "why": whys, "target": loop["target"], "values": shown(loop), "deep": len(x["whys"])}


# "What is in this name now?", for a name the loop changes. A round where a number falls is the best one to ask about.
def value(loop):
    found = []
    for name in dict.fromkeys(loop["names"]):
        after = [a[name] for a in loop["after"]]
        if name == loop["target"] or not all(after):
            continue
        real = [ast.literal_eval(a) for a in after]
        number = all(type(r) in (int, float) for r in real)
        falls = [k for k in range(1, len(real)) if number and real[k] < real[k - 1]]
        k = next(iter(falls or [k for k in range(2, len(real)) if after[k] != after[k - 1]]), None)
        if k is None:
            continue
        options = list(dict.fromkeys([after[k], after[k - 1], after[-1], *after]))[:3]
        if len(options) == 3:
            found.append(((name not in loop["keeps"], not falls), {"kind": "value", "name": name, "round": k + 1, "right": after[k], "rounds": len(real), "after": after,
                                      "options": sorted(options, key=ast.literal_eval) if number else options, "target": loop["target"], "values": shown(loop)}))
    return [q for _, q in sorted(found, key=lambda f: f[0])]
