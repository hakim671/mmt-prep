"""
Парсер официальных сборников ММТ «Намунаи саволу масъалаҳои тест» (ntc.tj → Ба довталаб → Тестҳо)
и ключей к ним (keys_2026/*_key.pdf). Результат — JSON для импорта + картинки задач.

  python -I scripts/parse_ntc.py --pdf data/ntc_raw/A2-12_Math_tj.pdf --key data/ntc_raw/A2-12_Math_tj_key.pdf \
      --subject math --lang tg --out data/questions/ntc_2026_math_tg.json

Как это работает:
  * текст и координаты строк берутся через PyMuPDF; задачи режутся по номерам, разделы — по заголовкам;
  * ответ берётся из официального ключа по номеру задачи;
  * если в задаче есть формулы (шрифт Cambria Math и т.п.), рисунок или таблица, задача целиком
    вырезается из PDF в картинку (public/q/<subject>/...png) и показывается ученику как в оригинале,
    а ответ выбирается кнопками A–D / сеткой соответствия / полем ввода;
  * тема определяется по разделу сборника и ключевым словам в условии.

Нужно: pip install pymupdf pillow
"""
import argparse
import json
import os
import re
import sys
import unicodedata

import pymupdf
from PIL import Image

# ───────────────────────── Темы по предметам ─────────────────────────
# sections: [(подстрока заголовка раздела, тема по умолчанию)]
# keywords: [(регэксп по условию в нижнем регистре, тема)] — первое совпадение; применяется ко всем задачам,
#           но тема из keywords принимается только если она входит в allowed раздела (если allowed задан)

S = {}

S["math"] = {
    "sections": [
        ("АМАЛҲО БО АДАД", "math.numbers", None), ("РЕШАҲОИ КВАДРАТӢ", "math.roots", None),
        ("ИФОДАҲОИ РАТСИОНАЛӢ", "math.rational_expr", None), ("ТАСДИҚОТҲОИ АЛГЕБРАВӢ", "math.statements", None),
        ("МУОДИЛА ВА СИСТЕМАИ", "math.equations", None), ("МАСЪАЛАҲОИ МАТНӢ", "math.word_problems", None),
        ("ФОРМУЛАҲО", "math.formulas", None), ("ТАБЛИТСА", "math.tables", None), ("ҶАДВАЛ", "math.tables", None),
        ("НОБАРОБАР", "math.inequalities", None), ("ТРИГОНОМЕТРИЯ", "math.trig", None), ("ФУНКСИЯҲО", "math.functions", None),
        ("ҲОСИЛА", "math.derivative", None), ("ИНТЕГРАЛ", "math.integral", None),
        ("ТАСДИҚОТҲОИ ГЕОМЕТРӢ", "math.geo_statements", None), ("ПЛАНИМЕТРИЯ", "math.planimetry", None),
        ("СТЕРЕОМЕТРИЯ", "math.stereometry", None), ("НИШОНДИҲАНДАГӢ", "math.exponential", None),
        ("ЛОГАРИФМ", "math.log", None), ("ПАЙДАРПАЙИҲО", "math.sequences", None),
        ("МУОДИЛАҲОИ РАТСИОНАЛӢ ВА ИРРАТСИОНАЛӢ", None, None), ("ИФОДАҲОИ АДАДӢ", None, None),
        ("АЛГЕБРА", None, None), ("ГЕОМЕТРИЯ", None, None),
    ],
    "keywords": [
        (r"log|логарифм", "math.log"), (r"интеграл|∫|функсияи ибтидоӣ", "math.integral"),
        (r"ҳосила|f'|f′", "math.derivative"), (r"\b(sin|cos|tg|ctg)\b|тригонометр", "math.trig"),
        (r"прогресси|пайдарпай", "math.sequences"), (r"нобаробар", "math.inequalities"),
        (r"куб|призма|пирамида|силиндр|конус|сфера|кура|параллелепипед|ҳаҷм", "math.stereometry"),
        (r"секунҷа|ромб|трапетсия|давра|параллелограмм|росткунҷа|кунҷ|катет|гипотенуза|медиана|биссектриса|нуқтаҳои", "math.planimetry"),
        (r"функсия|график", "math.functions"), (r"√.*муодила|муодила.*√", "math.irrational_eq"),
        (r"нишондиҳанда", "math.exponential"), (r"муодила|система", "math.equations"),
        (r"√|реша", "math.roots"), (r"фоиз|харид|нарх|суръат|соат", "math.word_problems"),
    ],
    "fallback": "math.numbers",
}

S["tajik"] = {
    "sections": [("ФОНЕТИКА", None, None), ("ЛЕКСИКА", None, None), ("МОРФОЛОГИЯ", None, None), ("ГРАММАТИКА", None, None), ("СИНТАКСИС", None, None)],
    "first_line": True,
    "strip": r"сенуқта",
    "keywords": [
        (r"имло|дуруст навишта|нодуруст навишта|бо хатогӣ", "tajik.spelling"),
        (r"ибораҳои рехта|фразеолог|ибораи рехта|зарбулмасал|мақол", "tajik.phraseology"),
        (r"синоним|антоним|омоним|зидмаъно|ҳаммаъно|шаклан|маънои|луғат|иқтибосӣ|архаизм|неологизм|лексик|сакта", "tajik.lexicon"),
        (r"садонок|ҳамсадо|ҳиҷо|задаи|фонетик|овоз|талаффуз|ҳарф", "tajik.phonetics"),
        (r"аломат|вергул|тире|китобат|пунктуатс", "tajik.punctuation"),
        (r"ҷумлаи мураккаб|ҷумлаҳои мураккаб|тобеъ|пайвасти|ҷумлаи пайрав|ҷумлаҳои содаи", "tajik.syntax_complex"),
        (r"мубтадо|хабар|пуркунанда|муайянкунанда|аъзои|аъзоҳои|аъзоёни|ҳоли |чида|ибора созед|ҷумлаи сода|нутқи айнан|синтакс|ситакс|мураккаби пайваст", "tajik.syntax_simple"),
        (r"пасванд|пешванд|калимасоз|морфем|решаи калима|таркиби калима|асос", "tajik.wordform"),
        (r"сифати феълӣ|феъли ҳол|масдар", "tajik.participle"),
        (r"шумора|нумератив", "tajik.numeral"), (r"ҷонишин", "tajik.pronoun"), (r"зарф", "tajik.adverb"),
        (r"пешоянд|пасоянд|пайвандак|ҳиссача|нидо|бандак", "tajik.auxiliary"), (r"феъл", "tajik.verb"),
        (r"сифат", "tajik.adjective"), (r"исм", "tajik.noun"), (r"матн|услуб|байт|мисра", "tajik.text"),
    ],
    "fallback": "tajik.text",
}

