# Тригонометрия

Баландии кӯҳро бе баромадан ба он чӣ тавр чен кардан мумкин аст? Ба масофаи маълум дур шавед, кунҷеро, ки дар он қулла намоён аст, чен кунед — ва тригонометрия ҷавоб медиҳад. Ду ҳазор сол пеш пирамидаҳоро ҳамин тавр чен мекарданд, имрӯз бошад GPS ва бозиҳои 3D бо ҳамон формулаҳо кор мекунанд.

Дар ММТ бояд қиматҳои синус, косинус, тангенсро ҳисоб кард, ифодаҳоро бо формулаҳо сода кард, муодилаҳои соддатаринро ҳал кард ва хосиятҳои функсияҳоро донист. Формулаҳо бисёранд, вале ҳамаашон аз **давраи воҳидӣ** мерӯянд — аз он сар мекунем.

## Радиан ва дараҷа

Кунҷҳоро бо дараҷа ва бо **радиан** чен мекунанд. Алоқаи асосӣ:

$$180^\circ = \pi \text{ рад}.$$

| Дараҷа | $30^\circ$ | $45^\circ$ | $60^\circ$ | $90^\circ$ | $120^\circ$ | $135^\circ$ | $150^\circ$ | $180^\circ$ | $270^\circ$ | $360^\circ$ |
|---|---|---|---|---|---|---|---|---|---|---|
| Радиан | $\frac\pi6$ | $\frac\pi4$ | $\frac\pi3$ | $\frac\pi2$ | $\frac{2\pi}3$ | $\frac{3\pi}4$ | $\frac{5\pi}6$ | $\pi$ | $\frac{3\pi}2$ | $2\pi$ |

- **Дараҷа → радиан:** ба $\frac{\pi}{180}$ зарб задан.
- **Радиан → дараҷа:** $\pi$-ро ба $180^\circ$ иваз кардан: $\frac{5\pi}{12} = \frac{5\cdot180^\circ}{12} = 75^\circ$.

> 💡 1 радиан ≈ $57^\circ$ — ин кунҷест, ки дарозии камонаш ба радиус баробар аст.

:::input
Дар $\frac{2\pi}{9}$ чанд дараҷа ҳаст?
= 40
? $\frac{2\cdot180^\circ}{9} = 40^\circ$.
:::

:::quiz
$210^\circ$ бо радиан:
- [ ] $\frac{5\pi}6$
- [x] $\frac{7\pi}6$
- [ ] $\frac{7\pi}3$
- [ ] $\frac{3\pi}4$
? $210\cdot\frac{\pi}{180} = \frac{7\pi}{6}$.
:::

:::input
Дар $\frac{3\pi}{4}$ чанд дараҷа ҳаст?
= 135
? $\frac{3\cdot180^\circ}{4} = 135^\circ$.
:::

## Синус, косинус, тангенс: ин чист

### Дар секунҷаи росткунҷа

Барои кунҷи тези $\alpha$:
- $\sin\alpha = \dfrac{\text{катети муқобил}}{\text{гипотенуза}}$;
- $\cos\alpha = \dfrac{\text{катети ҳамҷавор}}{\text{гипотенуза}}$;
- $\operatorname{tg}\alpha = \dfrac{\text{муқобил}}{\text{ҳамҷавор}}$, $\;\operatorname{ctg}\alpha = \dfrac{\text{ҳамҷавор}}{\text{муқобил}}$.

---

### Дар давраи воҳидӣ

Давраи радиусаш 1 бо марказ дар ибтидои координатаҳо. Нуқтаи $(1; 0)$-ро ба кунҷи $\alpha$ **ба муқобили ақрабаки соат** мегардонем. Нуқтаи нав координатаҳои зерин дорад:

$$(\cos\alpha;\ \sin\alpha).$$

- $\cos\alpha$ — ин $x$ (абсисса), $\sin\alpha$ — ин $y$ (ордината).
- $\operatorname{tg}\alpha = \frac{\sin\alpha}{\cos\alpha}$, $\operatorname{ctg}\alpha = \frac{\cos\alpha}{\sin\alpha}$.
- $-1 \le \sin\alpha \le 1$, $\;-1 \le \cos\alpha \le 1$; тангенс ва котангенс — ҳар адад.

> 💡 **Барои дар ёд гирифтан:** косинус — уфуқӣ ($x$), синус — амудӣ ($y$).

