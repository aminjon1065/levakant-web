# Глоссарий и лист вычитки (RU / TG / EN)

Таджикский и английский тексты — черновики. Этот файл нужен носителю-редактору: сначала закрепить термины, потом вычитывать строки в `messages/tg.json`, `messages/en.json` и данные проекта (`tools/i18n/reference-dict.json`, `tools/i18n/data-overrides.json`).

После правки сообщений запустить `pnpm test` (совпадение ключей и аргументов между языками) и `pnpm test:e2e` (на страницах `/tg` и `/en` не остаётся русского).

## 1. Закреплённые термины

| Понятие | RU | TG | EN | Примечание |
|---|---|---|---|---|
| Верхний жилой уровень | мансардный уровень, коротко «мансарда» | сатҳи мансардӣ, «мансарда» | attic level, «attic» | Уровень никогда не называется «пентхаус». Об английском слове — вопрос 3.1 |
| Зона на плане верхнего уровня | зона «Пентхаус» | минтақаи «Пентхаус» | “Penthouse” zone | Всегда в кавычках и с прописной: это подпись на плане проекта |
| Вид квартиры сверху в 3D-доме | «Квартира в разрезе» | «Хона дар буриш» | “Apartment cutaway” | Не «войти в квартиру»: интерьера в модели нет |
| Возврат из разреза квартиры | «Вернуться к этажу» | «Бозгашт ба ошёна» | “Back to the floor” | |
| Этаж в 3D с отсечённым верхом | этаж в разрезе | ошёна дар буриш | floor in section | |
| Свободные этажи | свободные этажи | ошёнаҳои холӣ | available floors | В EN не «free floors» |
| Тип квартиры | 1-, 2-, 4-комнатная | як-, ду-, чорҳуҷрагӣ | 1-, 2-, 4-room | В EN не «bedroom»: двухкомнатная — это одна спальня |
| Рассрочка | рассрочка | насия | instalments | |
| Застройщик | застройщик | сохтмончӣ | developer | |
| Юридическое лицо | юридическое лицо | шахси ҳуқуқӣ | legal entity | |
| Документ не опубликован | «Ожидается», с датой — «Ожидается · IV кв. 2026» | «Интизор», «Интизор · ч. IV 2026» | “Pending”, “Expected · Q4 2026” | См. вопросы 2.3 и 2.4 |

## 2. Вопросы к редактору таджикского

1. **«Хона».** Сейчас слово означает и квартиру («Хонаҳо 35–134 м²»), и дом («Хона барои оилаатон», «Хонаро дар 3D омӯзед»). Нужно решить, как различать квартиру и дом: «хона» и «бино», «квартира», «манзил» — и провести единообразно.
2. **«Мубодила»** на кнопке «Поделиться» (`apartments.share`). Проверить, так ли говорят о пересылке ссылки.
3. **«Интизор»** как статус документа (`trust.pending`, `trust.pendingBy`). Возможно, нужна форма вроде «интизор меравад».
4. **«ч. IV 2026»** как «IV квартал» (`trust.q42026`, `hero.completionQ42028`). Проверить сокращение.
5. **Заголовки из двух частей.** Вторая часть набирается золотым курсивом. В русском акцент стоит на смысловом слове, в таджикском он попал на другое место. Проверить пары:
   - `building.exploreTheBuilding` + `building.in3d`: «Хонаро» + «дар 3D омӯзед»;
   - `contact.pickForYou` + `contact.forYourBudget`: «Мувофиқи буҷаатон» + «2–3 хона интихоб мекунем»;
   - `about.whyItS` + `about.easyToLiveHere`, `location.inTheHeart` + `location.ofLevakant`, `trust.builtBy` + `trust.akaiMuMin`;
   - остальные пары: `price.prices` + `andInstalments`, `apartments.layouts` + `andAreas`, `lifestyle.courtyardGreenery` + `andLight`, `lifestyle.sunlight` + `inYourWindows`, `gallery.theBuilding` + `inDetail`, `arch.theFaAde` + `quietClassic`, `commerce.twoLevelsForBusiness` + `andServices`.
