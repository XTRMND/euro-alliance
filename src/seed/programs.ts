import type { CourseTopic } from '@/lib/courses'
import { destinations } from '@/lib/destinations'
import { slugify } from '@/lib/slug'
import { longText } from './professions'

// The English language programs (130:1993 adults, 159:1993 students) with their textbook systems
// and certificates: copy from the approved Figma file. Other languages have no frames and no
// copy, so they aren't seeded. Courses on these pages come from the Courses collection.

type Part = string | { text: string; url: string }

/** A rich text value of one paragraph per argument, for FAQ answers. */
export function richText(...paragraphs: Part[][]) {
  const text = (value: string) => ({
    type: 'text',
    text: value,
    format: 0,
    style: '',
    mode: 'normal',
    detail: 0,
    version: 1,
  })
  return {
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: paragraphs.map((parts) => ({
        type: 'paragraph',
        format: '',
        indent: 0,
        version: 1,
        direction: 'ltr',
        textFormat: 0,
        children: parts.map((part) =>
          typeof part === 'string'
            ? text(part)
            : {
                type: 'link',
                fields: { linkType: 'custom', url: part.url, newTab: false },
                format: '',
                indent: 0,
                version: 3,
                direction: 'ltr',
                children: [text(part.text)],
              },
        ),
      })),
    },
  }
}

export const textbookSystems = [
  {
    name: 'New Total English',
    kicker: 'Longman',
    count: '6',
    countLabel: 'нива',
    description:
      'Съвременна учебна система за средношколци и възрастни, съобразена с Общата европейска езикова рамка. Практически насочена, с ясни стъпки «Аз мога» във всеки урок. Всяка книга има 10–12 теми с граматика, лексика, произношение и писмени упражнения.',
    levels: [
      'Beginner',
      'Elementary',
      'Pre-Intermediate',
      'Intermediate',
      'Upper-Intermediate',
      'Advanced',
    ],
    strip: { label: 'Включено', note: 'DVD към всеки учебник и CD към учебната тетрадка' },
  },
  {
    name: 'SpeakOut',
    kicker: 'BBC',
    count: '6',
    countLabel: 'нива',
    description:
      'Курс по разговорен английски с видео съдържание от Би Би Си. Говоренето е на преден план, а четенето, писането и слушането се развиват систематично през целия курс.',
    levels: [
      'Starter',
      'Elementary',
      'Pre-Intermediate',
      'Intermediate',
      'Upper-Intermediate',
      'Advanced',
    ],
    strip: { label: 'Включено', note: 'DVD с видео материали в края на всяка единица' },
  },
  {
    name: 'Team Together',
    kicker: 'За най-малките ученици',
    count: '6',
    countLabel: 'нива',
    description:
      'Курс в шест нива с ярки идеи, забавни истории, песни и занимания, които дават на децата увереност да учат английски.',
    levels: ['Ниво 1', 'Ниво 2', 'Ниво 3', 'Ниво 4', 'Ниво 5', 'Ниво 6'],
    strip: { label: 'Фокус', note: 'говорене, слушане, забавления, игри' },
  },
  {
    name: 'Wider World',
    kicker: 'III–VII клас',
    count: '5',
    countLabel: 'нива',
    description:
      'Съвременна система, която отразява живота на днешните тийнейджъри. Предлага разнообразни упражнения за различните стилове на учене.',
    levels: ['Starter', 'Wider World 1', 'Wider World 2', 'Wider World 3', 'Wider World 4'],
  },
  {
    name: 'Gold Experience',
    kicker: '8–12 клас',
    count: 'C1',
    countLabel: 'до ниво',
    description:
      'Подготвя учениците от горен курс за изпитите в Кеймбридж, като изгражда трайни езикови и реални умения.',
    levels: ['до C1 Advanced (второ издание)'],
    strip: { label: 'Цел', note: 'изпитите в Кеймбридж' },
  },
] as const

export const certificates = [
  {
    name: 'First Certificate in English',
    issuer: 'Cambridge ESOL',
    code: 'FCE',
    prep: 'Complete First',
  },
  {
    name: 'Certificate in Advanced English',
    issuer: 'Cambridge ESOL',
    code: 'CAE',
    prep: 'Complete Advanced',
  },
  {
    name: 'Certificate of Proficiency in English',
    issuer: 'Cambridge ESOL',
    code: 'CPE',
    prep: 'New Proficiency Gold',
  },
  {
    name: 'International English Language Testing System',
    issuer: 'Международен изпит',
    code: 'IELTS',
    // Their site's preparation book (the user: reconcile against their site, 02.11.2026).
    prep: 'Focus On IELTS',
  },
] as const

const levelTest = destinations.levelTest.href

const shared = {
  hero: {
    heading: 'Английски език',
    highlight: 'език',
    ctas: [
      { label: 'Виж предстоящите курсове', destination: 'languageCourses' },
      { label: 'Направи входния тест', destination: 'levelTest' },
    ],
  },
  upcoming: {
    heading: 'Курсове по английски',
    linkLabel: 'Всички курсове по английски',
  },
  notebook: {
    title: 'Първи думи',
    highlight: 3,
    phrases: [
      { phrase: 'Hello!', translation: 'Здравей!' },
      { phrase: 'How are you?', translation: 'Как си?' },
      { phrase: 'Nice to meet you.', translation: 'Приятно ми е.' },
    ],
  },
}

