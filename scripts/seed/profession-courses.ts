// The farmers' two courses as a profession's courses (Trello #27): a part of «Агроекология и
// растителна защита» (081105), II степен, under the farmers' project. Hours from the old site's
// course pages («150 учебни часа за 19 дни: теория 76 часа, практика 74 часа»), days included; the ten subjects
// from Figma's course page (577:5834), the same in both courses as in the brochure. The document
// stays the old site's text («Удостоверение 3-37 на МОН …»), and its form number is «Образец».

export const professionCourses = [
  {
    slug: 'inovatsii-i-ekologichni-praktiki-v-rastitelnata-zashtita',
    profession: '081105',
    degree: 'II',
    scope: 'part',
    formNumber: '3-37',
    hours: { total: 150, theory: 76, practice: 74, days: 19 },
  },
  {
    slug: 'ustoychivo-upravlenie-ekologia-i-inovatsii-v-zemedelskite-stopanstva',
    profession: '081105',
    degree: 'II',
    scope: 'part',
    formNumber: '3-37',
    hours: { total: 50, theory: 25, practice: 25, days: 7 },
  },
] as const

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