S["physics"] = {
    "sections": [
        ("МЕХАНИКА", "physics.dynamics", ["physics.kinematics", "physics.dynamics", "physics.conservation", "physics.statics", "physics.oscillations"]),
        ("МОЛЕКУЛАВӢ", "physics.molecular", ["physics.molecular", "physics.thermo"]),
        ("ТЕРМОДИНАМИКА", "physics.thermo", ["physics.molecular", "physics.thermo"]),
        ("ЭЛЕКТРОДИНАМИКА", "physics.dc", ["physics.electrostatics", "physics.dc", "physics.magnetism", "physics.em_waves"]),
        ("ОПТИКА", "physics.optics", ["physics.optics", "physics.quantum"]),
        ("АТОМ", "physics.nuclear", ["physics.quantum", "physics.nuclear"]),
    ],
    "keywords": [
        (r"ядро|радиоактив|изотоп|нуклон|протон|нейтрон|α-|β-|γ-|нимпош|захираи энергияи пайваст|реаксияи ядро|атом", "physics.nuclear"),
        (r"фотон|фотоэффект|квант|планк|нисбият|постулат", "physics.quantum"),
        (r"линза|оина|нурҳо|шикасти рӯшноӣ|инъикос|оптик|интерференс|дифраксия|панҷара|рӯшноӣ|тасвир", "physics.optics"),
        (r"контур|конденсатор.*индуктив|лаппиши электромагн|мавҷи электромагн|трансформатор|ҷараёни тағйирёбанда", "physics.em_waves"),
        (r"магнит|индуксия|ампер|лоренс|ғалтак|индуктив", "physics.magnetism"),
        (r"муқовимат|ҷараён|шиддат|ом|ватт|ампермет|вольтмет|занҷир|элемент|э\.қ\.ҳ", "physics.dc"),
        (r"заряд|кулон|майдони электр|потенсиал|конденсатор|электростат|иқтидор", "physics.electrostatics"),
        (r"газ|молекул|моль|авогадро|изотерм|изобар|изохор|рутубат|буғ", "physics.molecular"),
        (r"гармӣ|ҳарорат|термодинамик|кпд|самаранок|муҳаррик|гудохт|бухор", "physics.thermo"),
        (r"лаппиш|раққоса|пружина.*давр|мавҷ|овоз|басомад|давраи", "physics.oscillations"),
        (r"фишор|архимед|моеъ|момент|фишанг|мувозинат|гидрост", "physics.statics"),
        (r"импулс|энергия|кор|тавоноӣ|бақо|зарба", "physics.conservation"),
        (r"қувва|нютон|масса|соиш|ҷозиба|вазн|шитоб.*қувва|кашиш", "physics.dynamics"),
        (r"суръат|шитоб|роҳ|масофа|ҷойивазкунӣ|ҳаракат|давр", "physics.kinematics"),
    ],
    "fallback": "physics.dynamics",
}

S["chemistry"] = {
    "sections": [
        ("МАФҲУМ ВА ҚОНУНҲОИ АСОСИИ", "chem.basics", ["chem.basics", "chem.classes", "chem.reactions", "chem.redox", "chem.calc"]),
        ("ҚОНУНИ ДАВРӢ", "chem.atom", ["chem.atom", "chem.bond"]),
        ("МАҲЛУЛҲО", "chem.solutions", ["chem.solutions", "chem.electrolytes", "chem.reactions", "chem.redox", "chem.calc"]),
        ("ХИМИЯИ ЭЛЕМЕНТҲО", "chem.metals", ["chem.nonmetals", "chem.metals", "chem.classes", "chem.redox"]),
        ("ХИМИЯИ ОРГАНИКӢ", "chem.hydrocarbons", ["chem.hydrocarbons", "chem.oxygen_org", "chem.carbohydrates", "chem.nitrogen_org", "chem.polymers"]),
    ],
    "keywords": [
        (r"полимер|полиэтилен|каучук|пластмасса|нах", "chem.polymers"),
        (r"аминокислот|амин|сафеда|пептид|нитро|анилин", "chem.nitrogen_org"),
        (r"глюкоза|фруктоза|сахароза|крахмал|селлюлоза|карбогидрат", "chem.carbohydrates"),
        (r"спирт|фенол|алдегид|кетон|кислотаи карбон|эфир|равған|сирко|глитсерин|-он\b|-ол\b|он\)|ол\)", "chem.oxygen_org"),
        (r"алкан|алкен|алкин|арен|бензол|метан|этан|этилен|ацетилен|пропан|бутан|карбогидроген|изомер|гомолог", "chem.hydrocarbons"),
        (r"электролиз|оксидшав|барқароршав|оксидкунанда|барқароркунанда|дараҷаи оксидшав", "chem.redox"),
        (r"диссотсиатс|ион|электролит|ph|гидролиз", "chem.electrolytes"),
        (r"маҳлул|консентратс|ҳалшаванд|ҳиссаи массавии модда дар маҳлул", "chem.solutions"),
        (r"суръати реаксия|мувозинат|катализатор|экзотерм|эндотерм|гармии реаксия", "chem.reactions"),
        (r"банд|ковалент|ионӣ|металлӣ|гибрид|панҷара|электроманфӣ", "chem.bond"),
        (r"электрон|протон|нейтрон|изотоп|давр|гурӯҳ|сохти атом|орбитал|қабат|рақами тартибӣ", "chem.atom"),
        (r"натрий|калий|калсий|магний|алюмин|оҳан|мис|руҳ|металл|хром|литий", "chem.metals"),
        (r"галоген|хлор|фтор|бром|йод|оксиген|сулфур|нитроген|фосфор|карбон|силитсий|аммиак|азот", "chem.nonmetals"),
        (r"оксид|кислота|асос|намак|амфотер", "chem.classes"),
        (r"моль|масса|ҳаҷм|авогадро|ҳисоб", "chem.calc"),
    ],
    "fallback": "chem.basics",
}

S["biology"] = {
    "sections": [
        ("БИОЛОГИЯИ УМУМӢ", "bio.cell", ["bio.cell", "bio.metabolism", "bio.reproduction", "bio.genetics", "bio.variation", "bio.evolution", "bio.ecology", "bio.microbes"]),
        ("БОТАНИКА", "bio.plants", ["bio.plants", "bio.fungi", "bio.microbes"]),
        ("ЗООЛОГИЯ", "bio.invertebrates", ["bio.invertebrates", "bio.vertebrates"]),
        ("АНАТОМИЯ", "bio.human_blood", ["bio.human_support", "bio.human_blood", "bio.human_resp_dig", "bio.human_excretion", "bio.human_nervous", "bio.human_endocrine"]),
    ],
    "keywords": [
        (r"генотип|фенотип|аллел|ген\b|генҳо|мендел|дурага|гетерозигот|гомозигот|доминант|рецессив|наслдиҳ|хромосомаи ҷинс", "bio.genetics"),
        (r"мутатс|тағйирпазир|селексия|зот|навъ|модификатс", "bio.variation"),
        (r"эволютс|дарвин|интихоби табиӣ|ароморфоз|идиоадаптатс|намуд|популятс|антропоген", "bio.evolution"),
        (r"экосистем|биосфер|занҷири ғизо|продусент|консумент|редусент|омилҳои|биогеоценоз|экология", "bio.ecology"),
        (r"митоз|мейоз|гамета|бордоршав|онтогенез|ҷанин|афзоиш", "bio.reproduction"),
        (r"фотосинтез|нафаскашии ҳуҷайра|атф|гликолиз|мубодила|ферментҳо|синтези сафеда|транскрипс|трансляц", "bio.metabolism"),
        (r"вирус|бактерия|прокариот", "bio.microbes"),
        (r"занбӯруғ|гулсанг|замбурӯғ", "bio.fungi"),
        (r"ҳуҷайра|органоид|митохондр|рибосома|ядро|мембрана|хлоропласт|днк|рнк|нуклеотид", "bio.cell"),
        (r"устухон|мушак|скелет|буғум", "bio.human_support"),
        (r"хун|дил|раг|лимфа|эритросит|лейкосит|иммун|гардиш", "bio.human_blood"),
        (r"шуш|нафас|ҳозима|меъда|рӯда|ҷигар|дандон|ғизо|витамин", "bio.human_resp_dig"),
        (r"гурда|пешоб|пӯст|ихроҷ|арақ", "bio.human_excretion"),
        (r"асаб|майна|рефлекс|чашм|гӯш|ҳис|нейрон", "bio.human_nervous"),
        (r"гормон|ғадуд|инсулин|тухмдон|тухмак|ҳомиладор", "bio.human_endocrine"),
        (r"моҳӣ|паранда|ширхӯр|хазанда|обхокӣ|хордадор|мӯҳрадор", "bio.vertebrates"),
        (r"ҳашарот|кирм|моллюск|буғумпо|тортанак|содатарин|ковокшикам|харчанг", "bio.invertebrates"),
        (r"барг|реша|поя|гул|мева|тухм|растан|алаф|дарахт|сӯзанбарг|гулдор|алг|мох|сарахс", "bio.plants"),
    ],
    "fallback": "bio.cell",
}