const systemsBlock = (systems: number[]) => ({
  blockType: 'textbookSystems',
  heading: 'Учебни системи и нива',
  lead: 'Обучението следва Общата европейска езикова рамка. Не знаете от кое ниво да започнете? Безплатният входен тест ще ви покаже.',
  systems,
  link: { label: 'Направи безплатния входен тест', destination: 'levelTest' },
  columns: 'two',
})

const certificatesBlock = {
  blockType: 'certificates',
  heading: 'Международни сертификати',
  lead: 'Подготовка за изпитите в хартиен и компютърен формат, за преминалите езиково обучение. Под всеки изпит е учебната система, по която се подготвяме.',
}

const certificatesFaq = {
  question: 'Подготвяте ли за международни сертификати?',
  answer: richText(['Да: FCE, CAE и CPE на Cambridge и IELTS, в хартиен и компютърен формат.']),
}

export const englishPrograms = [
  {
    title: 'Английски език за възрастни',
    type: 'language',
    language: 'english',
    audience: 'adults',
    ...shared,
    hero: {
      ...shared.hero,
      lead: 'Групови и индивидуални курсове, присъствено в Пловдив или онлайн.',
    },
    systems: ['New Total English', 'SpeakOut'],
    sections: [
      {
        blockType: 'features',
        heading: 'Как можете да учите',
        items: [
          { title: 'Групово обучение', text: 'Групови курсове присъствено в Пловдив или онлайн.' },
          {
            title: 'Индивидуално обучение',
            text: 'Ускорено и конкретизирано обучение според вашите нужди.',
          },
          {
            title: 'Фирмено обучение',
            text: 'Индивидуални програми за фирмено и специализирано обучение.',
          },
          {
            title: 'Признаване на ниво',
            text: 'Изпит пред комисия от преподаватели и сертификат за постигнатото ниво.',
          },
        ],
      },
      'systems',
      certificatesBlock,
      {
        blockType: 'faq',
        heading: 'Често задавани въпроси',
        items: [
          {
            question: 'Как да разбера нивото си?',
            answer: richText([
              'Направете ',
              { text: 'безплатния входен тест', url: levelTest },
              '. Резултатът показва от кое ниво да започнете.',
            ]),
          },
          {
            question: 'Мога ли да платя с ваучер от Агенцията по заетостта?',
            // Figma's answer also promised help with the documents, which their site doesn't.
            answer: richText([
              'Да, ако курсът е одобрен за обучение с ваучер от Агенцията по заетостта.',
            ]),
          },
          {
            question: 'Получавам ли документ след курса?',
            answer: richText(['Да, удостоверение за завършен курс.']),
          },
          certificatesFaq,
        ],
      },
    ],
  },
  {
    title: 'Английски език за ученици',
    type: 'language',
    language: 'english',
    audience: 'students',
    ...shared,
    hero: {
      ...shared.hero,
      lead: 'Целогодишни езикови курсове за ученици от 1 до 12 клас и индивидуално обучение.',
    },
    systems: ['Team Together', 'Wider World', 'Gold Experience'],
    sections: [
      {
        blockType: 'features',
        heading: 'Как можете да учите',
        items: [
          {
            title: 'Целогодишни групи',
            text: 'Малки групи по паралелни училищни програми, от 1 до 12 клас.',
          },
          {
            title: 'Индивидуално обучение',
            text: 'Ускорено и конкретизирано обучение според нуждите на ученика.',
          },
          {
            title: 'Уроци, състезания, проекти',
            text: 'Занимателни уроци, състезания и проекти през годината.',
          },
          { title: 'Сертификати', text: 'Подготовка за изпитите на Cambridge и IELTS.' },
        ],
      },
      'systems',
      certificatesBlock,
      {
        blockType: 'faq',
        heading: 'Често задавани въпроси',
        items: [
          {
            question: 'Как да разбера нивото на детето?',
            answer: richText([
              'Направете ',
              { text: 'безплатния входен тест', url: levelTest },
              '. Резултатът показва от кое ниво да започне.',
            ]),
          },
          {
            question: 'Курсовете целогодишни ли са?',
            // Their students' page: «целогодишно (от октомври до юни)», and summer courses.
            answer: richText([
              'Да, от октомври до юни. През лятото има и летни курсове: преговорни или за покриване на ниво.',
            ]),
          },
          {
            question: 'Има ли индивидуално обучение?',
            answer: richText(['Да, според нуждите на ученика.']),
          },
          certificatesFaq,
        ],
      },
    ],
  },
] as const

export { systemsBlock }

// The programs that have one page each, with the course-page hero: copy from the approved Figma
// frames (Vouchers 236:3391, Professions 236:3667, Teachers 237:3686, Farmers 237:3973, Computer
// courses 258:3937, Translations 171:2511). Their course cards in Figma are example data: the pages list real
// courses from the Courses collection.

const voucherCard = (card: {
  kicker: string
  name: string
  count: string
  description: string
  levels: string[]
  strip: { label: string; note: string }
}) => ({
  ...card,
  countLabel: 'курса',
  levels: card.levels.map((level) => ({ level })),
})