:::input
Дар секунҷаи росткунҷа гипотенуза 10, катети муқобили кунҷи $\alpha$ 6 аст. $\sin\alpha$-ро ёбед. Ҷавобро бо касри даҳӣ нависед.
= 0,6
? $\sin\alpha = \frac{6}{10} = 0{,}6$.
:::

:::quiz
Оё $\sin\alpha$ ба $1{,}2$ баробар шуда метавонад?
- [ ] Ҳа
- [x] Не, синус аз $-1$ то $1$ аст
- [ ] Танҳо барои кунҷи кунд
- [ ] Танҳо бо радиан
? Синус — координатаи нуқтаи давраи радиусаш 1 аст.
:::

:::input
Катетҳои секунҷаи росткунҷа 3 ва 4. Тангенси кунҷеро, ки дар муқобили катети 3 аст, ёбед. Ҷавобро бо касри даҳӣ нависед.
= 0,75
? $\operatorname{tg}\alpha = \frac34 = 0{,}75$.
:::

## Ҷадвали қиматҳо

| $\alpha$ | $0$ | $\frac\pi6$ | $\frac\pi4$ | $\frac\pi3$ | $\frac\pi2$ | $\pi$ | $\frac{3\pi}2$ |
|---|---|---|---|---|---|---|---|
| $\sin\alpha$ | $0$ | $\frac12$ | $\frac{\sqrt2}2$ | $\frac{\sqrt3}2$ | $1$ | $0$ | $-1$ |
| $\cos\alpha$ | $1$ | $\frac{\sqrt3}2$ | $\frac{\sqrt2}2$ | $\frac12$ | $0$ | $-1$ | $0$ |
| $\operatorname{tg}\alpha$ | $0$ | $\frac{\sqrt3}3$ | $1$ | $\sqrt3$ | — | $0$ | — |
| $\operatorname{ctg}\alpha$ | — | $\sqrt3$ | $1$ | $\frac{\sqrt3}3$ | $0$ | — | $0$ |

> 💡 **Чӣ тавр дар ёд гирифтан:** синусҳои кунҷҳои $0^\circ, 30^\circ, 45^\circ, 60^\circ, 90^\circ$ — ин $\frac{\sqrt0}2, \frac{\sqrt1}2, \frac{\sqrt2}2, \frac{\sqrt3}2, \frac{\sqrt4}2$ мебошанд. Косинусҳо — ҳамон бо тартиби баръакс.

> 💡 Кунҷҳои $0$, $\frac\pi2$, $\pi$, $\frac{3\pi}2$ — ин нуқтаҳои $(1; 0)$, $(0; 1)$, $(-1; 0)$, $(0; -1)$ мебошанд. Синус ва косинус бевосита аз расм хонда мешаванд.

:::input
Ҳисоб кунед: $2\sin30^\circ + \cos60^\circ$. Ҷавобро бо касри даҳӣ нависед.
= 1,5
? $2\cdot\frac12 + \frac12 = 1{,}5$.
:::

:::input
Ҳисоб кунед: $\operatorname{tg}45^\circ + \cos0^\circ$.
= 2
? $1 + 1 = 2$.
:::

:::quiz
$\cos\pi = \;?$
- [ ] $0$
- [ ] $1$
- [x] $-1$
- [ ] вуҷуд надорад
? Гардиш ба $\pi$ — нуқтаи $(-1; 0)$, абсисса $-1$.
:::

:::input
Ҳисоб кунед: $\sin^2 60^\circ$. Ҷавобро бо касри даҳӣ нависед.
= 0,75
? $\left(\frac{\sqrt3}{2}\right)^2 = \frac34$.
:::

## Аломатҳо, ҷуфтӣ, давр

### Аломатҳо аз рӯйи чорякҳо

| Чоряк | Кунҷҳо | $\sin$ | $\cos$ | $\operatorname{tg}$, $\operatorname{ctg}$ |
|---|---|---|---|---|
| I | $0 < \alpha < \frac\pi2$ | $+$ | $+$ | $+$ |
| II | $\frac\pi2 < \alpha < \pi$ | $+$ | $-$ | $-$ |
| III | $\pi < \alpha < \frac{3\pi}2$ | $-$ | $-$ | $+$ |
| IV | $\frac{3\pi}2 < \alpha < 2\pi$ | $-$ | $+$ | $-$ |

