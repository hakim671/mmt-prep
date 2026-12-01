# Тригонометрия

Как измерить высоту горы, не поднимаясь на неё? Отойти на известное расстояние, измерить угол, под которым видна вершина, — и тригонометрия даст ответ. Так две тысячи лет назад измеряли пирамиды, а сегодня по тем же формулам работают GPS и 3D-игры.

На ММТ нужно вычислять значения синуса, косинуса, тангенса, упрощать выражения по формулам, решать простейшие уравнения и знать свойства функций. Формул много, но все они вырастают из **единичной окружности** — с неё и начнём.

## Радианы и градусы

Углы измеряют в градусах и в **радианах**. Главная связь:

$$180^\circ = \pi \text{ рад}.$$

| Градусы | $30^\circ$ | $45^\circ$ | $60^\circ$ | $90^\circ$ | $120^\circ$ | $135^\circ$ | $150^\circ$ | $180^\circ$ | $270^\circ$ | $360^\circ$ |
|---|---|---|---|---|---|---|---|---|---|---|
| Радианы | $\frac\pi6$ | $\frac\pi4$ | $\frac\pi3$ | $\frac\pi2$ | $\frac{2\pi}3$ | $\frac{3\pi}4$ | $\frac{5\pi}6$ | $\pi$ | $\frac{3\pi}2$ | $2\pi$ |

- **Градусы → радианы:** умножить на $\frac{\pi}{180}$.
- **Радианы → градусы:** заменить $\pi$ на $180^\circ$: $\frac{5\pi}{12} = \frac{5\cdot180^\circ}{12} = 75^\circ$.

> 💡 1 радиан ≈ $57^\circ$ — это угол, у которого длина дуги равна радиусу.

:::input
Сколько градусов в $\frac{2\pi}{9}$?
= 40
? $\frac{2\cdot180^\circ}{9} = 40^\circ$.
:::

:::quiz
$210^\circ$ в радианах:
- [ ] $\frac{5\pi}6$
- [x] $\frac{7\pi}6$
- [ ] $\frac{7\pi}3$
- [ ] $\frac{3\pi}4$
? $210\cdot\frac{\pi}{180} = \frac{7\pi}{6}$.
:::

:::input
Сколько градусов в $\frac{3\pi}{4}$?
= 135
? $\frac{3\cdot180^\circ}{4} = 135^\circ$.
:::

## Синус, косинус, тангенс: что это

### В прямоугольном треугольнике

Для острого угла $\alpha$:
- $\sin\alpha = \dfrac{\text{противолежащий катет}}{\text{гипотенуза}}$;
- $\cos\alpha = \dfrac{\text{прилежащий катет}}{\text{гипотенуза}}$;
- $\operatorname{tg}\alpha = \dfrac{\text{противолежащий}}{\text{прилежащий}}$, $\;\operatorname{ctg}\alpha = \dfrac{\text{прилежащий}}{\text{противолежащий}}$.

---

### На единичной окружности

Окружность радиуса 1 с центром в начале координат. Поворачиваем точку $(1; 0)$ на угол $\alpha$ **против часовой стрелки**. Новая точка имеет координаты:

$$(\cos\alpha;\ \sin\alpha).$$

- $\cos\alpha$ — это $x$ (абсцисса), $\sin\alpha$ — это $y$ (ордината).
- $\operatorname{tg}\alpha = \frac{\sin\alpha}{\cos\alpha}$, $\operatorname{ctg}\alpha = \frac{\cos\alpha}{\sin\alpha}$.
- $-1 \le \sin\alpha \le 1$, $\;-1 \le \cos\alpha \le 1$; тангенс и котангенс — любые числа.

> 💡 **Запоминалка:** «**к**осинус — **к**оордината **x**» (по горизонтали), синус — по вертикали.

:::input
В прямоугольном треугольнике гипотенуза 10, катет против угла $\alpha$ равен 6. Найдите $\sin\alpha$. Ответ запишите десятичной дробью.
= 0,6
? $\sin\alpha = \frac{6}{10} = 0{,}6$.
:::

:::quiz
Может ли $\sin\alpha$ равняться $1{,}2$?
- [ ] Да
- [x] Нет, синус лежит от $-1$ до $1$
- [ ] Только для тупого угла
- [ ] Только в радианах
? Синус — координата точки окружности радиуса 1.
:::

:::input
Катеты прямоугольного треугольника 3 и 4. Найдите тангенс угла, лежащего против катета 3. Ответ запишите десятичной дробью.
= 0,75
? $\operatorname{tg}\alpha = \frac34 = 0{,}75$.
:::

## Таблица значений