// «Как да кандидатствате за безплатен ваучер» (909:1519, 915:6486): one island on «Компютърно
// обучение» and on «Обучение с ваучери» (the user, 10.12.2026; Trello #56, #60), in the old site's
// words (euro-alliance.net/Vouchers). The seed gives both pages this one text; in the CMS each
// page then has its own section. The button opens the Employment Agency's site in a new tab (the
// old site's link «Агенцията»); the window's address bar shows the site's name.
const voucherIsland = {
  blockType: 'steps' as const,
  layout: 'window' as const,
  heading: 'Как да кандидатствате за безплатен ваучер',
  highlight: 'безплатен ваучер',
  lead: 'ЕВРО-АЛИАНС ООД има сключено споразумение с Агенция по заетостта за обучения с ваучери.',
  callout: {
    heading: 'Внимание!',
    text: 'Преди да кандидатствате първо се свържете с ЕВРО-АЛИАНС ООД за съгласуване на вашето обучение! Тел.: 0886 601 108, e-mail: office@euro-alliance.net',
    cta: { label: 'Обучение с ваучери', url: 'https://www.az.government.bg/bg/' },
  },
  items: [
    { title: 'На страницата на Агенцията натиснете на „Заяви ваучер за обучение тук!“' },
    { title: 'Следвайте указанията във формуляра за кандидатстване' },
    { title: 'За доставчик на обучение изберете ЕВРО-АЛИАНС ООД' },
    { title: 'Попълнете изискуемите полета и подайте електронно заявлението' },
    {
      title:
        'В срока определен от Агенция по заетостта ще получите одобрение или отказ за издаването на ваучер.',
    },
  ],
}