> 💡 Синус ба аломати $y$ «менигарад», косинус — ба аломати $x$. Дар чоряки II $x < 0$, $y > 0$ — косинус минус, синус плюс.

---

### Ҷуфтӣ ва давр

- **Косинус ҷуфт аст:** $\cos(-\alpha) = \cos\alpha$. **Синус ва тангенс тоқанд:** $\sin(-\alpha) = -\sin\alpha$, $\operatorname{tg}(-\alpha) = -\operatorname{tg}\alpha$.
- **Даври** синус ва косинус $2\pi$ (гардиши пурра), тангенс — $\pi$:
  $\sin 750^\circ = \sin(720^\circ + 30^\circ) = \sin30^\circ = \frac12$.

:::quiz
Аломати $\cos 200^\circ$:
- [ ] плюс
- [x] минус
- [ ] сифр
- [ ] муайян нест
? $200^\circ$ — чоряки III, дар он ҷо $x < 0$.
:::

:::quiz
Кадом ифода манфӣ аст?
- [ ] $\sin 100^\circ$
- [ ] $\cos 300^\circ$
- [x] $\operatorname{tg} 120^\circ$
- [ ] $\sin 30^\circ$
? $120^\circ$ — чоряки II, тангенс манфӣ аст.
:::

:::input
Ҳисоб кунед: $\cos 420^\circ$. Ҷавобро бо касри даҳӣ нависед.
= 0,5
? $420^\circ = 360^\circ + 60^\circ$, $\cos60^\circ = 0{,}5$.
:::

## Айниятҳои асосӣ

$$\sin^2\alpha + \cos^2\alpha = 1.$$

Ин теоремаи Пифагор дар давраи воҳидӣ аст: $x^2 + y^2 = 1$.

$$\operatorname{tg}\alpha\cdot\operatorname{ctg}\alpha = 1, \qquad 1 + \operatorname{tg}^2\alpha = \frac{1}{\cos^2\alpha}, \qquad 1 + \operatorname{ctg}^2\alpha = \frac{1}{\sin^2\alpha}.$$

---

:::steps
**Мисол.** $\sin\alpha = \frac35$, $\frac\pi2 < \alpha < \pi$. $\cos\alpha$ ва $\operatorname{tg}\alpha$-ро ёбед.
---
$\cos^2\alpha = 1 - \frac{9}{25} = \frac{16}{25}$, пас $\cos\alpha = \pm\frac45$.
---
Кунҷ дар чоряки II — косинус **манфӣ**: $\cos\alpha = -\frac45$.
---
$\operatorname{tg}\alpha = \frac{3/5}{-4/5} = -\frac34$.
:::

> ⚠️ **Дом:** аломати решаи $\pm$-ро **чоряк** муайян мекунад. Фаромӯш накунед, ки кунҷ дар куҷост!

> 💡 **Усул:** агар $\operatorname{tg}\alpha$ дода шуда бошад ва $\frac{\sin\alpha + \cos\alpha}{\sin\alpha - \cos\alpha}$ лозим бошад — сурат ва махраҷро ба $\cos\alpha$ тақсим кунед.

:::input
Ҳисоб кунед: $\sin^2 17^\circ + \cos^2 17^\circ + \operatorname{tg}25^\circ\cdot\operatorname{ctg}25^\circ$.
= 2
? $1 + 1 = 2$.
:::

:::input
$\operatorname{tg}\alpha = 2$. $\frac{\sin\alpha + \cos\alpha}{\sin\alpha - \cos\alpha}$-ро ёбед.
= 3
? Ба $\cos\alpha$ тақсим мекунем: $\frac{2 + 1}{2 - 1} = 3$.
:::

:::input
$\cos\alpha = 0{,}6$, кунҷ дар чоряки IV. $\sin\alpha$-ро ёбед. Ҷавобро бо касри даҳӣ нависед.
= -0,8
? $\sin^2\alpha = 1 - 0{,}36 = 0{,}64$. Дар чоряки IV синус манфӣ аст: $-0{,}8$.
:::

## Формулаҳои мувофиқоварӣ

Барои кунҷҳои намуди $\frac\pi2 \pm \alpha$, $\pi \pm \alpha$, $\frac{3\pi}2 \pm \alpha$, $2\pi - \alpha$ лозиманд. Ба ҷои 32 формула — **қоидаи дуқадама**:

