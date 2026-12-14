# Clona RealtyCalendar → Espace (studiu 14.12.2026, doar citire)

## Cadru general
- Meniu lateral stânga (alb, ~140px): Календарь, Гости и брони, Партнеры, Менеджер каналов, Статистика, Отчеты, Залоги; jos: Настройки, База знаний, Обновления.
- Bară sus: logo, telefoane suport, clopoțel, Корзина, „+ Добавить…” (Добавить объект / Добавить расход), cont.
- Font Ubuntu/Roboto, fundal alb, linkuri albastre #0d6efd-like.

## Calendar „шахматка”
- Bară: Сегодня | Ноябрь | Декабрь, 2026 | Январь, 2027 | 📅 ; „По параметрам”, „На карте”, „Вид календаря” (filtre Бронь/Отмена/Заявка/Удалено/Архив + mod Брони/Партнеры/Групповое редактирование цен).
- Coloana nume ~190px: căutare „Поиск по ID, названию”, nume albastre 11px bold + iconiță plic. Paginare 50 obiecte/pagină.
- Celule 29×27 px. Antet: lună mică, zi a săptămânii (пн) deasupra numărului; sb/vs roșii.
- Zi liberă = prețul (ex. 1000) în celulă, 10–11px.
- Bară rezervare: zile întregi (de la ziua sosirii până în ziua dinaintea plecării), culoarea rezervării cu 50% transparență, colțuri drepte, separator 2px stânga.
  - Text 10px închis (nume/notă), un rând, tăiat.
  - Datoria: etichetă albă cu cifre roșii 8px, jos-dreapta, lipicioasă.
  - Indicator plată: linie albă 2px jos, se umple cu verde #7ED321 proporțional cu plata.
  - Insigne mici: „A” (sursă Airbnb în cerc), ✅ (achitat).
- Culori (implicit): Заявка verde, Бронь roșu, Отменено gri, Удалено albastru; plus culoare aleasă pe fiecare rezervare (albastru deschis, mov, galben, maro, negru, bej…).
- Rând activ evidențiat portocaliu deschis la hover.
- Click pe bară → fișă mică: „Бронь”, perioada, „Суток: 13”, sumă „14300 L”, notă, butoane Редактировать / Удалить.

## Formular „Редактирование”
- Sus: Объект размещения (select). File: Информация | Сообщения | История брони.
- Stânga: Статус, Источник, Заезд (dată + oră:min), Выезд (dată + oră:min) „Итого: 13 суток”, Цвет и иконка, Примечание к брони, Телефон, Имя, Эл. почта (+ trimite confirmare), Доп. телефон, Файлы.
- Dreapta (blocuri gri): Цена за сутки / Сумма за N суток / Комиссия площадки; Оплачено (Добавить платеж / Вернуть платеж); Залог (Добавить / Вернуть-Оштрафовать); Онлайн-договор.
- Jos: Сохранить изменения | Отменить.

## Гости и брони
- File: Заезды/Выезды | Гости | Брони. Filtre: perioadă, По дням / По объектам, Все / Заезды / Выезды, căutare.
- Listă pe zile: săgeată (sosire portocalie → / plecare albastră ←), „Сегодня”, ora; pătrat culoare; obiect, perioadă (link), notă, „+ комментарий”, „+ файлы”; telefon, sursă, Звонок, Чат, „+ документы гостя”; suma (L/zi), datorie (punct portocaliu), „Залог не создан”.

## Alte secțiuni
- Партнеры: link public cu graficul de ocupare; listă parteneri; Черный список.
- Менеджер каналов: obiecte cu lot și canale conectate.
- Статистика: Финансы/Источники/Оплаты/Расходы; grafic venit/cheltuieli; tabel pe obiecte (venit, ADR, ocupare %).
- Отчеты: Статистика/Источники/Платежи/Расходы/Отчеты/Чеки; Доход, Расход, Комиссия, Прибыль, Загрузка, ADR, Ср. сут. доход.
- Залоги: cine nu a depus depozit (obiect, perioadă, sumă).
- Настройки: Мой профиль, Цвета и размер; Агентство (Баланс, Контакты, Сотрудники, Интеграции, Категории и списки); Брони и объекты (Уведомления, Сезоны, Ограничения, Источники, Менеджер каналов, Шаблоны писем, Автосообщения, Правила проживания, Модуль бронирования).
- „Цвета и размер”: culori implicite pe stare; Занятость (с начала дня), Размер клеток, Цвет фона, Левая граница (с сегодняшней даты), Объектов на странице 50; bife: linie roșie azi, linii verticale, prețuri în celule, prescurtare preț, datorie pe grafic, indicator plată, surse.

## Stare clonă (15.12.2026, live pe espace.md)
Făcut, în aspectul alb (implicit):
- Carcasa RC: meniul din stânga, bara de sus (Корзина, + Добавить…, cont).
- Calendarul: celule 29 px, rândul cu luna, prețuri, datorie, linia de plată, plic, căutare, 50/pagină, bara cu lunile, „Вид календаря”, selectare la hover (coloană + rând + celulă).
- Fișa mică la click pe rezervare sau obiect; fereastra „Редактирование” (cu fișiere).
- Pagini: Гости и брони (Заезды/Выезды, Гости, Брони), Партнеры + Черный список, Менеджер каналов (iCal), Статистика, Отчеты, Залоги, Настройки pe 2 coloane.
- Fișa obiectului cu cele 9 file RC; „Добавление расхода”.

Rămas diferit:
- Channel manager doar prin iCal.
- Corzina = anulări (ștergerea e definitivă).
- Contractul se deschide în fișa detaliată.
- Pe telefon, meniul se deschide cu ☰.