export const singlePrograms = [
  {
    title: 'Обучение с ваучери',
    type: 'vouchers',
    hero: {
      heading: 'Обучение с ваучери',
      highlight: 'ваучери',
      lead: 'По програма на Агенцията по заетостта: «Развитие на човешките ресурси» 2021–2027, Национален план за възстановяване и устойчивост и Фонд за справедлив преход. Споразумение № ДОб-3-00501 #3 от 6 ноември 2025 г.',
      ctas: [
        { label: 'Съгласувайте обучението', destination: 'voucherInquiry' },
        { label: 'Как да кандидатствате', anchor: 'kak-da-kandidatstvate' },
      ],
      sticker: 'corporate',
      countBubble: { value: '6', label: 'курса' },
    },
    upcoming: { heading: 'Курсове с ваучер' },
    sections: [
      {
        blockType: 'systemCards',
        heading: 'Предлагани обучения',
        lead: 'Обученията с ваучер, одобрени по споразумението с Агенцията по заетостта.',
        columns: 'one',
        cards: [
          voucherCard({
            kicker: 'Ключова компетентност 2',
            name: 'Многоезикова компетентност',
            count: '4',
            description: 'Английски език, 300 учебни часа, учебна система Roadmap (Pearson).',
            levels: [
              'Нива A1, A2, B1 · присъствено, Пловдив, ул. Самара №13',
              'Нива A1, A2, B1 · дистанционно синхронно',
              'Нива A2, B1, B2 · дистанционно синхронно',
              'Нива B1, B2, C1 · дистанционно синхронно',
            ],
            strip: { label: 'Учебник', note: 'Roadmap (Pearson)' },
          }),
          voucherCard({
            kicker: 'Ключова компетентност 4',
            name: 'Цифрова компетентност',
            count: '2',
            description:
              'Общи дигитални умения по европейската рамка DigComp, дистанционно синхронно обучение.',
            levels: [
              'Базово ниво (DigComp 1 и 2) · 55 учебни часа',
              'Средно ниво (DigComp 3 и 4) · 45 учебни часа',
            ],
            strip: { label: 'Форма', note: 'дистанционно синхронно' },
          }),
        ],
      },
      // The same island as on «Компютърно обучение» (915:6486, Trello #60), in the old site's words.
      { ...voucherIsland, anchor: 'kak-da-kandidatstvate' },
    ],
  },
  {
    title: 'Професии и специалности',
    type: 'vocational',
    hero: {
      heading: 'Професии и специалности',
      highlight: 'специалности',
      lead: 'Центърът за професионално обучение към ЕВРО-АЛИАНС е лицензиран от НАПОО през 2003 г. Нов списък с професии от 2026 г., с придобиване на първа, втора или трета степен на професионална квалификация.',
      ctas: [
        { label: 'Попитайте за професия', destination: 'otherInquiry' },
        { label: 'Изпити за квалификация', anchor: 'izpiti' },
      ],
      sticker: 'professional',
      countBubble: { value: '20', label: 'професии' },
    },
    sections: [
      {
        blockType: 'professions',
        heading: 'Нов списък с професии от 2026 г.',
        lead: 'Двадесет професии в пет професионални направления.',
      },
      {
        blockType: 'exams',
        anchor: 'izpiti',
        heading: 'Изпити за придобиване на квалификация',
        lead: 'Списък на обявените изпити за професионална квалификация.',
      },
    ],
  },
  {
    title: 'Педагогически специалисти',
    type: 'teachers',
    // Every text is the old site's (euro-alliance.net/Professional-Education/Pedagogical-specialists;
    // the lead is its homepage's line), changed only in case, dashes and spacing (Trello #52).
    hero: {
      heading: 'Педагогически специалисти',
      highlight: 'специалисти',
      lead: 'По одобрени от МОН програми за педагогически кадри с придобиване на кредити',
      ctas: [
        { label: 'Заявете обучение', destination: 'otherInquiry' },
        { label: 'Всички {брой} програми', anchor: 'programi' },
      ],
      sticker: 'teaching',
      countBubble: { value: '29', label: 'програми' },
    },
    sections: [
      {
        blockType: 'richText',
        layout: 'notebook',
        // Books and an apple; the globe is the hero's (one sticker, one meaning).
        sticker: 'teachers',
        body: longText([
          { h2: '{брой} одобрени програми' },
          {
            p: 'Програми за обучение на: учители, директори, възпитатели, психолози, логопеди, педагогически съветници.',
          },
          {
            ul: [
              'Групово обучение – от 10 до 25 лица (според вида на програмата).',
              'Хорариум на програмите – 16, 18, 32 или 48 учебни часа.',
            ],
          },
          {
            p: 'Програмите за обучение предоставят на педагогическите специалисти 1, 2 или 3 кредита. Преминалите обучение получават Удостоверение с присъдени брой кредити по Наредба\u00a012 / 01.09.2016\u00a0г.',
          },
          { quote: '1, 2 или 3 кредита' },
        ]),
      },
      {
        blockType: 'steps',
        layout: 'board',
        heading: 'Обучения за педагогически специалисти',
        highlight: 'педагогически специалисти',
        callout: { cta: { label: 'Заявете обучение', destination: 'otherInquiry' } },
        // Does the third still run? A question for the client (CLAUDE.md § 12); the office can
        // delete the row.
        items: [
          { title: 'Обучения на място' },
          { title: 'Изнесени обучения' },
          { title: 'Безплатно обучение по ОП Наука и образование за интелигентен растеж' },
        ],
      },
      {
        blockType: 'teacherProgrammes',
        anchor: 'programi',
        heading: 'Списък на програмите',
        highlight: 'програмите',
      },
    ],
  },
  {
    title: 'Обучение за земеделци',
    type: 'farmers',
    hero: {
      heading: 'Обучение за земеделци',
      highlight: 'земеделци',
      lead: 'Безплатни курсове за част от професията «Агроекология и растителна защита» по проект към Стратегическия план за развитие на земеделието и селските райони 2023–2027.',
      ctas: [
        { label: 'Заявете участие', destination: 'otherInquiry' },
        { label: 'Кой може да участва', anchor: 'uchastie' },
      ],
      sticker: 'farming',
      countBubble: { value: '2', label: 'курса' },
    },
    sections: [
      {
        blockType: 'systemCards',
        heading: 'Курсове за част от професията',
        lead: 'Документ при завършване: удостоверение 3-37 на МОН за завършен курс по част от професията.',
        columns: 'one',
        cards: [
          {
            kicker: 'Препоръчителен за млади фермери',
            name: 'Иновации и екологични практики в растителната защита',
            count: '150',
            countLabel: 'часа',
            description: 'Професионален курс за съвременното земеделско стопанство.',
            levels: [
              { level: '19 дни, присъствено обучение' },
              { level: 'Теория 76 часа, практика 74 часа' },
              { level: 'Удостоверение 3-37 на МОН' },
            ],
            strip: { label: 'Безплатно', note: 'настаняване, изхранване, пътуване и транспорт' },
          },
          {
            kicker: 'Кратък курс',
            name: 'Устойчиво управление, екология и иновации в стопанствата',
            count: '50',
            countLabel: 'часа',
            description: 'Професионален курс за земеделски стопани и работещи в стопанствата.',
            levels: [
              { level: '7 дни, присъствено обучение' },
              { level: 'Теория 25 часа, практика 25 часа' },
              { level: 'Удостоверение 3-37 на МОН' },
            ],
            strip: { label: 'Безплатно', note: 'настаняване, изхранване, пътуване и транспорт' },
          },
        ],
      },
      {
        blockType: 'indexCards',
        anchor: 'uchastie',
        heading: 'Участие',
        cards: [
          {
            title: 'Учебна програма',
            marker: 'number',
            count: 'bubble',
            countLabel: 'предмета',
            rows: [
              { text: 'Икономика и предприемачество' },
              { text: 'Конвенционално и биологично земеделие' },
              { text: 'Агробиология и агроклиматология' },
              { text: 'Основни болести, неприятели и плевели' },
              { text: 'Основи на растителната защита' },
              { text: 'Иновации и добри практики' },
              { text: 'Цифрови технологии и оптимизиране на дейности' },
            ],
          },
          {
            title: 'Кой може да участва',
            marker: 'check',
            count: 'bubble',
            countLabel: 'условия',
            rows: [
              {
                text: 'Регистрирани земеделски стопани с актуална регистрация в ОД «Земеделие» или общинската служба по земеделие',
              },
              {
                text: 'Наети по трудов договор (чл. 67 или чл. 68 от КТ) от регистриран земеделски стопанин',
              },
              {
                text: 'Без квалификация по «Техник-растениевъд», «Растителна защита и агрохимия» (до края на 2025 г.) или «Агроекология и растителна защита» (след 01.01.2026 г.)',
              },
              { text: 'Без висше образование със специалност «Агроном» или «Агрономство»' },
              {
                text: 'Не са се обучавали по същата тема с финансиране от ЕС или друг публичен източник след 01.01.2023 г.',
              },
            ],
          },
        ],
        checklist: {
          title: 'Документи преди старта на обучението',
          items: [
            {
              text: 'Справка УИН-ЗП за актуална регистрация от ОД «Земеделие» или общинската служба по земеделие',
            },
            { text: 'Заявление за включване с декларация, че отговаряте на условията' },
            { text: 'Копие от лична карта с постоянен адрес' },
            {
              text: 'Копие от диплома за средно образование, удостоверение за 10 клас или диплома за висше образование',
            },
            { text: 'Медицинско свидетелство, че обучението не ви е противопоказно' },
            { text: '1 снимка паспортен формат' },
          ],
        },
      },
      {
        blockType: 'projects',
        heading: 'Финансиране',
        lead: 'Обученията са безплатни за участниците. Финансират се по проект на ЕВРО-АЛИАНС към Стратегическия план за развитие на земеделието и селските райони 2023–2027, със 100% безвъзмездна помощ.',
        projects: 'farmersProject',
      },
    ],
  },
  // «Компютърно обучение» (895:1320, Trello #56; first 258:3937 / 262:3673, Trello #51). The page
  // doesn't show the sticker shelf any more, nor the «Програмите» button to it: both stay in the
  // CMS, and the bubble counts the shelf. Every
  // text is the old site's wording (euro-alliance.net/Computer-Education, and /Vouchers for the
  // band and the courses' lead), changed only in case, dashes, quotes and the typo «ИНИДИВИДУАЛНО»;
  // a slot the old site has no text for is empty. The bubble's number is counted from the shelf.
  {
    title: 'Компютърни курсове',
    type: 'computer',
    hero: {
      heading: 'Компютърно обучение за възрастни',
      highlight: 'за възрастни',
      lead: 'Професионални компютърни курсове и индивидуално обучение',
      ctas: [
        { label: 'Запишете се', destination: 'otherInquiry' },
        { label: 'Програмите', anchor: 'programi' },
      ],
      sticker: 'computer',
      countBubble: { value: '8', label: 'програми' },
    },
    upcoming: { lead: 'Обучение с ваучери по програма на Агенция по заетостта.' },
    sections: [
      {
        blockType: 'richText',
        layout: 'notebook',
        body: longText([
          { h2: 'Компютърно обучение' },
          {
            p: 'Курсове от малки групи с индивидуална компютърна техника за всеки в съвременно оборудвани кабинети.',
          },
          {
            ul: [
              'Групите в присъствената и смесена форма са с 8 до 12 лица.',
              'Дистанционни компютърни обучения с Google Classroom.',
            ],
          },
          {
            p: 'Преподаватели с дългогодишен опит в обучението и с необходимата професионална квалификация и сертификати.',
          },
          { quote: 'компютърна техника за всеки' },
        ]),
      },
      voucherIsland,
      {
        blockType: 'stickers',
        anchor: 'programi',
        heading: 'Програми по информационни технологии',
        highlight: 'технологии',
        lead: 'Компютърните курсове включват широко използвани програмни продукти с приложение в офис работата, графичната обработка, работа в Интернет и специализирани програмни продукти.',
        // The old site's order.
        items: [
          { title: 'Компютри, периферия и мрежи', sticker: 'hardware-and-networks' },
          { title: 'Текстообработка', sticker: 'word-processing' },
          { title: 'Електронни таблици', sticker: 'spreadsheets' },
          { title: 'Презентации', sticker: 'presentations' },
          { title: 'Интернет и e-mail клиенти', sticker: 'internet-and-email' },
          { title: 'Бази данни', sticker: 'databases' },
          { title: 'Web и графичен дизайн', sticker: 'web-and-graphic-design' },
          { title: 'Специализиран софтуер', sticker: 'specialised-software' },
        ],
      },
    ],
  },
  {
    title: 'Преводи и легализация',
    type: 'translations',
    hero: {
      kicker: 'Писмени • Устни • Легализация',
      heading: 'Преводи и легализация',
      highlight: 'легализация',
      highlightBreak: false,
      lead: 'Писмени и устни езикови преводи, легализация на документи и компютърна обработка на преводни документи.',
      ctas: [
        { label: 'Изпрати документ', anchor: 'izpratete-dokument' },
        { label: 'Как се формира цената', anchor: 'tsena' },
      ],
      sticker: 'translation',
      countBubble: { value: 'ISO', label: '17100' },
    },
    sections: [
      {
        blockType: 'sendDocument',
        anchor: 'izpratete-dokument',
        heading: 'Изпратете документ',
        lead: 'Изпратете документа за превод и ще се свържем с вас за уточняване на детайлите.',
        steps: [
          { text: 'Изпращате документа' },
          { text: 'Свързваме се с вас' },
          { text: 'Превод и легализация' },
        ],
        buttonLabel: 'Изпрати документ за превод',
        dropzoneArt: 'mobile',
      },
      {
        blockType: 'priceFactors',
        anchor: 'tsena',
        heading: 'Цена по оферта',
        highlight: 'оферта',
        lead: 'Заплащането е на стандартна страница според тематиката. За цени, срокове и условия ще се свържем с вас. Цената зависи от:',
        items: [
          {
            title: 'Обем',
            text: 'в стандартни страници от 1800 знака с интервалите; при голям обем цените се договарят',
          },
          { title: 'Тематика', text: 'обща, икономическа, юридическа, техническа и др.' },
          { title: 'Легализация', text: 'ако документът трябва да бъде легализиран' },
          { title: 'Рамков договор', text: 'при сключен рамков договор цените се договарят' },
        ],
      },
      {
        blockType: 'faqColumns',
        columns: [
          {
            anchor: 'pismeni-prevodi',
            heading: 'Какво включва всяка тематика',
            items: [
              {
                question: 'Обща',
                answer: richText([
                  'Лични документи и кореспонденция, текстове без специфична терминология.',
                ]),
              },
              {
                question: 'Икономическа',
                answer: richText([
                  'Фирмени документи и кореспонденция, финансови отчети, тръжни документи, договори и проекти.',
                ]),
              },
              {
                question: 'Юридическа',
                answer: richText([
                  'Съдебни документи, нотариални актове, правни консултации и други.',
                ]),
              },
              {
                question: 'Техническа',
                answer: richText([
                  'Строго специализирани: спецификации, проспекти, инструкции за експлоатация, сертификати, ръководства.',
                ]),
              },
              {
                question: 'Рекламна',
                answer: richText(['Проспекти, анонси, уебсайтове и други.']),
              },
              {
                question: 'Медицинска',
                answer: richText(['Епикризи, медицински бележки и други.']),
              },
              {
                question: 'Художествена литература',
                answer: richText(['Превод на художествена литература.']),
              },
            ],
          },
          {
            anchor: 'ustni-prevodi',
            heading: 'Видове устни преводи',
            items: [
              {
                question: 'Симултанен превод',
                answer: richText([
                  'Устен превод в момента на говоренето, без или с техническо оборудване: кабина, микрофон, слушалки.',
                ]),
              },
              {
                question: 'Консекутивен превод',
                answer: richText([
                  'Превод с изчакване, най-често при масови събития, събрания и конференции.',
                ]),
              },
              {
                question: 'Консекутивен превод на бизнес преговори',
                answer: richText(['Превод с изчакване по време на бизнес преговори.']),
              },
              {
                question: 'Придружаване',
                answer: richText([
                  'Съпровождане и асистиране при контакти, срещи, пътуване и настаняване на чужденци.',
                ]),
              },
            ],
            note: 'За устен превод направете предварителна заявка с информация за събитието.',
          },
        ],
      },
      {
        blockType: 'locations',
        heading: 'Къде да донесете документите',
      },
    ],
  },
] as const