1. **Ном:** бо $\pi$ ё $2\pi$ («тири уфуқӣ») ном **нигоҳ дошта мешавад**. Бо $\frac\pi2$ ё $\frac{3\pi}2$ («тири амудӣ») — ба кофунксия иваз мешавад: $\sin \leftrightarrow \cos$, $\operatorname{tg} \leftrightarrow \operatorname{ctg}$.
2. **Аломат:** $\alpha$-ро кунҷи тези хурд ҳисоб карда, чоряки кунҷи **ибтидоиро** меёбем ва аломати функсияи **ибтидоиро** дар ин чоряк мегузорем.

> 💡 **«Қоидаи асп»:** ҳангоми $\frac\pi2$ ва $\frac{3\pi}2$ (тири амудӣ) сарро ба боло-поён ҷунбонед — «ҳа, иваз мекунем». Ҳангоми $\pi$ ва $2\pi$ (уфуқӣ) сарро ба чапу рост ҷунбонед — «не, иваз намекунем».

---

**Мисолҳо:**
- $\sin(\pi - \alpha) = \sin\alpha$ — чоряки II, синус $+$.
- $\cos(\pi + \alpha) = -\cos\alpha$ — чоряки III, косинус $-$.
- $\sin\left(\frac\pi2 + \alpha\right) = \cos\alpha$ — ба косинус иваз мекунем; чоряки II, синус $+$.
- $\cos 120^\circ = \cos(180^\circ - 60^\circ) = -\cos60^\circ = -\frac12$.
- $\operatorname{tg} 315^\circ = \operatorname{tg}(360^\circ - 45^\circ) = -1$.

:::quiz
$\cos\left(\frac{3\pi}2 - \alpha\right) = \;?$
- [ ] $\sin\alpha$
- [x] $-\sin\alpha$
- [ ] $\cos\alpha$
- [ ] $-\cos\alpha$
? $\frac{3\pi}{2}$ — ба синус иваз мекунем. Кунҷ дар чоряки III, косинус дар он ҷо манфӣ аст.
:::

:::input
Ҳисоб кунед: $\cos 300^\circ$. Ҷавобро бо касри даҳӣ нависед.
= 0,5
? $\cos(360^\circ - 60^\circ) = \cos60^\circ = 0{,}5$ (чоряки IV, косинус $+$).
:::

:::input
Ҳисоб кунед: $\sin 150^\circ$. Ҷавобро бо касри даҳӣ нависед.
= 0,5
? $\sin(180^\circ - 30^\circ) = \sin30^\circ = 0{,}5$.
:::

:::quiz
$\sin(\pi + \alpha) = \;?$
- [ ] $\sin\alpha$
- [x] $-\sin\alpha$
- [ ] $\cos\alpha$
- [ ] $-\cos\alpha$
? Бо $\pi$ ном нигоҳ дошта мешавад; чоряки III — синус минус.
:::

## Формулаҳои ҷамъ ва кунҷи дукарата

$$\sin(\alpha \pm \beta) = \sin\alpha\cos\beta \pm \cos\alpha\sin\beta$$
$$\cos(\alpha \pm \beta) = \cos\alpha\cos\beta \mp \sin\alpha\sin\beta$$

> ⚠️ Дар косинус аломат **муқобил** аст: $\cos(\alpha + \beta)$ — бо минус дар дохил.

---

### Кунҷи дукарата

$$\sin2\alpha = 2\sin\alpha\cos\alpha, \qquad \cos2\alpha = \cos^2\alpha - \sin^2\alpha = 2\cos^2\alpha - 1 = 1 - 2\sin^2\alpha.$$

**Паст кардани дараҷа:** $\sin^2\alpha = \frac{1 - \cos2\alpha}{2}$, $\cos^2\alpha = \frac{1 + \cos2\alpha}{2}$.

> ⚠️ $\sin2\alpha \ne 2\sin\alpha$! Санҷиш: $\sin60^\circ = \frac{\sqrt3}{2} \ne 2\sin30^\circ = 1$.

---

**Мисолҳо:**
- $\sin15^\circ\cos15^\circ = \frac12\sin30^\circ = \frac14$.
- $\cos^2 22{,}5^\circ - \sin^2 22{,}5^\circ = \cos45^\circ = \frac{\sqrt2}2$.
- $\sin75^\circ = \sin(45^\circ + 30^\circ) = \frac{\sqrt6 + \sqrt2}{4}$.