6. **Строки, написанные при исправлениях P0** (не носителем, проверить в первую очередь):
   - `contact.aManagerWillReply`
   - `building.enterIn`, `building.enterExit`, `building.glHintInside`, `building.glHintApt`
   - `building.exploreLead` (фрагмент «хонаро дар буриш бинед»)
   - `building.planPhK`, `apartments.optPh`, `contact.apartmentWithPenthouseZone`
   - `trust.pendingBy`, `trust.legalEntity`
   - `apartments.sunTitle`, `apartments.sunJun`, `apartments.sunSep`, `apartments.sunDec`, `apartments.sunEnds`, `apartments.sunShow` (таблица солнца в карточке квартиры)
   - `meta.aptDescription` (описание ссылки на планировку в мессенджере)
7. **Строки второго прохода (28 ноября 2026 г.)** — тоже не носителем:
   - `hero.line1`, `hero.line2`, `hero.line3` — заголовок первого экрана: «Хонаи равшан / дар маркази Левакант — / барои оилаи шумо.» Здесь снова вопрос 2.1: «хона» как дом;
   - `building.aboutModel`, `building.touchHint`, `lifestyle.sunHow`, `apartments.illustrativeModel`.
   Заголовок и строки «от … сомони», «в рассрочку от … в месяц» попадают на картинки предпросмотра ссылок (`public/og/tg/`): после правки этих строк запустить `pnpm og`.
8. **«Один день в квартире» (28 ноября 2026 г.)** — не носителем:
   - `building.enterIn` («Як рӯз дар хона»), `building.glHintApt`, `building.glHintInside` — переписаны;
   - `building.dayDate`, `dayTimeOf`, `dayTimeAria`, `dayMoments`, `dayBest`, `dayBreakfast`, `dayHomework`, `daySunset`, `daySide`, `daySideWest`, `daySideEast`;
   - `building.dayNow`, `dayNowNone`, `daySumK`, `daySumNone`, `daySumPeak`, `dayDurHM`, `dayDurH`, `dayDurM`;
   - `building.dayMethod`, `dayMethodTyp` — пояснение к расчёту. Проверить термины: «болопӯшҳо» (перекрытия), «шишабандии балконҳо» (остекление балконов), «рӯшноӣ пароканда аст» (свет рассеянный);
   - `apartments.dayOpen`.

## 3. Вопросы к редактору английского

1. **«Attic».** Слово точное, но звучит как «чердак» и удешевляет самые дорогие квартиры дома. Варианты: «mansard level», «top level», «upper level». Решение за владельцем и редактором. Сейчас везде единообразно «attic» — и в сообщениях, и в данных проекта.
2. **«Split by floor» / «Reassemble»** (`building.exExplode`, `building.exAssemble`). Проверить естественность; в лиде секции используется «take it apart floor by floor».
3. **«Akai Mu’min»** как имя застройщика. Когда появится юридическое лицо (`DEVELOPER_LEGAL_EN`), проверить, как подавать обращение «акаи» в английском.
4. **Заголовок первого экрана** (`hero.line1–3`): «A bright home / in central Levakant — / for your family.» Проверить, не лучше ли «A light-filled home».
5. **Строки второго прохода:** `building.aboutModel`, `building.touchHint`, `lifestyle.sunHow`, `apartments.illustrativeModel`.
   **«A day in the apartment»:** `building.enterIn`, `glHintApt`, `glHintInside`, все ключи `building.day*`, `apartments.dayOpen`. Проверить «Homework» как подпись момента дня и «the light is diffuse».
6. **Строки, изменённые при исправлениях P0:** `contact.aManagerWillReply`, `building.enterIn`, `building.enterExit`, `building.glHintInside`, `building.glHintApt`, `building.exploreLead`, `building.planPhK`, `apartments.optPh`, `apartments.freeFloorsPick`, `trust.pendingBy`, `apartments.sunTitle`, `apartments.sunEnds`, `apartments.sunShow`, `meta.aptDescription`.

## 4. Что не входит в вычитку текста

- Имена ключей (`architecturalRenderingConceptDes`, `faAde`) обрезаны автогенерацией. Это технический долг, на тексты не влияет.
- Цены, сроки и условия оплаты задаются в `src/content/pricing.ts`, а не в сообщениях.