| $\alpha$ | $0$ | $\frac\pi6$ | $\frac\pi4$ | $\frac\pi3$ | $\frac\pi2$ | $\pi$ | $\frac{3\pi}2$ |
|---|---|---|---|---|---|---|---|
| $\sin\alpha$ | $0$ | $\frac12$ | $\frac{\sqrt2}2$ | $\frac{\sqrt3}2$ | $1$ | $0$ | $-1$ |
| $\cos\alpha$ | $1$ | $\frac{\sqrt3}2$ | $\frac{\sqrt2}2$ | $\frac12$ | $0$ | $-1$ | $0$ |
| $\operatorname{tg}\alpha$ | $0$ | $\frac{\sqrt3}3$ | $1$ | $\sqrt3$ | — | $0$ | — |
| $\operatorname{ctg}\alpha$ | — | $\sqrt3$ | $1$ | $\frac{\sqrt3}3$ | $0$ | — | $0$ |

> 💡 **Как запомнить:** синусы углов $0^\circ, 30^\circ, 45^\circ, 60^\circ, 90^\circ$ — это $\frac{\sqrt0}2, \frac{\sqrt1}2, \frac{\sqrt2}2, \frac{\sqrt3}2, \frac{\sqrt4}2$. Косинусы — то же самое в обратном порядке.

> 💡 Углы $0$, $\frac\pi2$, $\pi$, $\frac{3\pi}2$ — это точки $(1; 0)$, $(0; 1)$, $(-1; 0)$, $(0; -1)$. Синус и косинус читаются прямо с картинки.

:::input
Вычислите $2\sin30^\circ + \cos60^\circ$. Ответ запишите десятичной дробью.
= 1,5
? $2\cdot\frac12 + \frac12 = 1{,}5$.
:::

:::input
Вычислите $\operatorname{tg}45^\circ + \cos0^\circ$.
= 2
? $1 + 1 = 2$.
:::

:::quiz
$\cos\pi = \;?$
- [ ] $0$
- [ ] $1$
- [x] $-1$
- [ ] не существует
? Поворот на $\pi$ — точка $(-1; 0)$, абсцисса $-1$.
:::

:::input
Вычислите $\sin^2 60^\circ$. Ответ запишите десятичной дробью.
= 0,75
? $\left(\frac{\sqrt3}{2}\right)^2 = \frac34$.
:::

## Знаки, чётность, период

### Знаки по четвертям

| Четверть | Углы | $\sin$ | $\cos$ | $\operatorname{tg}$, $\operatorname{ctg}$ |
|---|---|---|---|---|
| I | $0 < \alpha < \frac\pi2$ | $+$ | $+$ | $+$ |
| II | $\frac\pi2 < \alpha < \pi$ | $+$ | $-$ | $-$ |
| III | $\pi < \alpha < \frac{3\pi}2$ | $-$ | $-$ | $+$ |
| IV | $\frac{3\pi}2 < \alpha < 2\pi$ | $-$ | $+$ | $-$ |

> 💡 Синус «смотрит» на знак $y$, косинус — на знак $x$. Во II четверти $x < 0$, $y > 0$ — косинус минус, синус плюс.

---

### Чётность и период

- **Косинус чётный:** $\cos(-\alpha) = \cos\alpha$. **Синус и тангенс нечётные:** $\sin(-\alpha) = -\sin\alpha$, $\operatorname{tg}(-\alpha) = -\operatorname{tg}\alpha$.
- **Период** синуса и косинуса $2\pi$ (полный оборот), тангенса — $\pi$:
  $\sin 750^\circ = \sin(720^\circ + 30^\circ) = \sin30^\circ = \frac12$.

:::quiz
Знак $\cos 200^\circ$:
- [ ] плюс
- [x] минус
- [ ] ноль
- [ ] не определён
? $200^\circ$ — III четверть, там $x < 0$.
:::

:::quiz
Какое выражение отрицательно?
- [ ] $\sin 100^\circ$
- [ ] $\cos 300^\circ$
- [x] $\operatorname{tg} 120^\circ$
- [ ] $\sin 30^\circ$
? $120^\circ$ — II четверть, тангенс отрицателен.
:::

:::input
Вычислите $\cos 420^\circ$. Ответ запишите десятичной дробью.
= 0,5
? $420^\circ = 360^\circ + 60^\circ$, $\cos60^\circ = 0{,}5$.
:::

## Основные тождества

$$\sin^2\alpha + \cos^2\alpha = 1.$$

Это теорема Пифагора на единичной окружности: $x^2 + y^2 = 1$.