:::input
Ҳисоб кунед: $2\sin15^\circ\cos15^\circ$. Ҷавобро бо касри даҳӣ нависед.
= 0,5
? $\sin30^\circ = 0{,}5$.
:::

:::input
$1 - 2\sin^2 15^\circ$-ро ҳисоб карда, ба $\frac{2}{\sqrt3}$ зарб занед.
= 1
? $1 - 2\sin^2 15^\circ = \cos30^\circ = \frac{\sqrt3}{2}$; ба $\frac{2}{\sqrt3}$ зарб мезанем: $1$.
:::

:::input
Ҳисоб кунед: $\sin20^\circ\cos10^\circ + \cos20^\circ\sin10^\circ$. Ҷавобро бо касри даҳӣ нависед.
= 0,5
? $\sin(20^\circ + 10^\circ) = \sin30^\circ$.
:::

## Муодилаҳои соддатарини тригонометрӣ

| Муодила | Ҳал ($k \in \mathbb Z$) |
|---|---|
| $\sin x = a$, $-1 \le a \le 1$ | $x = (-1)^k\arcsin a + \pi k$ |
| $\cos x = a$, $-1 \le a \le 1$ | $x = \pm\arccos a + 2\pi k$ |
| $\operatorname{tg} x = a$ | $x = \operatorname{arctg} a + \pi k$ |

Ҳангоми $a > 1$ ё $a < -1$ муодилаҳои $\sin x = a$ ва $\cos x = a$ **реша надоранд**.

---

### Ҳолатҳои хусусӣ (аз ёд донед)

- $\sin x = 0 \Rightarrow x = \pi k$; $\;\sin x = 1 \Rightarrow x = \frac\pi2 + 2\pi k$; $\;\sin x = -1 \Rightarrow x = -\frac\pi2 + 2\pi k$.
- $\cos x = 0 \Rightarrow x = \frac\pi2 + \pi k$; $\;\cos x = 1 \Rightarrow x = 2\pi k$; $\;\cos x = -1 \Rightarrow x = \pi + 2\pi k$.

**Аркҳо:** $\arcsin a \in \left[-\frac\pi2; \frac\pi2\right]$, $\arccos a \in [0; \pi]$. $\arccos(-a) = \pi - \arccos a$: масалан, $\arccos\left(-\frac12\right) = \frac{2\pi}3$.

:::steps
**Мисол.** Ҳал кунед: $2\cos x - \sqrt3 = 0$.
---
$\cos x = \frac{\sqrt3}{2}$.
---
$\arccos\frac{\sqrt3}{2} = \frac\pi6$.
---
**Ҷавоб:** $x = \pm\frac\pi6 + 2\pi k$, $k \in \mathbb Z$.
:::

> ⚠️ «$+ 2\pi k$» ё «$+ \pi k$»-ро фаромӯш накунед — бе онҳо ҷавоб нопурра аст.

:::quiz
Муодилаи $\sin x = 1{,}5$ чанд реша дорад?
- [x] Ҳеҷ
- [ ] Як
- [ ] Ду
- [ ] Беохир бисёр
? Синус аз 1 калон намешавад.
:::

:::quiz
Ҳалли муодилаи $\cos x = 0$:
- [ ] $x = \pi k$
- [x] $x = \frac\pi2 + \pi k$
- [ ] $x = 2\pi k$
- [ ] $x = \frac\pi2 + 2\pi k$
? Косинус — абсисса; $x = 0$ дар нуқтаҳои болоӣ ва поёнии давра, онҳо бо давраи $\pi$ такрор мешаванд.
:::

:::input
Решаи мусбати хурдтарини муодилаи $\sin 2x = 1$-ро бо дараҷа ёбед.
= 45
? $2x = 90^\circ + 360^\circ k$, $x = 45^\circ + 180^\circ k$. Мусбати хурдтарин — $45^\circ$.
:::

:::input
$\arccos\left(-\frac12\right)$-ро бо дараҷа ёбед.
= 120
? $\pi - \frac\pi3 = \frac{2\pi}{3} = 120^\circ$.
:::

## Функсияҳои тригонометрӣ