S["geography"] = {
    "sections": [],
    "keywords": [
        (r"тоҷикистон|душанбе|хатлон|суғд|бадахшон|вилоят|помир|вахш|зарафшон|норак|роғун|сарез|искандаркӯл|исфара|кӯлоб|хуҷанд", "geo.tj_nature"),
        (r"харита|миқёс|арзи ҷуғрофӣ|тӯли ҷуғрофӣ|координат|меридиан|параллел|азимут|горизонтал", "geo.maps"),
        (r"сайёра|офтоб|моҳ|меҳвар|гардиши замин|минтақаи вақт|фасл|рӯзи баробар|тропик", "geo.earth"),
        (r"атмосфера|иқлим|шамол|боришот|ҳарорат|фишори атмосфер|сиклон|муссон|пассат|ҳаво", "geo.atmosphere"),
        (r"уқёнус|баҳр|дарё|кӯл|пирях|гидросфер|ҷараёни|халиҷ|гулӯгоҳ|об", "geo.hydrosphere"),
        (r"кӯҳ|вулқон|релйеф|литосфер|заминҷунбӣ|пастхамӣ|баландӣ|кони|маъдан|ҷинсҳои кӯҳӣ|плато|ҳамворӣ", "geo.lithosphere"),
        (r"минтақаи табиӣ|тундра|тайга|бешаҳо|саванна|биёбон|хок|наботот|ҳайвонот", "geo.biosphere"),
        (r"аҳолӣ|шаҳр|урбаниз|муҳоҷират|миллат|дин|забон|таваллуд|зичии", "geo.population"),
        (r"саноат|хоҷагӣ|кишоварзӣ|нақлиёт|содирот|ВМД|иқтисод|энергетик|истеҳсол|ҳосил", "geo.economy"),
        (r"африка|осиё|аврупо|амрико|австралия|антарктида|давлат|пойтахт|қитъа|ҷумҳурӣ", "geo.continents"),
    ],
    "fallback": "geo.continents",
}

S["history"] = {
    "sections": [],
    "keywords": [
        (r"истиқлол|сулҳ|ҷанги шаҳрвандӣ|1991|1992|1997|эмомалӣ|соҳибистиқлол|қонуни асосӣ|сарвари давлат", "hist.independence"),
        (r"шӯравӣ|ссср|1917|1924|1929|ҷанги бузурги ватанӣ|колхоз|болшевик|босмачи|индустрикунонӣ|коллективон", "hist.soviet"),
        (r"русия|ҳамроҳшавӣ|мустамлика|ҷадид|аҳмади дониш|генерал-губернатор|туркистон", "hist.russian"),
        (r"манғит|аштархон|шайбон|аморати бухоро|қӯқанд|хива|хонигарӣ|амир", "hist.khanates"),
        (r"муғул|чингиз|темур|темуриён|улуғбек|ҳирот|бобур", "hist.mongols"),
        (r"ғазнав|қарахон|салҷуқ|хоразмшоҳ|маҳмуд", "hist.turkic"),
        (r"сомон|исмоил|тоҳир|саффор|наср|рӯдакӣ|бухоро", "hist.samanids"),
        (r"араб|хилофат|қутайба|муқаннаъ|ислом|аббосиён|умавиён", "hist.arabs"),
        (r"сосон|ҳайтол|суғд|деваштич|панҷакент|турк хоқон|мазда", "hist.sasanids"),
        (r"кушон|канишка|юнону бохтар|ашкон|парфия|селевк", "hist.kushans"),
        (r"ҳахоманиш|куруш|доро|искандар|спитамен|хшаёршо", "hist.achaemenids"),
        (r"ориё|авесто|пешдодиён|каёниён|бохтар|ибтидоӣ|сарм|сак", "hist.ancient"),
        (r"ҷанги якуми ҷаҳон|ҷанги дуюми ҷаҳон|инқилоби фаронса|наполеон|сазмони милал|ғарб|иёлоти муттаҳида|асри xviii|асри xix|асри xx|индустриал", "hist.world_modern"),
        (r"миср|бобил|юнон|рим|фиръавн|ҳинд|чин|асрҳои миёна|салиб|феодал|юстиниан|византия", "hist.world_ancient"),
    ],
    "fallback": "hist.world_ancient",
}

S["law"] = {
    "sections": [],
    "keywords": [
        (r"ҷиноят|ҷазо|ҳабс|кодекси ҷиноятӣ|ҷинояткор|қасдан|маҳрум кардан аз озодӣ", "law.criminal"),
        (r"маъмурӣ|ҷарима|ҳуқуқвайронкунии маъмурӣ", "law.admin"),
        (r"меҳнат|корфармо|коргар|рухсатӣ|шартномаи меҳнатӣ|музди меҳнат|рӯзи корӣ", "law.labour"),
        (r"оила|никоҳ|талоқ|алимент|фарзандхонд|волидайн|ҳамсар", "law.family"),
        (r"моликият|шартнома|мерос|гражданӣ|қарз|хариду фурӯш|шахси ҳуқуқӣ|қобилияти амал", "law.civil"),
        (r"байналмилал|созмони милали муттаҳид|сммт|аҳднома|конвенсия|дипломат", "law.international"),
        (r"президент|маҷлиси олӣ|маҷлиси намояндагон|маҷлиси миллӣ|ҳукумат|суд|прокурор|вазорат|ҳокимияти иҷроия", "law.state_bodies"),
        (r"конститутсия|сохтори конститутсионӣ|раъйпурсӣ|рамзҳои давлатӣ|парчам|нишон|суруди миллӣ", "law.constitution"),
        (r"ҳуқуқ ва озодиҳо|шаҳрвандӣ|кӯдак|инсон|зӯроварӣ", "law.rights"),
    ],
    "fallback": "law.theory",
}

S["tj_lit"] = {
    "sections": [],
    "keywords": [
        (r"лоиқ|бозор собир|гулрухсор|мӯъмин қаноат|ҳақназар|муосир|убайд раҷаб|аскар ҳаким|сорбон", "tjlit.modern"),
        (r"айнӣ|лоҳутӣ|турсунзода|улуғзода|ҷалол икромӣ|раҳим ҷалил|миршакар|пайрав|фотеҳ ниёзӣ|ҳабибуллоҳ|ҳамроҳ|хуршед|сотим", "tjlit.c20"),
        (r"бедил|дониш|аҳмади дониш|савдо|шоҳин|ҳайрат|асирӣ|соиб|калими|мушфиқӣ|вазеҳ", "tjlit.c16_19"),
        (r"ҷомӣ|восифӣ|навоӣ|камолиддин биноӣ|ҳилолӣ|ҳусайн", "tjlit.c15"),
        (r"саъдӣ|румӣ|ҳофиз|камол|хусрави деҳлавӣ|ҳумом|убайди зоконӣ|аттор|ибни ямин|гулистон|бӯстон|маснавӣ", "tjlit.c13_14"),
        (r"хайём|носири хусрав|унсурӣ|фаррухӣ|манучеҳрӣ|байҳақӣ|кайковус|қобуснома|санойӣ|анварӣ|низомӣ|сафарнома", "tjlit.c11_12"),
        (r"рӯдакӣ|фирдавсӣ|шоҳнома|дақиқӣ|шаҳиди балхӣ|рустам|суҳроб|сиёвуш|кова", "tjlit.c9_10"),
        (r"афсона|достони халқӣ|фолклор|рубоии халқӣ|зарбулмасал|чистон|суруд", "tjlit.folk"),
        (r"жанр|қофия|радиф|вазн|аруз|ташбеҳ|истиора|тазод|муболиға|ғазал|рубоӣ|қасида|маснавӣ|санъат|байт|мисраъ", "tjlit.theory"),
    ],
    "fallback": "tjlit.theory",
}

