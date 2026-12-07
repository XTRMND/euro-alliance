// The farmers' two courses as a profession's courses (Trello #27): a part of «Агроекология и
// растителна защита» (081105), II степен, under the farmers' project. Hours from the old site's
// course pages («150 учебни часа за 19 дни: теория 76 часа, практика 74 часа»), days included; the ten subjects
// from Figma's course page (577:5834), the same in both courses as in the brochure. The document
// stays the old site's text («Удостоверение 3-37 на МОН …»), and its form number is «Образец».
// The 150 h course's page (577:5834 / 579:5406) is the one course page with frames: its highlighted
// phrase and its notebook are Figma's copy (its participants are in the course fixture, from
// scripts/import/course-pages.json). The 50 h course has none yet.

import { longText } from '@/seed/professions'

export const professionCourses = [
  {
    slug: 'inovatsii-i-ekologichni-praktiki-v-rastitelnata-zashtita',
    profession: '081105',
    degree: 'II',
    scope: 'part',
    formNumber: '3-37',
    hours: { total: 150, theory: 76, practice: 74, days: 19 },
    highlight: 'растителната защита',
    longText: longText([
      { h2: 'За курса' },
      {
        p: 'Професионален курс за земеделски стопани по проект, финансиран по Стратегическия план за развитието на земеделието и селските райони 2023–2027 г. Курсът е по част от професията «Агроекология и растителна защита».',
      },
      { h3: 'Какво е включено' },
      {
        ul: [
          '**Безплатно обучение** — присъствено, 150 учебни часа.',
          '**Настаняване в хотел, изхранване и кафе-паузи**',
        ],
      },
      { p: 'Предметите и часовете са в учебната програма по-долу.' },
      { quote: 'Препоръчителен за млади фермери!' },
    ]),
  },
  {
    slug: 'ustoychivo-upravlenie-ekologia-i-inovatsii-v-zemedelskite-stopanstva',
    profession: '081105',
    degree: 'II',
    scope: 'part',
    formNumber: '3-37',
    hours: { total: 50, theory: 25, practice: 25, days: 7 },
  },
]

export const farmersSubjects = [
  'Икономика и предприемачество',
  'Конвенционално и биологично земеделие',
  'Агробиология и агроклиматология',
  'Основни болести',
  'Основни неприятели',
  'Основни плевели',
  'Основи на растителната защита',
  'Иновации и добри практики',
  'Цифрови технологии и оптимизиране на дейности',
  'Учебна практика',
]
