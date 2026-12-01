"""
Перенос ответов с таджикской версии сборника на русскую, когда порядок задач в них разный
(так у физики: русская книга сдвинута, а опубликованный «русский ключ» — копия таджикского).

  python -I scripts/align_translation.py --ru ru.json --tg data/questions/ntc_2026_physics_tg.json --out data/questions/ntc_2026_physics_ru.json

ru.json — результат parse_ntc.py по русской книге (ответы в нём неверные и будут заменены).
Алгоритм для каждого раздела (выбор ответа / соответствие / открытые):
  1. «Якоря» — задачи с одинаковым набором чисел в условии и вариантах (уникальным в разделе);
     берём самую длинную монотонную цепочку якорей (порядок задач сохраняется).
  2. Между соседними якорями задачи сопоставляются по позиции, только если их число совпадает с обеих сторон.
  3. Ответ переносится, если порядок вариантов совпадает (проверяется по числам в вариантах); иначе задача пропускается.
Несопоставленные задачи не попадают в результат — лучше меньше задач, чем неверные ответы.
"""
import argparse
import bisect
import json
import re
import sys
from collections import defaultdict

NUM = re.compile(r"\d+(?:[.,]\d+)?")


def sig(q):
    return tuple(sorted(NUM.findall(q["stem"] + " " + json.dumps(q["options"], ensure_ascii=False))))


def opt_digits(q):
    if q["type"] == "SINGLE" and isinstance(q["options"], list):
        return [tuple(NUM.findall(o)) for o in q["options"]]
    if q["type"] == "MATCHING" and isinstance(q["options"], dict):
        return [tuple(NUM.findall(o)) for o in q["options"].get("left", []) + q["options"].get("right", [])]
    return None


def lis(pairs):
    """Самая длинная возрастающая по обоим индексам цепочка пар (i_ru, j_tg)."""
    pairs.sort()
    tails, idx, prev = [], [], [-1] * len(pairs)
    for k, (_, j) in enumerate(pairs):
        p = bisect.bisect_left(tails, j)
        if p == len(tails):
            tails.append(j); idx.append(k)
        else:
            tails[p] = j; idx[p] = k
        prev[k] = idx[p - 1] if p > 0 else -1
    out, k = [], idx[-1] if idx else -1
    while k >= 0:
        out.append(pairs[k]); k = prev[k]
    return out[::-1]


def section_key(q):
    ref = q["sourceRef"].split("·")[-1].strip()  # «SINGLE #12» / «SINGLEb2- #3»
    return ref.split("#")[0].strip()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ru", required=True)
    ap.add_argument("--tg", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    ru = json.load(open(a.ru, encoding="utf-8"))["questions"]
    tg = json.load(open(a.tg, encoding="utf-8"))["questions"]

    by_sec_ru, by_sec_tg = defaultdict(list), defaultdict(list)
    for q in ru:
        by_sec_ru[section_key(q)].append(q)
    for q in tg:
        by_sec_tg[section_key(q)].append(q)

    out, stats = [], defaultdict(int)
    for sec, R in by_sec_ru.items():
        T = by_sec_tg.get(sec, [])
        tsig = defaultdict(list)
        for j, q in enumerate(T):
            tsig[sig(q)].append(j)
        rsig = defaultdict(list)
        for i, q in enumerate(R):
            rsig[sig(q)].append(i)
        anchors = [(i, tsig[s][0]) for s, ii in rsig.items() if len(s) >= 2 and len(ii) == 1 and len(tsig.get(s, [])) == 1 for i in ii]
        chain = lis(anchors)
        matched = dict(chain)
        stats["anchors"] += len(chain)
        # промежутки между якорями
        bounds = [(-1, -1)] + chain + [(len(R), len(T))]
        for (i0, j0), (i1, j1) in zip(bounds, bounds[1:]):
            if i1 - i0 == j1 - j0:
                for k in range(1, i1 - i0):
                    matched[i0 + k] = j0 + k
                stats["by_position"] += i1 - i0 - 1
            else:
                stats["gap_mismatch"] += max(0, i1 - i0 - 1)
        for i, q in enumerate(R):
            j = matched.get(i)
            if j is None:
                stats["unmatched"] += 1
                continue
            t = T[j]
            if t["type"] != q["type"]:
                stats["type_mismatch"] += 1
                continue
            od_r, od_t = opt_digits(q), opt_digits(t)
            if od_r is not None and od_t is not None and any(od_r) and any(od_t) and od_r != od_t:
                stats["option_order_differs"] += 1
                continue
            q = dict(q)
            q["answer"] = t["answer"]
            q["topic"] = t["topic"]  # тема из таджикской версии (классификация там надёжнее)
            q["sourceRef"] = q["sourceRef"] + f" (ответ по таджикской {t['sourceRef'].split('·')[-1].strip()})"
            out.append(q)
            stats["ok"] += 1
    json.dump({"questions": out}, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    sys.stdout.buffer.write((json.dumps(dict(stats), ensure_ascii=False) + f" → {len(out)} из {len(ru)}\n").encode("utf-8"))


if __name__ == "__main__":
    main()