S["ru_lit"] = {
    "sections": [],
    "keywords": [
        (r"пушкин|лермонтов|гоголь|тургенев|толстой|достоевск|чехов|островск|некрасов|грибоедов|гончаров|салтыков|тютчев|фет|крылов", "rulit.lit19"),
        (r"горьк|блок|есенин|маяковск|булгаков|шолохов|ахматов|цветаев|пастернак|твардовск|солженицын|распутин|шукшин|бунин|куприн|платонов", "rulit.lit20"),
        (r"жанр|рифм|размер|эпитет|метафор|олицетвор|литературн|роман|повесть|поэм|композиц|сюжет|герой", "rulit.theory"),
        (r"запят|тире|двоеточ|знак препинан|кавычк|пунктуац", "rulit.punctuation"),
        (r"сложноподчин|сложносочин|бессоюз|подлежащ|сказуем|дополнен|обстоятельств|определени|предложени|словосочетан|синтакс", "rulit.syntax"),
        (r"пишется|правописан|буква|слитно|раздельно|дефис|не с|нн|орфограф|приставк.*з|ь", "rulit.spelling"),
        (r"ударени|звук|фонетик|произнош", "rulit.phonetics"),
        (r"корень|приставк|суффикс|окончани|морфем|словообразов", "rulit.morphemics"),
        (r"синоним|антоним|омоним|фразеолог|лексическ|значени", "rulit.lexicon"),
        (r"стил|речев|норм", "rulit.style"),
        (r"существительн|прилагательн|глагол|причаст|деепричаст|наречи|местоимени|числительн|предлог|союз|частиц|част[ьи] речи|падеж|склонен|спряжен", "rulit.morphology"),
    ],
    "fallback": "rulit.morphology",
}

S["english"] = {
    "sections": [],
    "keywords": [
        (r"read the text|text|according to|passage", "en.reading"),
        (r"dialogue|replies|reply|answer the question|say|respond", "en.dialogue"),
        (r"passive|was built|were|is made", "en.passive"),
        (r"\bif\b|wish", "en.conditionals"),
        (r"said|told|asked|reported", "en.reported"),
        (r"\b(can|could|must|may|might|should|have to|need)\b", "en.modals"),
        (r"\b(a|an|the)\b.*article|article", "en.nouns_articles"),
        (r"preposition|\b(in|on|at|for|of|with|by|up|off)\b\s*(\.\.\.|_)", "en.prepositions"),
        (r"comparative|superlative|than|most|-er|pronoun|adjective|adverb", "en.pron_adj"),
        (r"synonym|antonym|meaning|word|means|suffix|prefix", "en.vocabulary"),
        (r"tense|has|have|had|will|been|doing|did|does|ing\b", "en.tenses"),
    ],
    "fallback": "en.vocabulary",
}

# ───────────────────────── Русские версии сборников ─────────────────────────
S_RU = {}

S_RU["math"] = {
    "sections": [
        ("ДЕЙСТВИЯ С РАЦИОНАЛЬНЫМИ", "math.numbers", None), ("КВАДРАТНЫЕ КОРНИ", "math.roots", None),
        ("РАЦИОНАЛЬНЫЕ ВЫРАЖЕНИЯ", "math.rational_expr", None), ("АЛГЕБРАИЧЕСКИЕ УТВЕРЖДЕНИЯ", "math.statements", None),
        ("РАЦИОНАЛЬНЫЕ УРАВНЕНИЯ И СИСТЕМЫ", "math.equations", None), ("ТЕКСТОВЫЕ ЗАДАЧИ", "math.word_problems", None),
        ("ПРИМЕНЕНИЕ ФОРМУЛ", "math.formulas", None), ("ТАБЛИЦЫ И ДИАГРАММЫ", "math.tables", None),
        ("НЕРАВЕНСТВА", "math.inequalities", None), ("ТРИГОНОМЕТРИЯ", "math.trig", None), ("ФУНКЦИИ", "math.functions", None),
        ("ПРОИЗВОДНАЯ", "math.derivative", None), ("ИНТЕГРАЛ", "math.integral", None),
        ("ГЕОМЕТРИЧЕСКИЕ УТВЕРЖДЕНИЯ", "math.geo_statements", None), ("ПЛАНИМЕТРИЯ", "math.planimetry", None),
        ("СТЕРЕОМЕТРИЯ", "math.stereometry", None), ("ПОКАЗАТЕЛЬНЫЕ", "math.exponential", None),
        ("ЛОГАРИФМИЧЕСКИЕ", "math.log", None), ("ПОСЛЕДОВАТЕЛЬНОСТИ", "math.sequences", None),
        ("РАЦИОНАЛЬНЫЕ И ИРРАЦИОНАЛЬНЫЕ УРАВНЕНИЯ", None, None), ("ЧИСЛОВЫЕ ВЫРАЖЕНИЯ", None, None),
        ("АЛГЕБРА", None, None), ("ГЕОМЕТРИЯ", None, None),
    ],
    "keywords": [
        (r"log|логарифм", "math.log"), (r"интеграл|∫|первообразн", "math.integral"),
        (r"производн|f'|f′|касательн", "math.derivative"), (r"\b(sin|cos|tg|ctg)\b|тригонометр", "math.trig"),
        (r"прогресси|последовательн", "math.sequences"), (r"неравенств", "math.inequalities"),
        (r"куб|призм|пирамид|цилиндр|конус|сфер|шар|параллелепипед|объ[её]м", "math.stereometry"),
        (r"треугольн|ромб|трапеци|окружн|параллелограмм|прямоугольн|угол|угла|катет|гипотенуз|медиан|биссектрис|точк", "math.planimetry"),
        (r"функци|график", "math.functions"), (r"√.*уравнени|уравнени.*√", "math.irrational_eq"),
        (r"показательн", "math.exponential"), (r"уравнени|систем", "math.equations"),
        (r"√|корен|корн", "math.roots"), (r"процент|купил|цен|скорост|час", "math.word_problems"),
    ],
    "fallback": "math.numbers",
}

S_RU["physics"] = {
    "sections": [
        ("МЕХАНИКА", "physics.dynamics", ["physics.kinematics", "physics.dynamics", "physics.conservation", "physics.statics", "physics.oscillations"]),
        ("МОЛЕКУЛЯРНАЯ", "physics.molecular", ["physics.molecular", "physics.thermo"]),
        ("ТЕРМОДИНАМИКА", "physics.thermo", ["physics.molecular", "physics.thermo"]),
        ("ЭЛЕКТРОДИНАМИКА", "physics.dc", ["physics.electrostatics", "physics.dc", "physics.magnetism", "physics.em_waves"]),
        ("ОПТИКА", "physics.optics", ["physics.optics", "physics.quantum"]),
        ("АТОМ", "physics.nuclear", ["physics.quantum", "physics.nuclear"]),
    ],
    "keywords": [
        (r"ядр|радиоактив|изотоп|нуклон|протон|нейтрон|α-|β-|γ-|период полураспада|энергия связи|атом", "physics.nuclear"),
        (r"фотон|фотоэффект|квант|планк|относительност|постулат", "physics.quantum"),
        (r"линз|зеркал|луч|преломлени|отражени|оптич|интерференц|дифракц|решетк|решётк|свет|изображени", "physics.optics"),
        (r"контур|электромагнитн|трансформатор|переменн", "physics.em_waves"),
        (r"магнит|индукц|ампер|лоренц|катушк|индуктивн", "physics.magnetism"),
        (r"сопротивлени|ток|напряжени|ом\b|ватт|амперметр|вольтметр|цеп|э\.д\.с|эдс", "physics.dc"),
        (r"заряд|кулон|электрическ.*пол|потенциал|конденсатор|электростат|ёмкост|емкост", "physics.electrostatics"),
        (r"газ|молекул|моль|авогадро|изотерм|изобар|изохор|влажност|пар", "physics.molecular"),
        (r"теплот|температур|термодинамик|кпд|двигател|плавлени|испарени|нагрев", "physics.thermo"),
        (r"колебани|маятник|пружин.*период|волн|звук|частот|период", "physics.oscillations"),
        (r"давлени|архимед|жидкост|момент|рычаг|равновеси|гидростат", "physics.statics"),
        (r"импульс|энерги|работ|мощност|сохранени|удар", "physics.conservation"),
        (r"сил|ньютон|масс|трени|тяготени|вес|натяжени", "physics.dynamics"),
        (r"скорост|ускорени|путь|расстояни|перемещени|движени", "physics.kinematics"),
    ],
    "fallback": "physics.dynamics",
}