$$\operatorname{tg}\alpha\cdot\operatorname{ctg}\alpha = 1, \qquad 1 + \operatorname{tg}^2\alpha = \frac{1}{\cos^2\alpha}, \qquad 1 + \operatorname{ctg}^2\alpha = \frac{1}{\sin^2\alpha}.$$

---

:::steps
**Пример.** $\sin\alpha = \frac35$, $\frac\pi2 < \alpha < \pi$. Найдите $\cos\alpha$ и $\operatorname{tg}\alpha$.
---
$\cos^2\alpha = 1 - \frac{9}{25} = \frac{16}{25}$, значит $\cos\alpha = \pm\frac45$.
---
Угол во II четверти — косинус **отрицателен**: $\cos\alpha = -\frac45$.
---
$\operatorname{tg}\alpha = \frac{3/5}{-4/5} = -\frac34$.
:::

> ⚠️ **Ловушка:** знак корня $\pm$ определяет **четверть**. Не забывайте смотреть, где лежит угол!

> 💡 **Приём:** если дан $\operatorname{tg}\alpha$, а нужно $\frac{\sin\alpha + \cos\alpha}{\sin\alpha - \cos\alpha}$ — разделите числитель и знаменатель на $\cos\alpha$.

:::input
Вычислите $\sin^2 17^\circ + \cos^2 17^\circ + \operatorname{tg}25^\circ\cdot\operatorname{ctg}25^\circ$.
= 2
? $1 + 1 = 2$.
:::

:::input
$\operatorname{tg}\alpha = 2$. Найдите $\frac{\sin\alpha + \cos\alpha}{\sin\alpha - \cos\alpha}$.
= 3
? Делим на $\cos\alpha$: $\frac{2 + 1}{2 - 1} = 3$.
:::

:::input
$\cos\alpha = 0{,}6$, угол в IV четверти. Найдите $\sin\alpha$. Ответ запишите десятичной дробью.
= -0,8
? $\sin^2\alpha = 1 - 0{,}36 = 0{,}64$. В IV четверти синус отрицателен: $-0{,}8$.
:::

## Формулы приведения

Нужны для углов вида $\frac\pi2 \pm \alpha$, $\pi \pm \alpha$, $\frac{3\pi}2 \pm \alpha$, $2\pi - \alpha$. Вместо 32 формул — **правило из двух шагов**:

1. **Название:** с $\pi$ или $2\pi$ («горизонтальная ось») название **сохраняется**. С $\frac\pi2$ или $\frac{3\pi}2$ («вертикальная ось») — меняется на кофункцию: $\sin \leftrightarrow \cos$, $\operatorname{tg} \leftrightarrow \operatorname{ctg}$.
2. **Знак:** считаем $\alpha$ маленьким острым углом, находим четверть **исходного** угла и ставим знак **исходной** функции в этой четверти.

> 💡 **«Правило лошади»:** при $\frac\pi2$ и $\frac{3\pi}2$ (вертикальная ось) кивайте головой вверх-вниз — «да, меняем». При $\pi$ и $2\pi$ (горизонталь) мотайте головой — «нет, не меняем».

---

**Примеры:**
- $\sin(\pi - \alpha) = \sin\alpha$ — II четверть, синус $+$.
- $\cos(\pi + \alpha) = -\cos\alpha$ — III четверть, косинус $-$.
- $\sin\left(\frac\pi2 + \alpha\right) = \cos\alpha$ — меняем на косинус; II четверть, синус $+$.
- $\cos 120^\circ = \cos(180^\circ - 60^\circ) = -\cos60^\circ = -\frac12$.
- $\operatorname{tg} 315^\circ = \operatorname{tg}(360^\circ - 45^\circ) = -1$.

:::quiz
$\cos\left(\frac{3\pi}2 - \alpha\right) = \;?$
- [ ] $\sin\alpha$
- [x] $-\sin\alpha$
- [ ] $\cos\alpha$
- [ ] $-\cos\alpha$
? $\frac{3\pi}{2}$ — меняем на синус. Угол в III четверти, косинус там отрицателен.
:::

:::input
Вычислите $\cos 300^\circ$. Ответ запишите десятичной дробью.
= 0,5
? $\cos(360^\circ - 60^\circ) = \cos60^\circ = 0{,}5$ (IV четверть, косинус $+$).
:::

:::input
Вычислите $\sin 150^\circ$. Ответ запишите десятичной дробью.
= 0,5
? $\sin(180^\circ - 30^\circ) = \sin30^\circ = 0{,}5$.
:::