// The ЦПО's 2026 list (236:3755), in the page's order: 20 professions in 5 directions.
// Each with its sticker (the import's, one per profession, the user 02.11.2026) and its address:
// the name's slug, with the code where two professions share a name (Хотелиерство), as their
// courses had.
const direction = (
  directionCode: string,
  directionName: string,
  rows: [name: string, code: string, degrees: ('I' | 'II' | 'III')[], topic: CourseTopic][],
) =>
  rows.map(([name, code, degrees, topic]) => ({
    directionCode,
    directionName,
    name,
    code,
    topic,
    degrees: degrees.map((degree) => ({ degree })),
  }))

const withSlugs = <T extends { name: string; code: string }>(rows: T[]) =>
  rows.map((row) => ({
    ...row,
    slug:
      rows.filter((other) => other.name === row.name).length > 1
        ? `${slugify(row.name)}-${row.code}`
        : slugify(row.name),
  }))

export const professions = withSlugs([
  ...direction('041', 'Бизнес администрация', [
    ['Оперативно счетоводство', '041101', ['II', 'III'], 'accounting'],
    ['Митническо обслужване', '041102', ['II', 'III'], 'customs'],
    ['Банково, застрахователно и осигурително дело', '041201', ['II', 'III'], 'banking'],
    ['Мениджмънт и икономика', '041301', ['II', 'III'], 'management'],
    ['Малък и среден бизнес', '041302', ['II'], 'small-business'],
    ['Административни и офис дейности', '041501', ['I', 'II', 'III'], 'office'],
    ['Търговия и продажби', '041601', ['I', 'II', 'III'], 'sales'],
    ['Електронна търговия, маркетинг и реклама', '041602', ['II', 'III'], 'marketing'],
    ['Икономическа информатика', '041603', ['II', 'III'], 'business-it'],
  ]),
  ...direction('103', 'Сигурност и отбрана', [
    ['Гражданска, корпоративна сигурност и опазване на обществения ред', '103201', ['III'], 'security'],
  ]),
  ...direction('101', 'Персонални услуги', [
    ['Хотелиерство', '101103', ['I'], 'hotel'],
    ['Готварство', '101301', ['I', 'II'], 'cooking'],
    ['Ресторантьорство и кетъринг', '101302', ['I', 'II'], 'catering'],
    ['Хотелиерство', '101303', ['I', 'II', 'III'], 'hotel'],
    ['Екскурзовод', '101501', ['III'], 'tour-guide'],
    ['Организиране на туристически пътувания', '101502', ['III'], 'travel'],
    ['Туристическа анимация', '101504', ['III'], 'animation'],
  ]),
  ...direction('081', 'Селско стопанство', [
    ['Агроекология и растителна защита', '081105', ['II', 'III'], 'plant-protection'],
    ['Флористика и озеленяване', '081106', ['I', 'II'], 'floristry'],
  ]),
  ...direction('073', 'Строителство и архитектура', [
    ['Експлоатация и сделки с недвижими имоти', '073205', ['I', 'II', 'III'], 'real-estate'],
  ]),
])