S_RU["chemistry"] = {
    "sections": [
        ("ОСНОВНЫЕ ПОНЯТИЯ", "chem.basics", ["chem.basics", "chem.classes", "chem.reactions", "chem.redox", "chem.calc"]),
        ("ПЕРИОДИЧЕСКИЙ ЗАКОН", "chem.atom", ["chem.atom", "chem.bond"]),
        ("РАСТВОРЫ", "chem.solutions", ["chem.solutions", "chem.electrolytes", "chem.reactions", "chem.redox", "chem.calc"]),
        ("ХИМИЯ ЭЛЕМЕНТОВ", "chem.metals", ["chem.nonmetals", "chem.metals", "chem.classes", "chem.redox"]),
        ("ОРГАНИЧЕСКАЯ", "chem.hydrocarbons", ["chem.hydrocarbons", "chem.oxygen_org", "chem.carbohydrates", "chem.nitrogen_org", "chem.polymers"]),
    ],
    "keywords": [
        (r"полимер|полиэтилен|каучук|пластмасс|волокн", "chem.polymers"),
        (r"аминокислот|амин|бел[ок]|пептид|нитро|анилин", "chem.nitrogen_org"),
        (r"глюкоз|фруктоз|сахароз|крахмал|целлюлоз|углевод", "chem.carbohydrates"),
        (r"спирт|фенол|альдегид|кетон|карбоновы|эфир|жир|уксус|глицерин", "chem.oxygen_org"),
        (r"алкан|алкен|алкин|арен|бензол|метан|этан|этилен|ацетилен|пропан|бутан|углеводород|изомер|гомолог", "chem.hydrocarbons"),
        (r"электролиз|окислени|восстановлени|окислител|восстановител|степень окислени", "chem.redox"),
        (r"диссоциац|ион|электролит|ph|гидролиз", "chem.electrolytes"),
        (r"раствор|концентрац|растворимост|массовая доля растворен", "chem.solutions"),
        (r"скорость реакци|равновеси|катализатор|экзотерм|эндотерм|тепловой эффект", "chem.reactions"),
        (r"связ|ковалентн|ионн|металлическ|гибридизац|решетк|решётк|электроотрицательн", "chem.bond"),
        (r"электрон|протон|нейтрон|изотоп|период|групп|строение атома|орбитал|уровн|порядковый номер", "chem.atom"),
        (r"натри|кали|кальци|магни|алюмини|желез|мед|цинк|металл|хром|лити", "chem.metals"),
        (r"галоген|хлор|фтор|бром|йод|кислород|сер[аы]|азот|фосфор|углерод|кремни|аммиак", "chem.nonmetals"),
        (r"оксид|кислот|основани|сол[ьи]|амфотерн", "chem.classes"),
        (r"моль|масс|объ[её]м|авогадро|вычисл|рассчита", "chem.calc"),
    ],
    "fallback": "chem.basics",
}

S_RU["biology"] = {
    "sections": [
        ("ОБЩАЯ БИОЛОГИЯ", "bio.cell", ["bio.cell", "bio.metabolism", "bio.reproduction", "bio.genetics", "bio.variation", "bio.evolution", "bio.ecology", "bio.microbes"]),
        ("БОТАНИКА", "bio.plants", ["bio.plants", "bio.fungi", "bio.microbes"]),
        ("ЗООЛОГИЯ", "bio.invertebrates", ["bio.invertebrates", "bio.vertebrates"]),
        ("АНАТОМИЯ", "bio.human_blood", ["bio.human_support", "bio.human_blood", "bio.human_resp_dig", "bio.human_excretion", "bio.human_nervous", "bio.human_endocrine"]),
    ],
    "keywords": [
        (r"генотип|фенотип|аллел|\bген|мендел|гибрид|гетерозигот|гомозигот|доминант|рецессив|наследова|сцеплен", "bio.genetics"),
        (r"мутац|изменчивост|селекц|порода|сорт|модификац", "bio.variation"),
        (r"эволюц|дарвин|естественный отбор|ароморфоз|идиоадаптац|вид\b|популяц|антропоген", "bio.evolution"),
        (r"экосистем|биосфер|цеп[ьи] питания|продуцент|консумент|редуцент|фактор|биогеоценоз|эколог", "bio.ecology"),
        (r"митоз|мейоз|гамет|оплодотворени|онтогенез|зародыш|размножени", "bio.reproduction"),
        (r"фотосинтез|клеточное дыхание|атф|гликолиз|обмен|фермент|биосинтез белка|транскрипц|трансляц", "bio.metabolism"),
        (r"вирус|бактери|прокариот", "bio.microbes"),
        (r"гриб|лишайник", "bio.fungi"),
        (r"клетк|органоид|митохондри|рибосом|ядр|мембран|хлоропласт|днк|рнк|нуклеотид", "bio.cell"),
        (r"кост|мышц|скелет|сустав", "bio.human_support"),
        (r"кров|сердц|сосуд|лимф|эритроцит|лейкоцит|иммун|кровообращени", "bio.human_blood"),
        (r"л[её]гк|дыхани|пищеварени|желуд|кишечн|печен|зуб|питани|витамин", "bio.human_resp_dig"),
        (r"почк|моч|кож|выделени|пот", "bio.human_excretion"),
        (r"нервн|мозг|рефлекс|глаз|ух[оа]|анализатор|нейрон", "bio.human_nervous"),
        (r"гормон|желез|инсулин|яичник|семенник|беременн", "bio.human_endocrine"),
        (r"рыб|птиц|млекопитающ|пресмыкающ|земноводн|хордов|позвоночн", "bio.vertebrates"),
        (r"насеком|черв|моллюск|членистоног|паук|простейш|кишечнополост|рак", "bio.invertebrates"),
        (r"лист|корен|стебел|цвет|плод|семен|растени|дерев|хвойн|покрытосеменн|водоросл|мох|папоротник", "bio.plants"),
    ],
    "fallback": "bio.cell",
}

S_RU["geography"] = {
    "sections": [],
    "keywords": [
        (r"таджикистан|душанбе|хатлон|согд|бадахшан|памир|вахш|зеравшан|нурек|рогун|сарез|искандеркуль|куляб|худжанд", "geo.tj_nature"),
        (r"карт|масштаб|географическ.*широт|долгот|координат|меридиан|параллел|азимут|горизонтал", "geo.maps"),
        (r"планет|солнц|лун|ос[ьи] земли|вращени|часовой пояс|времена года|равноденстви|тропик", "geo.earth"),
        (r"атмосфер|климат|ветер|осадк|температур|давлени|циклон|муссон|пассат|погод", "geo.atmosphere"),
        (r"океан|мор[еяю]|рек[аи]|озер|ледник|гидросфер|течени|залив|пролив|вод", "geo.hydrosphere"),
        (r"гор[аыу]|вулкан|рельеф|литосфер|землетрясени|впадин|высот|месторождени|руд|горных пород|плато|равнин", "geo.lithosphere"),
        (r"природн.*зон|тундр|тайг|лес|саванн|пустын|почв|растительн|животн", "geo.biosphere"),
        (r"населени|город|урбанизац|миграц|народ|религи|язык|рождаемост|плотност", "geo.population"),
        (r"промышленност|хозяйств|сельск|транспорт|экспорт|ввп|экономик|энергетик|производств|урожа", "geo.economy"),
        (r"африк|ази[яи]|европ|америк|австрали|антарктид|государств|столиц|материк|республик", "geo.continents"),
    ],
    "fallback": "geo.continents",
}

