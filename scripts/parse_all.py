"""Разобрать все сборники из data/ntc_raw в data/questions/*.json + public/q/*.png.
Запуск: python -I scripts/parse_all.py"""
import os
import subprocess
import sys

RAW = "data/ntc_raw"
BOOKS = [
    # (файл сборника, файл ключа, предмет, язык)
    ("A1-ALL_Tj", "A1-ALL_Tj_key", "tajik", "tg"),
    ("A2-12_Math_tj", "A2-12_Math_tj_key", "math", "tg"),
    ("A4-15_Physics_tj", "A4-15_Physics_tj_key", "physics", "tg"),
    ("A3-15_Chemistry_tj", "A3-15_Chemistry_tj_key", "chemistry", "tg"),
    ("A2-5_Biology_tj", "A2-5_Biology_tj_key", "biology", "tg"),
    ("A3-2_Geography_tj", "A3-2_Geography_tj_key", "geography", "tg"),
    ("A2-34_History_tj", "A2-34_History_tj_key", "history", "tg"),
    ("A3-4_Law_tj", "A3-4_Law_tj_key", "law", "tg"),
    ("A3-3_TjLiterature_tj", "A3-3_TjLiterature_tj_key", "tj_lit", "tg"),
    ("A3-3_RusLngLiterature_ru", "A3-3_RusLngLiterature_ru_key", "ru_lit", "ru"),
    ("A4-234_En", "A4-234_En_key", "english", "en"),
    # Русские версии (на ntc.tj есть, но не в списке на странице). Ключи у них те же, что у таджикских,
    # и порядок задач совпадает (проверено). Исключение — физика: см. ALIGNED ниже.
    ("A2-12_Math_ru", "A2-12_Math_ru_key", "math", "ru"),
    ("A3-15_Chemistry_ru", "A3-15_Chemistry_ru_key", "chemistry", "ru"),
    ("A2-5_Biology_ru", "A2-5_Biology_tj_key", "biology", "ru"),  # своего ключа нет, порядок совпадает с таджикским
    ("A3-2_Geography_ru", "A3-2_Geography_ru_key", "geography", "ru"),
    ("A2-34_History_ru", "A2-34_History_ru_key", "history", "ru"),
    ("A3-4_Law_ru", "A3-4_Law_ru_key", "law", "ru"),
]

for book, key, subject, lang in BOOKS:
    pdf, kpdf = f"{RAW}/{book}.pdf", f"{RAW}/{key}.pdf"
    if not (os.path.exists(pdf) and os.path.exists(kpdf)):
        print(f"SKIP {subject}: нет {pdf if not os.path.exists(pdf) else kpdf}")
        continue
    subprocess.run([sys.executable, "-I", "scripts/parse_ntc.py", "--pdf", pdf, "--key", kpdf, "--subject", subject,
                    "--lang", lang, "--out", f"data/questions/ntc_2026_{subject}_{lang}.json"], check=False)

# Русская физика: порядок задач сдвинут относительно таджикской, а опубликованный «ключ» — копия таджикского.
# Разбираем книгу, затем переносим ответы с таджикской версии по содержанию (scripts/align_translation.py).
ALIGNED = [("A4-15_Physics_ru", "physics", "ru", "A4-15_Physics_tj_key")]
for book, subject, lang, key in ALIGNED:
    pdf, kpdf = f"{RAW}/{book}.pdf", f"{RAW}/{key}.pdf"
    tg_json = f"data/questions/ntc_2026_{subject}_tg.json"
    if not (os.path.exists(pdf) and os.path.exists(kpdf) and os.path.exists(tg_json)):
        print(f"SKIP {subject}_{lang}")
        continue
    raw = f"data/questions/_raw_{subject}_{lang}.tmp"
    subprocess.run([sys.executable, "-I", "scripts/parse_ntc.py", "--pdf", pdf, "--key", kpdf, "--subject", subject,
                    "--lang", lang, "--out", raw], check=False)
    subprocess.run([sys.executable, "-I", "scripts/align_translation.py", "--ru", raw, "--tg", tg_json,
                    "--out", f"data/questions/ntc_2026_{subject}_{lang}.json"], check=False)
    os.remove(raw)

# Темы русских задач = темы таджикских двойников
subprocess.run([sys.executable, "-I", "scripts/sync_topics.py"], check=False)