// The 29 programmes for pedagogical specialists (836:6572) in the official order, with the old
// site's full titles and codes (seed/teacher-programmes.json, 38010001–38010029; a unit test
// compares them). Only the dash of 28 is changed (« - » → « – »). No theme: the five of the first build were
// ours.
export const teacherProgrammes = [
  { number: '01', code: '38010001', title: 'Техники при работа с интерактивна бяла дъска' },
  { number: '02', code: '38010002', title: 'Технология на подготовка и изпълнение на компютърни презентации' },
  { number: '03', code: '38010003', title: 'Работа в екип и екипна ефективност' },
  { number: '04', code: '38010004', title: 'Използване на интерактивна бяла дъска в чуждоезиковото обучение' },
  { number: '05', code: '38010005', title: 'Особености на преподаването на английски език в начална степен' },
  { number: '06', code: '38010006', title: 'Управление на проекти на ученици в обучението по английски език' },
  { number: '07', code: '38010007', title: 'Усъвършенстване на умения за комуникация на английски език при участия в международни проекти' },
  { number: '08', code: '38010008', title: 'Агресията – какво не знаем за нея' },
  { number: '09', code: '38010009', title: 'Изграждане на система за финансов контрол и управление в училището (СФУК)' },
  { number: '10', code: '38010010', title: 'Изготвяне на портфолио на педагогическия персонал' },
  { number: '11', code: '38010011', title: 'Конфликти-същност и протичане. Изграждане на умения за решаване на конфликти.' },
  { number: '12', code: '38010012', title: 'Модел на проектно-базирано обучение' },
  { number: '13', code: '38010013', title: '3D принтера в учебния процес' },
  { number: '14', code: '38010014', title: 'Работа с деца със специални образователни потребности (СОП)' },
  { number: '15', code: '38010015', title: 'Стрес на работното място. Начини за справяне със стреса.' },
  { number: '16', code: '38010016', title: 'Управление на качеството. Изграждане на училищни системи за качество на образованието. Обучение за работни групи по самооценяване.' },
  { number: '17', code: '38010017', title: 'Добавена реалност в учебния процес' },
  { number: '18', code: '38010018', title: 'Методи за повишаване на мотивацията при учене' },
  { number: '19', code: '38010019', title: 'Ефективна комуникация между учители и родители' },
  { number: '20', code: '38010020', title: 'Обучение по бизнес комуникации и PR' },
  { number: '21', code: '38010021', title: 'Дистанционни форми на обучение' },
  { number: '22', code: '38010022', title: 'Дигитално гражданство. Защита на личните данни и киберсигурност. Опасности за децата в мрежата. Детска престъпност, наказателна и административна отговорност на деца и родители.' },
  { number: '23', code: '38010023', title: 'Киберсигурност, опасности и престъпления в мрежата, защита на личните данни и отговорности на деца и родители.' },
  { number: '24', code: '38010024', title: 'Иновативни методи в преподаването с използване на компютърни технологии. Интерактивно обучение и презентиране.' },
  { number: '25', code: '38010025', title: 'Интерактивни форми на обучение и повишаване на мотивацията на преподавателите за прилагане на иновативни методи в преподаването.' },
  { number: '26', code: '38010026', title: 'Активно взаимодействие между семейството и образователната институция' },
  { number: '27', code: '38010027', title: 'Ефективно участие на родителите и семейството в училищната общност' },
  { number: '28', code: '38010028', title: 'GDPR – РЕГЛАМЕНТ (ЕС) 2016/679. Необходими мерки в учебните заведения по изискванията за защита на личните данни.' },
  { number: '29', code: '38010029', title: 'Обучение за устойчиво развитие в професионалното образование.' },
]