S_RU["history"] = {
    "sections": [],
    "keywords": [
        (r"независимост|национальн.*примирени|гражданск.*войн|1991|1992|1997|эмомали|конституци", "hist.independence"),
        (r"советск|ссср|1917|1924|1929|великой отечественной|колхоз|большевик|басмач|индустриализац|коллективизац", "hist.soviet"),
        (r"росси|присоединени|колони|джадид|ахмад дониш|генерал-губернатор|туркестан", "hist.russian"),
        (r"мангыт|аштархан|шейбан|бухарск.*эмират|коканд|хив|ханств|эмир", "hist.khanates"),
        (r"монгол|чингиз|тимур|улугбек|герат|бабур", "hist.mongols"),
        (r"газнев|караханид|сельджук|хорезмшах|махмуд", "hist.turkic"),
        (r"саманид|исмаил|тахирид|саффарид|наср|рудаки|бухар", "hist.samanids"),
        (r"араб|халифат|кутейб|муканн|ислам|аббасид|омейяд", "hist.arabs"),
        (r"сасанид|эфталит|согд|деваштич|пенджикент|тюркск.*каганат|маздак", "hist.sasanids"),
        (r"кушан|канишк|греко-бактри|парфи|селевк", "hist.kushans"),
        (r"ахеменид|кир\b|дари|александр|спитамен|ксеркс", "hist.achaemenids"),
        (r"арийц|арии|авест|пешдадид|кейанид|бактри|первобытн|сармат|сак", "hist.ancient"),
        (r"первой мировой|второй мировой|французск.*революц|наполеон|оон|сша|xviii|xix|xx|индустриальн", "hist.world_modern"),
        (r"егип|вавилон|греци|рим|фараон|инди|кита|средн.*век|крестов|феодал|юстиниан|византи", "hist.world_ancient"),
    ],
    "fallback": "hist.world_ancient",
}

S_RU["law"] = {
    "sections": [],
    "keywords": [
        (r"преступлен|наказани|уголовн|умышлен|лишени.*свобод", "law.criminal"),
        (r"административн|штраф", "law.admin"),
        (r"труд|работодател|работник|отпуск|трудов.*договор|заработн|рабоч.*врем", "law.labour"),
        (r"семь|брак|развод|алимент|усыновлени|родител|супруг", "law.family"),
        (r"собственност|договор|наследств|гражданск|займ|купли-продаж|юридическ.*лиц|дееспособност", "law.civil"),
        (r"международн|оон|соглашени|конвенц|дипломат", "law.international"),
        (r"президент|маджлиси|правительств|суд|прокурор|министерств|исполнительн.*власт", "law.state_bodies"),
        (r"конституци|конституционн.*стро|референдум|государственн.*символ|флаг|герб|гимн", "law.constitution"),
        (r"права и свобод|гражданств|ребен|ребён|человек|насили", "law.rights"),
    ],
    "fallback": "law.theory",
}

S_RU["ru_lit"] = {
    "sections": [
        ("ЛЕКСИКА И ФРАЗЕОЛОГИЯ", None, ["rulit.lexicon"]), ("ЛЕКСИКА", None, ["rulit.lexicon"]),
        ("ОРФОЭПИЯ", "rulit.phonetics", None), ("ОРФОГРАФИЯ", "rulit.spelling", None), ("МОРФЕМИКА", "rulit.morphemics", None),
        ("ГРАММАТИКА", None, ["rulit.morphology", "rulit.syntax", "rulit.punctuation", "rulit.style"]),
        ("LIT", None, ["rulit.lit19", "rulit.lit20", "rulit.theory"]),
    ],
    "keywords": S["ru_lit"]["keywords"],
    "fallback": "rulit.morphology",
    "section_fallback": {"LIT": "rulit.lit19", "ЛЕКСИКА": "rulit.lexicon", "ГРАММАТИКА": "rulit.morphology"},
}

SECTION_SINGLE = "ИНТИХОБИ ЯК ҶАВОБИ ДУРУСТ"
SECTION_MATCH = "МУВОФИҚАТ"
SECTION_OPEN = "КУШОДА"
STOP = "НАМУНАИ СУБТЕСТИ"

GLYPHS = {"െ": "−", "൅": "+", "ൌ": "=", "൐": ">", "൏": "<", "൑": "≤", "൒": "≥", "ሺ": "(", "ሻ": ")", "ቀ": "(", "ቁ": ")",
          "ቂ": "[", "ቃ": "]", "ሾ": "[", "ሿ": "]"}
ODD_RE = re.compile(r"[\U0001D400-\U0001D7FFഀ-ൿሀ-፿ఀ-౿─-╿⎛-⎭]")
LETTER = {"А": 0, "A": 0, "В": 1, "B": 1, "С": 2, "C": 2, "D": 3}
OPT_RE = re.compile(r"^([АAВBСCD])\)\s*(.*)$")
NOISE = ("РОЙГОН", "www.ntc.tj", "Саҳифаи", "Page ", "БЕСПЛАТНО", "На сайте", "Страница", "Стр.", "ИМД 2026)", "ЦВЭ 2026")


def clean(text):
    s = "".join(GLYPHS.get(ch, ch) for ch in text)
    return unicodedata.normalize("NFKC", s).strip()


def open_pdf(path):
    d = pymupdf.open(path)
    if d.needs_pass:
        d.authenticate("")
    return d


def page_lines(page):
    """Строки страницы: склеиваем спаны с одинаковой высотой (две колонки соответствия) в одну строку."""
    raw = []
    for b in page.get_text("dict")["blocks"]:
        for l in b.get("lines", []):
            spans = [s for s in l["spans"] if s["text"].strip()]
            if not spans:
                continue
            text = "".join(s["text"] for s in spans)
            math = any("Math" in s["font"] or ODD_RE.search(s["text"]) for s in spans)
            x0, y0, x1, y1 = l["bbox"]
            if any(n in text for n in NOISE) or y1 - y0 > 60:  # колонтитулы и повёрнутый водяной знак
                continue
            raw.append([y0, y1, x0, x1, text, math])
    raw.sort(key=lambda r: (r[0], r[2]))
    rows = []

    def same_row(row, r):
        # строки в одной «линии», если перекрываются по высоте хотя бы наполовину (номер в рамке чуть выше текста)
        overlap = min(row["y1"], r[1]) - max(row["y0"], r[0])
        return overlap > 0.5 * min(row["y1"] - row["y0"], r[1] - r[0])

    for r in raw:
        if rows and same_row(rows[-1], r):
            row = rows[-1]
            row["parts"].append((r[2], r[4]))
            row["y1"] = max(row["y1"], r[1])
            row["x1"] = max(row["x1"], r[3])
            row["math"] = row["math"] or r[5]
        else:
            rows.append({"y0": r[0], "y1": r[1], "x0": r[2], "x1": r[3], "parts": [(r[2], r[4])], "math": r[5]})
    out = []
    for row in rows:
        row["parts"].sort()
        text = "   ".join(t.strip() for _, t in row["parts"])
        out.append({"y0": row["y0"], "y1": row["y1"], "x0": row["parts"][0][0], "raw": text, "text": clean(text), "math": row["math"]})
    return out


def is_heading_line(s):
    letters = re.sub(r"[^А-Яа-яҲҳҶҷҚқҒғӮӯӢӣЁё]", "", s)
    return len(letters) >= 6 and s.upper() == s and not OPT_RE.match(s) and not re.match(r"^\d", s)


LATIN2CYR = str.maketrans("ACEHKMOPTXB", "АСЕНКМОРТХВ")


def section_of(s):
    """Тип раздела по заголовку (таджикские и русские сборники). LIT — русская литература (своя нумерация)."""
    if s.upper() != s:
        return None
    s = s.translate(LATIN2CYR)
    if STOP in s or "ВАРИАНТЫ СУБТЕСТА" in s or "ОБРАЗЕЦ СУБТЕСТА" in s or "СУБТЕСТЫ ПО" in s or s.strip() == "ВАРИАНТ 1":
        return "STOP"
    if "ПО РУССКОЙ ЛИТЕРАТУРЕ" in s:
        return "LIT"
    if SECTION_SINGLE in s or "ВЫБОРОМ" in s:
        return "SINGLE"
    if (SECTION_MATCH in s and "САВОЛ" in s) or "СООТВЕТСТВИ" in s:
        return "MATCHING"
    if (SECTION_OPEN in s and "САВОЛ" in s) or "ОТКРЫТОГО ТИПА" in s:
        return "OPEN"
    return None


