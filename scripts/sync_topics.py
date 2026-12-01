"""Русская задача получает тему своей таджикской «двойняшки» с тем же номером (сборники параллельные),
чтобы покрытие тем на обоих языках совпадало. Запуск: python -I scripts/sync_topics.py"""
import json
import os
import sys

PARALLEL = ["math", "chemistry", "biology", "geography", "history", "law"]


def key(q):
    return q["sourceRef"].split("·")[-1].strip()


for subj in PARALLEL:
    ru_path, tg_path = f"data/questions/ntc_2026_{subj}_ru.json", f"data/questions/ntc_2026_{subj}_tg.json"
    if not (os.path.exists(ru_path) and os.path.exists(tg_path)):
        continue
    tg = {key(q): q["topic"] for q in json.load(open(tg_path, encoding="utf-8"))["questions"]}
    data = json.load(open(ru_path, encoding="utf-8"))
    changed = 0
    for q in data["questions"]:
        t = tg.get(key(q))
        if t and t != q["topic"]:
            q["topic"] = t
            q.pop("reviewNote", None)
            changed += 1
    json.dump(data, open(ru_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    sys.stdout.buffer.write(f"{subj}: тема изменена у {changed} из {len(data['questions'])}\n".encode("utf-8"))