// The farmers' project (Figma 237:4189): Figma's text, the amount as in Figma in лв and € (no
// conversion of ours), and its EU logo strip exactly as in Figma's image fill.
export const farmersProject = {
  title: 'Повишаване знанията на земеделски стопани чрез професионални обучения',
  facts: [
    { label: 'Старт', value: '03.12.2025 г., срок 36 месеца' },
    {
      label: 'Програма',
      value:
        'Стратегически план за развитие на земеделието и селските райони 2023–2027, интервенция II.И.2',
    },
    {
      label: 'Обучения',
      value: 'част от професията «Техник-растениевъд», курсове от 150 и 50 учебни часа',
    },
    {
      label: 'Участници',
      value:
        'регистрирани земеделски стопани и заети лица по трудов договор в земеделски стопанства',
    },
    { label: 'Стойност', value: '808 140,00 лв (413 195,42 €), 100% безвъзмездна помощ' },
  ],
  goals: [
    { goal: 'Устойчиво земеделие' },
    { goal: 'Иновации' },
    { goal: 'Екологосъобразни практики' },
  ],
  // The band «Финансиране» on the profession page of its courses (081105, Figma 575:5608).
  professionPage: {
    courseText:
      'Курсовете се провеждат по проект „Повишаване знанията на земеделски стопани чрез професионални обучения в „ЕВРО-АЛИАНС“ ООД“, финансиран по Стратегическия план за развитието на земеделието и селските райони 2023–2027 г.',
    // Under «Безплатно» on the page of a course of the project (Figma 577:5910).
    priceNote: '100% безвъзмездна помощ по Стратегическия план 2023–2027',
    figures: [
      { value: '808 140 лв', label: 'Стойност на проекта', note: 'Стратегически план 2023–2027' },
      { value: '100%', label: 'Безвъзмездна помощ', note: 'без такса за участниците' },
      { value: '36 месеца', label: 'Продължителност', note: '03.12.2025 – 03.12.2028' },
    ],
  },
}

export const farmersLogoStrip = {
  file: 'public/logos/eu-sp-2023-2027-logo-strip.png',
  mimetype: 'image/png',
  alt: 'Съфинансирано от Европейския съюз. Стратегически план 2023–2027 за развитие на земеделието и селските райони',
}

// Bulgarian (the user, 02.11.2026): one page, two tabs. «БЕЛ» (299:4717 / 300:4188) is exam
// preparation for students (НВО, ДЗИ); «За чужденци» (295:4317 / 295:8718) is Bulgarian for
// foreigners. Copy from the approved frames. The exams and the textbook system are seeded by
// code and name; the sections name them, and the seed resolves them to ids.