def split_questions(doc, cfg, default_section=None):
    known = [h for h, _, _ in cfg["sections"]]
    section, heading, expected = default_section, "", {}
    qs, cur, passage, allow_restart = [], None, None, False
    bounds = {}  # страница → (top, bottom) области контента
    for pno, page in enumerate(doc):
        lines = page_lines(page)
        content = [l for l in lines if not any(n in l["raw"] for n in NOISE)]
        if content:
            bounds[pno] = (min(l["y0"] for l in content) - 4, max(l["y1"] for l in content) + 4)
            left = min(l["x0"] for l in content)
        for l in content:
            s = l["text"]
            sec = section_of(s)
            if sec == "STOP":
                if cur:
                    cur["end"] = (pno, l["y0"])
                return qs, bounds
            if sec:
                if cur:
                    cur["end"] = (pno, l["y0"])
                section, cur, passage = sec, None, None
                heading = "LIT" if sec == "LIT" else ""
                expected[sec] = 0  # в каждом разделе нумерация начинается с 1
                continue
            if section is None:
                continue
            if is_heading_line(s) and any(h in s for h in known):
                if cur:
                    cur["end"] = (pno, l["y0"])
                heading, cur, passage = s, None, None
                allow_restart = True  # в некоторых сборниках нумерация в теме начинается с 1
                continue
            m = (re.match(r"^(\d{1,4})\s+(.*)$", s) or re.match(r"^(\d{1,4})$", s)
                 # «52ABCD – квадрат»: номер слит с текстом, если дальше идёт заглавная буква или кавычка
                 or re.match(r"^(\d{1,4})(?=[A-ZА-ЯЁ«“(])(.*)$", s))
            # Номер задачи стоит у левого поля; допускаем пропуск до 5 номеров (если задача не распозналась)
            exp = expected.get(section, 0)
            num = int(m.group(1)) if m else 0
            if m and l["x0"] < left + 20 and (exp < num <= exp + 5 or (allow_restart and num == 1)):
                allow_restart = False
                if cur:
                    cur["end"] = (pno, l["y0"])
                expected[section] = int(m.group(1))
                rest = m.group(2).strip() if m.lastindex and m.lastindex >= 2 else ""
                cur = {"section": section, "heading": heading, "num": int(m.group(1)), "lines": [rest] if rest else [],
                       "passage": chr(10).join(passage) if passage else None,
                       "math": l["math"], "start": (pno, l["y0"]), "end": None}
                qs.append(cur)
                continue
            # «1. Read the text …» — общий текст для следующих вопросов
            if re.match(r"^\d+\.\s*(Read|Прочитайте|Прочтите|Матн)", s):
                if cur:
                    cur["end"] = (pno, l["y0"])
                cur, passage = None, [s]
                expected[section] = 0  # у каждого текста свои вопросы 1–8
                continue
            if cur is None and passage is not None:
                passage.append(s)
                continue
            if cur is not None:
                cur["lines"].append(s)
                cur["math"] = cur["math"] or l["math"]
    return qs, bounds


def has_figure(doc, regions):
    for pno, y0, y1 in regions:
        page = doc[pno]
        for img in page.get_images(full=True):
            for r in page.get_image_rects(img[0]):
                if r.y1 > y0 and r.y0 < y1 and r.width > 20 and r.height > 20:
                    return True
        for dr in page.get_drawings():
            r = dr["rect"]
            if r.x1 <= 90:  # рамка вокруг номера задачи
                continue
            if r.height < 1.5 and r.width > 380:  # горизонтальные разделители
                continue
            if r.y1 > y0 + 2 and r.y0 < y1 - 2 and (r.width > 15 or r.height > 15):
                return True
    return False


def regions_of(q, bounds, last_page):
    (sp, sy) = q["start"]
    (ep, ey) = q["end"] or (sp, bounds.get(sp, (0, 800))[1])
    if ep - sp > 1:  # задача не бывает длиннее двух страниц: у последней задачи раздела «конец» мог уехать далеко
        ep, ey = sp + 1, bounds.get(sp + 1, (0, 800))[1]
    regs = []
    for p in range(sp, ep + 1):
        top, bottom = bounds.get(p, (40, 800))
        y0 = sy - 4 if p == sp else top
        y1 = ey - 2 if p == ep else bottom
        if y1 - y0 > 6:
            regs.append((p, y0, y1))
    return regs


def render(doc, regs, path):
    imgs = []
    for p, y0, y1 in regs:
        page = doc[p]
        clip = pymupdf.Rect(28, y0, page.rect.width - 28, y1)
        pix = page.get_pixmap(clip=clip, dpi=120, colorspace=pymupdf.csGRAY)
        imgs.append(Image.frombytes("L", (pix.width, pix.height), pix.samples))
    if not imgs:
        return False
    w = max(i.width for i in imgs)
    out = Image.new("L", (w, sum(i.height for i in imgs)), 255)
    y = 0
    for i in imgs:
        out.paste(i, (0, y))
        y += i.height
    # Обрезаем пустые поля справа
    inv = Image.eval(out, lambda v: 255 - v)
    bbox = inv.getbbox()
    if bbox:
        out = out.crop((0, 0, min(w, bbox[2] + 12), out.height))
    out = out.point(lambda v: 255 if v > 170 else v)  # убираем бледный водяной знак
    out.save(path, optimize=True)
    return True


def split_inline_options(lines):
    """«А) can   В) should   С) must   D) might» → четыре отдельные строки."""
    out = []
    for s in lines:
        if OPT_RE.match(s) and len(re.findall(r"(?:^|\s)[АAВBСCD]\)\s", s)) >= 2:
            parts = re.split(r"\s+(?=[АAВBСCD]\)\s)", s)
            out.extend(p.strip() for p in parts if p.strip())
        else:
            out.append(s)
    return out


def parse_single(lines):
    stem, opts, cur = [], [None] * 4, None
    for s in split_inline_options(lines):
        m = OPT_RE.match(s)
        if m and (cur is None or LETTER[m.group(1)] == cur + 1):
            cur = LETTER[m.group(1)]
            opts[cur] = m.group(2).strip()
        elif cur is None:
            stem.append(s)
        else:
            opts[cur] = (opts[cur] + " " + s).strip()
    return "\n".join(stem).strip(), opts


def parse_matching(lines):
    stem, left, right, last = [], [None] * 4, [None] * 5, None
    both = re.compile(r"^([АAВBСCD])\)\s*(.*?)\s+([1-5])\)\s*(.*)$")
    ronly = re.compile(r"^([1-5])\)\s*(.*)$")
    for s in lines:
        m = both.match(s)
        if m:
            i, j = LETTER[m.group(1)], int(m.group(3)) - 1
            left[i], right[j] = m.group(2).strip(), m.group(4).strip()
            last = ("L", i)
            continue
        m = OPT_RE.match(s)
        if m:
            left[LETTER[m.group(1)]] = m.group(2).strip()
            last = ("L", LETTER[m.group(1)])
            continue
        m = ronly.match(s)
        if m:
            right[int(m.group(1)) - 1] = m.group(2).strip()
            last = ("R", int(m.group(1)) - 1)
            continue
        if last is None:
            stem.append(s)
        else:
            arr = left if last[0] == "L" else right
            arr[last[1]] = ((arr[last[1]] or "") + " " + s).strip()
    return "\n".join(stem).strip(), {"left": left, "right": right}


