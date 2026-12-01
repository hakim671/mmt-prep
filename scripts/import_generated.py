"""
Задачи, написанные Claude прямо в рабочей сессии (без API), хранятся компактно в data/generated/<предмет>.json:
  [{"t": "bio.ecology", "a": 1, "tg": {"q": "...", "o": ["..","..","..",".."], "e": "..."}, "ru": {...}}, ...]
  — для одноязычных предметов вместо tg/ru используется ключ языка: "en", "tg" или "ru";
  — "a" — индекс правильного варианта (0–3) или строка с числом для открытых задач ("type": "OPEN", без "o").
Скрипт превращает их в data/questions/gen_session_<предмет>.json (формат импорта).
Все задачи получают source=GENERATED, status=PENDING — учитель проверяет их в «Админ → Проверка».
Запуск: python -I scripts/import_generated.py
"""
import glob
import json
import os
import sys

# Файлы, задачи из которых проверены Claude по запросу владельца (30.11.2026): ответы пересчитаны,
# формулы отрисовываются, тг/рус версии совпадают. Такие задачи сразу одобрены (учитель может поправить в админке).
REVIEWED = {"biology", "chemistry", "english", "geography", "history", "law", "math", "ru_lit", "tajik", "tj_lit",
            "math__b2", "physics__b2", "tajik__b2"}

for path in sorted(glob.glob("data/generated/*.json")):
    # Файлы следующих блоков называются <предмет>__<блок>.json (например, math__b2.json)
    stem = os.path.splitext(os.path.basename(path))[0]
    block = stem.split("__")[1] if "__" in stem else ""
    subject = stem
    items = json.load(open(path, encoding="utf-8"))
    out, counters = [], {}
    for it in items:
        qtype = it.get("type", "SINGLE")
        for lang in ("tg", "ru", "en"):
            v = it.get(lang)
            if not v:
                continue
            counters[(it["t"], lang)] = counters.get((it["t"], lang), 0) + 1
            n = counters[(it["t"], lang)]
            if qtype == "SINGLE":
                assert len(v["o"]) == 4 and isinstance(it["a"], int) and 0 <= it["a"] <= 3, (path, it)
            else:
                assert str(it["a"]).isdigit(), (path, it)
            out.append({
                "topic": it["t"], "type": qtype, "lang": lang, "stem": v["q"],
                "options": v.get("o", []), "answer": it["a"] if qtype == "SINGLE" else str(it["a"]),
                "explanation": v.get("e", ""), "explanationStatus": "APPROVED" if stem in REVIEWED else "DRAFT",
                **({"explanationRu": v["e_ru"]} if v.get("e_ru") else {}),
                "difficulty": it.get("d", 2), "source": "GENERATED",
                "sourceRef": f"claude-session 2026-11 · {block + ' · ' if block else ''}{it['t']} · {lang} #{n}",
                "status": "APPROVED" if stem in REVIEWED else "PENDING",
                **({"reviewNote": "Проверено Claude 30.11.2026 (без учителя)"} if stem in REVIEWED else {}),
            })
    dst = f"data/questions/gen_session_{subject}.json"
    json.dump({"questions": out}, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    sys.stdout.buffer.write(f"{subject}: {len(out)} задач -> {dst}\n".encode("utf-8"))