:::quiz
$\sin(\pi + \alpha) = \;?$
- [ ] $\sin\alpha$
- [x] $-\sin\alpha$
- [ ] $\cos\alpha$
- [ ] $-\cos\alpha$
? С $\pi$ название сохраняется; III четверть — синус минус.
:::

## Формулы сложения и двойного угла

$$\sin(\alpha \pm \beta) = \sin\alpha\cos\beta \pm \cos\alpha\sin\beta$$
$$\cos(\alpha \pm \beta) = \cos\alpha\cos\beta \mp \sin\alpha\sin\beta$$

> ⚠️ У косинуса знак **противоположный**: $\cos(\alpha + \beta)$ — с минусом внутри.

---

### Двойной угол

$$\sin2\alpha = 2\sin\alpha\cos\alpha, \qquad \cos2\alpha = \cos^2\alpha - \sin^2\alpha = 2\cos^2\alpha - 1 = 1 - 2\sin^2\alpha.$$

**Понижение степени:** $\sin^2\alpha = \frac{1 - \cos2\alpha}{2}$, $\cos^2\alpha = \frac{1 + \cos2\alpha}{2}$.

> ⚠️ $\sin2\alpha \ne 2\sin\alpha$! Проверка: $\sin60^\circ = \frac{\sqrt3}{2} \ne 2\sin30^\circ = 1$.

---

**Примеры:**
- $\sin15^\circ\cos15^\circ = \frac12\sin30^\circ = \frac14$.
- $\cos^2 22{,}5^\circ - \sin^2 22{,}5^\circ = \cos45^\circ = \frac{\sqrt2}2$.
- $\sin75^\circ = \sin(45^\circ + 30^\circ) = \frac{\sqrt6 + \sqrt2}{4}$.

:::input
Вычислите $2\sin15^\circ\cos15^\circ$. Ответ запишите десятичной дробью.
= 0,5
? $\sin30^\circ = 0{,}5$.
:::

:::input
Вычислите $1 - 2\sin^2 15^\circ$, умноженное на $\frac{2}{\sqrt3}$.
= 1
? $1 - 2\sin^2 15^\circ = \cos30^\circ = \frac{\sqrt3}{2}$; умножаем на $\frac{2}{\sqrt3}$: $1$.
:::

:::input
Вычислите $\sin20^\circ\cos10^\circ + \cos20^\circ\sin10^\circ$. Ответ запишите десятичной дробью.
= 0,5
? $\sin(20^\circ + 10^\circ) = \sin30^\circ$.
:::

## Простейшие тригонометрические уравнения

| Уравнение | Решение ($k \in \mathbb Z$) |
|---|---|
| $\sin x = a$, $-1 \le a \le 1$ | $x = (-1)^k\arcsin a + \pi k$ |
| $\cos x = a$, $-1 \le a \le 1$ | $x = \pm\arccos a + 2\pi k$ |
| $\operatorname{tg} x = a$ | $x = \operatorname{arctg} a + \pi k$ |

При $a > 1$ или $a < -1$ уравнения $\sin x = a$ и $\cos x = a$ **корней не имеют**.

---

### Частные случаи (знать наизусть)

- $\sin x = 0 \Rightarrow x = \pi k$; $\;\sin x = 1 \Rightarrow x = \frac\pi2 + 2\pi k$; $\;\sin x = -1 \Rightarrow x = -\frac\pi2 + 2\pi k$.
- $\cos x = 0 \Rightarrow x = \frac\pi2 + \pi k$; $\;\cos x = 1 \Rightarrow x = 2\pi k$; $\;\cos x = -1 \Rightarrow x = \pi + 2\pi k$.

**Арки:** $\arcsin a \in \left[-\frac\pi2; \frac\pi2\right]$, $\arccos a \in [0; \pi]$. $\arccos(-a) = \pi - \arccos a$: например, $\arccos\left(-\frac12\right) = \frac{2\pi}3$.

:::steps
**Пример.** Решите $2\cos x - \sqrt3 = 0$.
---
$\cos x = \frac{\sqrt3}{2}$.
---
$\arccos\frac{\sqrt3}{2} = \frac\pi6$.
---
**Ответ:** $x = \pm\frac\pi6 + 2\pi k$, $k \in \mathbb Z$.
:::

> ⚠️ Не забывайте «$+ 2\pi k$» или «$+ \pi k$» — без них ответ неполный.

:::quiz
Сколько корней у уравнения $\sin x = 1{,}5$?
- [x] Ни одного
- [ ] Один
- [ ] Два
- [ ] Бесконечно много
? Синус не бывает больше 1.
:::