def parse_key(path):
    """Ключи читаем через pypdf: он отдаёт строки таблицы ключа как «12 3 5 1 4»."""
    from pypdf import PdfReader
    r = PdfReader(path)
    if r.is_encrypted:
        r.decrypt("")
    # Ключ = для каждого раздела список блоков {номер: ответ}. Новый блок начинается с заголовка
    # (раздела или текста для чтения), а потом соседние блоки со сквозной нумерацией склеиваются.
    keys = {"SINGLE": [], "MATCHING": [], "OPEN": [], "LIT": []}
    section, block = None, None
    lines = [clean(raw) for page in r.pages for raw in (page.extract_text() or "").split(chr(10))]
    for s in lines:
        if not s or any(n in s for n in NOISE):
            continue
        sec = section_of(s)
        if sec == "STOP":
            break
        if sec:
            section, block = sec, {}
            keys[sec].append(block)
            continue
        if section is None:
            continue
        found = False
        if section in ("SINGLE", "LIT"):
            for m in re.finditer(r"(\d+)\s+([ABCDАВС])(?=\s|$)", s):
                block.setdefault(int(m.group(1)), LETTER[m.group(2)])
                found = True
        elif section == "MATCHING":
            for m in re.finditer(r"(\d+)\s+([1-5])\s+([1-5])\s+([1-5])\s+([1-5])(?=\s|$)", s):
                block.setdefault(int(m.group(1)), [int(m.group(k)) - 1 for k in range(2, 6)])
                found = True
        elif section == "OPEN":
            m = re.match(r"^(\d+)\s+((?:\d\s*)+)$", s)
            if m:
                block.setdefault(int(m.group(1)), re.sub(r"\s+", "", m.group(2)))
                found = True
        if not found and re.search(r"[A-Za-zА-Яа-я]{3}", s) and not s.startswith("Р/т"):
            block = {}
            keys[section].append(block)
    for sec, blocks in keys.items():
        merged = []
        for b in blocks:
            if not b:
                continue
            if merged and min(b) > max(merged[-1]):
                merged[-1].update(b)
            else:
                merged.append(dict(b))
        keys[sec] = merged
    return keys


def assign_blocks(qs):
    """Номер блока для каждой задачи: блок меняется при смене раздела или когда нумерация начинается заново."""
    counters, prev = {}, {}
    for q in qs:
        sec = q["section"]
        if sec not in counters:
            counters[sec] = 0
        elif q["num"] <= prev[sec]:
            counters[sec] += 1
        prev[sec] = q["num"]
        q["block"] = counters[sec]


def classify(cfg, heading, text):
    default, allowed, matched_section = None, None, False
    for sub, code, allow in cfg["sections"]:
        if sub in heading:
            default, allowed, matched_section = code, allow, True
            break
    if matched_section and default and allowed is None:
        return default, False
    full = text.lower()
    if cfg.get("strip"):
        full = re.sub(cfg["strip"], " ", full)
    tries = [full.split("\n")[0], full] if cfg.get("first_line") else [full]
    for part in tries:
        for rx, c in cfg["keywords"]:
            if allowed is not None and c not in allowed:
                continue
            if re.search(rx, part):
                return c, cfg.get("first_line", False) and part is not tries[0]
    for sub, code in cfg.get("section_fallback", {}).items():
        if not default and sub in heading:
            default = code
    return (default or cfg["fallback"]), True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pdf", required=True)
    ap.add_argument("--key", required=True)
    ap.add_argument("--subject", required=True, choices=sorted(S))
    ap.add_argument("--lang", default="tg")
    ap.add_argument("--year", default="2026")
    ap.add_argument("--out", required=True)
    ap.add_argument("--images", default="public/q")
    ap.add_argument("--prefix", default="", help="префикс имён картинок (если у предмета несколько сборников)")
    ap.add_argument("--section", default=None, help="раздел по умолчанию (для сборников только с открытыми заданиями)")
    a = ap.parse_args()
    cfg = S_RU[a.subject] if a.lang == "ru" and a.subject in S_RU else S[a.subject]

    doc = open_pdf(a.pdf)
    keys = parse_key(a.key)
    qs, bounds = split_questions(doc, cfg, a.section)
    img_dir = os.path.join(a.images, f"{a.subject}_{a.lang}")
    os.makedirs(img_dir, exist_ok=True)

    assign_blocks(qs)
    book_blocks = {sec: len({q["block"] for q in qs if q["section"] == sec}) for sec in keys}
    for sec in keys:
        if book_blocks[sec] and book_blocks[sec] != len(keys[sec]):
            sys.stdout.buffer.write(f"  ! {sec}: блоков в сборнике {book_blocks[sec]}, в ключе {len(keys[sec])} — сопоставляю по номерам в первом блоке\n".encode("utf-8"))
            # Запасной вариант: одна сквозная нумерация (как в большинстве сборников)
            flat = {}
            for b in keys[sec]:
                for k, v in b.items():
                    flat.setdefault(k, v)
            keys[sec] = [flat]
            for q in qs:
                if q["section"] == sec:
                    q["block"] = 0

    out, stats = [], {"total": len(qs), "text": 0, "image": 0, "skipped": 0, "unsure_topic": 0}
    for q in qs:
        sec, n = q["section"], q["num"]
        blk = keys[sec][q["block"]] if q["block"] < len(keys[sec]) else {}
        if n not in blk:
            stats["skipped"] += 1
            continue
        answer = blk[n]
        bid = f"b{q['block']}-" if q["block"] else ""
        regs = regions_of(q, bounds, len(doc) - 1)
        if sec in ("SINGLE", "LIT"):
            stem, options = parse_single(q["lines"])
            ok = all(o for o in options)
            # Две задачи «слиплись» (номер следующей не распознан) — такую задачу пропускаем
            if any(o and (re.search(r"(^|\s)[АВСD]\)\s", o) or len(o) > 220) for o in options):
                stats["skipped"] += 1
                continue
        elif sec == "MATCHING":
            stem, options = parse_matching(q["lines"])
            ok = all(options["left"]) and all(options["right"])
        else:
            stem, options = "\n".join(s for s in q["lines"] if not s.startswith("Ҷавоб")).strip(), []
            ok = True
        use_image = (not ok) or q["math"] or has_figure(doc, regs) or not stem
        if q.get("passage"):
            # Вопрос к тексту: показываем текстом вместе с самим текстом (на картинке текста не было бы)
            if not ok:
                stats["skipped"] += 1
                continue
            use_image = False
        image = None
        if use_image:
            name = f"{a.prefix}{sec[0].lower()}{bid}{n}.png"
            if not render(doc, regs, os.path.join(img_dir, name)):
                stats["skipped"] += 1
                continue
            image = "/" + os.path.join(a.images.replace("public/", "").replace("public\\", ""), f"{a.subject}_{a.lang}", name).replace("\\", "/")
            if sec in ("SINGLE", "LIT") and not ok:
                options = [o or "" for o in options]
            if sec == "MATCHING" and not ok:
                options = {"left": [x or "" for x in options["left"]], "right": [x or "" for x in options["right"]]}
        if q.get("passage"):
            stem = q["passage"] + chr(10) * 2 + (stem or f"__{n}__ ?")
        text = stem + " " + json.dumps(options, ensure_ascii=False)
        topic, unsure = classify(cfg, q["heading"], text)
        stats["image" if image else "text"] += 1
        stats["unsure_topic"] += 1 if unsure else 0
        item = {
            "topic": topic, "type": "SINGLE" if sec == "LIT" else sec, "lang": a.lang, "stem": stem or "—", "options": options, "answer": answer,
            "difficulty": 3 if sec == "OPEN" else 2, "source": "PAST",
            "sourceRef": f"ntc.tj Намуна ИМД {a.year} · {a.subject} · {a.prefix}{sec}{bid} #{n}",
            "status": "APPROVED",
        }
        if image:
            item["imageUrl"] = image
            item["imageMode"] = "FULL"
        if unsure:
            item["reviewNote"] = "Тема определена автоматически — при необходимости поправьте"
        out.append(item)
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    with open(a.out, "w", encoding="utf-8") as f:
        json.dump({"questions": out}, f, ensure_ascii=False, indent=1)
    sys.stdout.buffer.write((a.subject + " " + json.dumps(stats, ensure_ascii=False) + "\n").encode("utf-8"))


if __name__ == "__main__":
    main()