export const bulgarianCertificates = [
  {
    name: 'Национално външно оценяване по БЕЛ',
    kind: 'state',
    when: 'Края на 7. клас',
    code: 'НВО',
    prep: 'Подготовка за 6. и 7. клас',
  },
  {
    name: 'Държавен зрелостен изпит по БЕЛ (матура)',
    kind: 'state',
    when: '12. клас',
    code: 'ДЗИ',
    prep: 'Подготовка за 11. и 12. клас',
  },
] as const

export const bulgarianSystems = [
  {
    name: 'Научете бързо български език',
    kicker: 'Интензивен курс',
    count: '2',
    countLabel: 'нива',
    description:
      'Учебна система в две части, която представя цялата българска граматика. Предназначена е за интензивно обучение на чужденци от всички възрасти, индивидуално и в група.',
    levels: ['A2', 'B2'],
    strip: { label: 'Включено', note: 'Учебник и учебна тетрадка' },
  },
] as const

const bulgarianHero = (lead: string) => ({
  heading: 'Български език',
  highlight: 'език',
  lead,
  ctas: [{ label: 'Виж курсовете', destination: 'languageCourses' }],
})

const documentFaq = {
  question: 'Получавам ли документ след курса?',
  answer: richText(['Да, удостоверение за завършен курс.']),
}

export const bulgarianPrograms = [
  {
    title: 'Български език: БЕЛ',
    type: 'language',
    language: 'bulgarian',
    audience: 'students',
    hero: bulgarianHero(
      'Подготовка по БЕЛ за НВО в края на 7. клас и за матурата в 12. клас. Съботни групи в Пловдив.',
    ),
    upcoming: {
      heading: 'Курсове по БЕЛ',
      linkLabel: 'Всички езикови курсове',
      linkScope: 'languages',
    },
    notebook: {
      title: 'Подготовка за изпит',
      highlight: 3,
      phrases: [
        { phrase: 'НВО - подготовка', translation: 'БЕЛ и литература' },
        { phrase: 'ДЗИ - подготовка', translation: 'учебен материал от 11 и 12 клас' },
        { phrase: '100 учебни часа', translation: 'събота по 3 часа' },
      ],
    },
    sections: [
      {
        blockType: 'certificates',
        heading: 'Изпити, за които подготвяме',
        lead: 'Подготовката следва учебните програми по БЕЛ за 6. и 7. клас и за 11. и 12. клас.',
        certificateCodes: ['НВО', 'ДЗИ'],
      },
      {
        blockType: 'features',
        heading: 'Как протича подготовката',
        items: [
          { title: 'Съботни групи', text: 'Събота по 3 учебни часа, присъствено в Пловдив.' },
          { title: '100 учебни часа', text: 'Пълният курс е 100 учебни часа.' },
          {
            title: 'По учебната програма',
            text: 'Подготовката следва учебните програми по БЕЛ за съответния клас.',
          },
          { title: 'Удостоверение', text: 'След курса получавате удостоверение.' },
        ],
      },
      {
        blockType: 'faq',
        heading: 'Често задавани въпроси',
        items: [
          {
            question: 'Кога стартира групата?',
            answer: richText(['Групата стартира, когато се запишат поне шестима обучаеми.']),
          },
          {
            question: 'Мога ли да се включа, ако курсът вече е започнал?',
            answer: richText(['Свържете се с нас: ще ви кажем дали има място в започнала група.']),
          },
          documentFaq,
        ],
      },
    ],
  },
  {
    title: 'Български език за чужденци',
    type: 'language',
    language: 'bulgarian',
    audience: 'adults',
    hero: bulgarianHero(
      'Групови курсове и индивидуално обучение по български език за чужденци. Фирмени езикови обучения и валидиране на езиково ниво.',
    ),
    upcoming: {
      heading: 'Курсове по български',
      linkLabel: 'Всички езикови курсове',
      linkScope: 'languages',
    },
    notebook: {
      title: 'Първи думи',
      highlight: 3,
      phrases: [
        { phrase: 'Здравей!', translation: 'Hello!' },
        { phrase: 'Как си?', translation: 'How are you?' },
        { phrase: 'Приятно ми е.', translation: 'Nice to meet you.' },
      ],
    },
    sections: [
      {
        blockType: 'features',
        heading: 'Как можете да учите',
        items: [
          { title: 'Групово обучение', text: 'Групови курсове по български език за чужденци.' },
          {
            title: 'Индивидуално обучение',
            text: 'Ускорено и конкретизирано обучение според вашите нужди.',
          },
          {
            title: 'Фирмено обучение',
            text: 'Индивидуални програми за фирмено и специализирано обучение.',
          },
          {
            title: 'Признаване на ниво',
            text: 'Изпит пред комисия от преподаватели и сертификат за постигнатото ниво.',
          },
        ],
      },
      {
        blockType: 'textbookSystems',
        heading: 'Учебни системи и нива',
        lead: 'Учебната система е в две части, означени като A2 и B2 по европейските стандарти за владеене на чужд език.',
        systemNames: ['Научете бързо български език'],
        columns: 'one',
      },
      {
        blockType: 'faq',
        heading: 'Често задавани въпроси',
        items: [
          {
            question: 'Мога ли да платя с ваучер от Агенцията по заетостта?',
            answer: richText([
              'Да, ако курсът е одобрен за ваучери. Ще ви помогнем с документите при записването.',
            ]),
          },
          documentFaq,
        ],
      },
    ],
  },
] as const