| Функсия | Соҳаи муайянӣ | Қиматҳо | Давр | Ҷуфтӣ |
|---|---|---|---|---|
| $y = \sin x$ | $\mathbb R$ | $[-1; 1]$ | $2\pi$ | тоқ |
| $y = \cos x$ | $\mathbb R$ | $[-1; 1]$ | $2\pi$ | ҷуфт |
| $y = \operatorname{tg} x$ | $x \ne \frac\pi2 + \pi k$ | $\mathbb R$ | $\pi$ | тоқ |
| $y = \operatorname{ctg} x$ | $x \ne \pi k$ | $\mathbb R$ | $\pi$ | тоқ |

---

### Давр ва маҷмӯи қиматҳо

- Даври $y = \sin(kx)$ ва $y = \cos(kx)$: $\dfrac{2\pi}{|k|}$; даври $y = \operatorname{tg}(kx)$: $\dfrac{\pi}{|k|}$.
- Маҷмӯи қиматҳои $y = A\sin x + B$: аз $B - |A|$ то $B + |A|$.

**Мисол.** $y = 3 - 2\cos x$: $\cos x$ аз $-1$ то $1$, пас $y$ аз $3 - 2 = 1$ то $3 + 2 = 5$.

:::input
Қимати калонтарини функсияи $y = 5\sin x + 2$-ро ёбед.
= 7
? $5\cdot1 + 2 = 7$.
:::

:::input
Қимати хурдтарини функсияи $y = 3 - 2\cos x$-ро ёбед.
= 1
? Ҳангоми $\cos x = 1$: $3 - 2 = 1$.
:::

:::quiz
Даври функсияи $y = \sin 4x$:
- [ ] $4\pi$
- [ ] $2\pi$
- [x] $\frac\pi2$
- [ ] $\frac\pi4$
? $\frac{2\pi}{4} = \frac\pi2$.
:::

## Машқ дар шакли ММТ

**Ёддошти мавзӯъ:**
- $\pi = 180^\circ$; нуқтаи давраи воҳидӣ $(\cos\alpha; \sin\alpha)$.
- $\sin^2\alpha + \cos^2\alpha = 1$, $\operatorname{tg}\alpha = \frac{\sin\alpha}{\cos\alpha}$; аломат — аз рӯйи чоряк.
- Мувофиқоварӣ: бо $\pi$ ном нигоҳ дошта мешавад, бо $\frac\pi2$ иваз мешавад; аломат — аз рӯйи функсияи ибтидоӣ.
- $\sin2\alpha = 2\sin\alpha\cos\alpha$, $\cos2\alpha = \cos^2\alpha - \sin^2\alpha$.
- $\sin x = a$: $(-1)^k\arcsin a + \pi k$; $\cos x = a$: $\pm\arccos a + 2\pi k$; $\operatorname{tg}x = a$: $\operatorname{arctg}a + \pi k$.

:::input
Ҳисоб кунед: $\sin 750^\circ$. Ҷавобро бо касри даҳӣ нависед.
= 0,5
? $750^\circ = 2\cdot360^\circ + 30^\circ$.
:::

:::input
Ҳисоб кунед: $\operatorname{tg}315^\circ$.
= -1
? $\operatorname{tg}(360^\circ - 45^\circ) = -\operatorname{tg}45^\circ = -1$.
:::

:::input
$\sin\alpha = 0{,}8$, $\alpha$ — кунҷи кунд. $\cos\alpha$-ро ёбед. Ҷавобро бо касри даҳӣ нависед.
= -0,6
? $\cos^2\alpha = 0{,}36$; кунҷи кунд — чоряки II, косинус манфӣ аст.
:::

:::input
$\cos^2 75^\circ - \sin^2 75^\circ$-ро ҳисоб карда, ба $\frac{2}{\sqrt3}$ зарб занед.
= -1
? $\cos150^\circ = -\frac{\sqrt3}{2}$; ба $\frac{2}{\sqrt3}$ зарб мезанем: $-1$.
:::

:::quiz
Маҷмӯи қиматҳои функсияи $y = 4\cos x - 1$:
- [ ] $[-1; 4]$
- [x] $[-5; 3]$
- [ ] $[-4; 4]$
- [ ] $[-3; 5]$
? $\cos x$ аз $-1$ то $1$: $y$ аз $-4 - 1 = -5$ то $4 - 1 = 3$.
:::