:::quiz
Решение уравнения $\cos x = 0$:
- [ ] $x = \pi k$
- [x] $x = \frac\pi2 + \pi k$
- [ ] $x = 2\pi k$
- [ ] $x = \frac\pi2 + 2\pi k$
? Косинус — абсцисса; $x = 0$ в верхней и нижней точках окружности, они повторяются через $\pi$.
:::

:::input
Найдите наименьший положительный корень уравнения $\sin 2x = 1$ в градусах.
= 45
? $2x = 90^\circ + 360^\circ k$, $x = 45^\circ + 180^\circ k$. Наименьший положительный — $45^\circ$.
:::

:::input
Найдите $\arccos\left(-\frac12\right)$ в градусах.
= 120
? $\pi - \frac\pi3 = \frac{2\pi}{3} = 120^\circ$.
:::

## Тригонометрические функции

| Функция | Область определения | Значения | Период | Чётность |
|---|---|---|---|---|
| $y = \sin x$ | $\mathbb R$ | $[-1; 1]$ | $2\pi$ | нечётная |
| $y = \cos x$ | $\mathbb R$ | $[-1; 1]$ | $2\pi$ | чётная |
| $y = \operatorname{tg} x$ | $x \ne \frac\pi2 + \pi k$ | $\mathbb R$ | $\pi$ | нечётная |
| $y = \operatorname{ctg} x$ | $x \ne \pi k$ | $\mathbb R$ | $\pi$ | нечётная |

---

### Период и множество значений

- Период $y = \sin(kx)$ и $y = \cos(kx)$: $\dfrac{2\pi}{|k|}$; период $y = \operatorname{tg}(kx)$: $\dfrac{\pi}{|k|}$.
- Множество значений $y = A\sin x + B$: от $B - |A|$ до $B + |A|$.

**Пример.** $y = 3 - 2\cos x$: $\cos x$ от $-1$ до $1$, значит $y$ от $3 - 2 = 1$ до $3 + 2 = 5$.

:::input
Найдите наибольшее значение функции $y = 5\sin x + 2$.
= 7
? $5\cdot1 + 2 = 7$.
:::

:::input
Найдите наименьшее значение функции $y = 3 - 2\cos x$.
= 1
? При $\cos x = 1$: $3 - 2 = 1$.
:::

:::quiz
Период функции $y = \sin 4x$:
- [ ] $4\pi$
- [ ] $2\pi$
- [x] $\frac\pi2$
- [ ] $\frac\pi4$
? $\frac{2\pi}{4} = \frac\pi2$.
:::

## Тренировка в формате ММТ

**Шпаргалка темы:**
- $\pi = 180^\circ$; точка единичной окружности $(\cos\alpha; \sin\alpha)$.
- $\sin^2\alpha + \cos^2\alpha = 1$, $\operatorname{tg}\alpha = \frac{\sin\alpha}{\cos\alpha}$; знак — по четверти.
- Приведение: с $\pi$ название сохраняется, с $\frac\pi2$ меняется; знак — по исходной функции.
- $\sin2\alpha = 2\sin\alpha\cos\alpha$, $\cos2\alpha = \cos^2\alpha - \sin^2\alpha$.
- $\sin x = a$: $(-1)^k\arcsin a + \pi k$; $\cos x = a$: $\pm\arccos a + 2\pi k$; $\operatorname{tg}x = a$: $\operatorname{arctg}a + \pi k$.

:::input
Вычислите $\sin 750^\circ$. Ответ запишите десятичной дробью.
= 0,5
? $750^\circ = 2\cdot360^\circ + 30^\circ$.
:::

:::input
Вычислите $\operatorname{tg}315^\circ$.
= -1
? $\operatorname{tg}(360^\circ - 45^\circ) = -\operatorname{tg}45^\circ = -1$.
:::

:::input
$\sin\alpha = 0{,}8$, $\alpha$ — тупой угол. Найдите $\cos\alpha$. Ответ запишите десятичной дробью.
= -0,6
? $\cos^2\alpha = 0{,}36$; тупой угол — II четверть, косинус отрицателен.
:::

:::input
Вычислите $\cos^2 75^\circ - \sin^2 75^\circ$, умноженное на $\frac{2}{\sqrt3}$.
= -1
? $\cos150^\circ = -\frac{\sqrt3}{2}$; умножаем на $\frac{2}{\sqrt3}$: $-1$.
:::

:::quiz
Множество значений функции $y = 4\cos x - 1$:
- [ ] $[-1; 4]$
- [x] $[-5; 3]$
- [ ] $[-4; 4]$
- [ ] $[-3; 5]$
? $\cos x$ от $-1$ до $1$: $y$ от $-4 - 1 = -5$ до $4 - 1 = 3$.
:::
