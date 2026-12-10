import { routes } from '@/lib/routes'

// Verified client facts (CLAUDE.md § 3) and copy from the approved Figma file: offices from the
// Contact page (119:1875), navigation from the Header (79:784), Mobile menu (121:1399) and Footer
// (79:887). Nothing here may be invented: leave a value out rather than guess it.

export const company = {
  name: 'Евро Алианс',
  legalName: 'ЕВРО-АЛИАНС ООД',
  companyId: '115302753',
  facebook: 'https://www.facebook.com/EvroAlians',
  foundedOn: '1999-02-08T12:00:00.000Z',
  foundedIn: 'Пловдив',
  licence: { issuer: 'НАПОО', number: '200312088', issuedOn: '2003-11-15T12:00:00.000Z' },
  certifications: [{ standard: 'ISO 9001:2015' }, { standard: 'ISO 17100:2015' }],
  bank: { name: 'Инвестбанк', iban: 'BG58 IORT 8129 1003 0255 00', bic: 'IORTBGSF' },
}

/** The official EU logo strip, supplied by the client and stored byte for byte (publicity rules). */
export const fundingLogo = {
  file: 'public/logos/eu-pkip-logo-strip.jpg',
  mimetype: 'image/jpeg',
  alt: 'Съфинансирано от Европейския съюз. Програма „Конкурентоспособност и иновации в предприятията“',
}

// Working hours from the client's contact page (euro-alliance.net/Contact-Us, read 19.11.2026):
// «Офис Пловдив», its summer hours «от 15 юни до 1 септември», and «Офис за преводачески услуги
// София».
const plovdivHours = {
  regular: [
    { from: 'mon', to: 'thu', opens: '8:30', closes: '18:00' },
    { from: 'fri', opens: '8:30', closes: '17:00' },
    { from: 'sat', opens: '8:30', closes: '13:00' },
  ],
  seasonal: {
    startDay: 15,
    startMonth: '6',
    endDay: 1,
    endMonth: '9',
    rows: [{ from: 'mon', to: 'fri', opens: '8:30', closes: '17:00' }],
  },
} as const
const sofiaHours = {
  regular: [{ from: 'mon', to: 'fri', opens: '8:30', closes: '17:00' }],
} as const

export const offices = [
  {
    role: 'courses',
    name: 'Централен офис, Пловдив',
    department: 'Курсове и обучения',
    address: 'Образователен бизнес център ЕВРО-АЛИАНС, Пловдив 4003, ул. Самара №13',
    phones: [{ number: '+359 886 601 108' }],
    emails: [{ email: 'office@euro-alliance.net' }],
    hours: plovdivHours,
  },
  {
    role: 'translations-plovdiv',
    name: 'Преводи, Пловдив',
    department: 'Преводи и легализация',
    address: 'Пловдив 4003, ул. Самара №13',
    phones: [{ number: '+359 885 504 509' }],
    emails: [{ email: 'prevod@euro-alliance.net' }],
    hours: plovdivHours,
  },
  {
    role: 'translations-sofia',
    name: 'Преводи, София',
    department: 'Преводи и легализация',
    address: '1000 София, ул. Георги С. Раковски 125',
    phones: [{ number: '+359 884 252 909' }],
    emails: [{ email: 'trans@euro-alliance.net' }],
    hours: sofiaHours,
  },
] as const

// Targets as decided by the user (docs/decisions.md): «Езици» opens the course listing filtered to
// language courses; «Професионално обучение» opens its three programmes. Left out: «Ценоразпис»
// (no official price list) and «Екип» (until the client sends team photos).
const vocational = {
  label: 'Професионално обучение',
  children: [
    { label: 'ЦПО професии', href: routes.professions() },
    { label: 'Педагогически специалисти', href: routes.teachers() },
    { label: 'Земеделски производители', href: routes.farmersProfession() },
    // The user, 08.12.2026: the page was reachable only from the homepage and the search.
    { label: 'Компютърни курсове', href: routes.computerCourses() },
  ],
}

// The addresses are turned into picked links when seeded (src/seed/index.ts, pickedNavigation).
export const navigation = {
  // Under the footer's logo (79:887): Figma's line, with the licence as in the verified facts.
  footerNote:
    'Лицензиран център за професионално обучение, лиценз № 200312088 от 15.11.2003',
  header: {
    left: [
      { label: 'Езикови курсове', href: routes.courses() },
      vocational,
      { label: 'Преводи', href: routes.translations() },
    ],
    // «Новини» beside «За нас» since v0.26.0 (the client's request, 23.11.2026).
    right: [
      { label: 'Новини', href: routes.news() },
      { label: 'За нас', href: routes.about() },
    ],
  },
  menu: [
    { label: 'Курсове', href: routes.courses() },
    { label: 'Езици', href: routes.courses() },
    { label: 'Изпити и сертификати', href: routes.courses({ tab: 'exams' }) },
    vocational,
    { label: 'Преводи', href: routes.translations() },
    { label: 'Новини', href: routes.news() },
    { label: 'За нас', href: routes.about() },
  ],
  footer: [
    {
      heading: 'Обучение',
      links: [
        { label: 'Курсове', href: routes.courses() },
        {
          label: 'Езици за ученици',
          href: routes.courses({ tab: 'students' }),
        },
        {
          label: 'Езици за възрастни',
          href: routes.courses({ tab: 'adults' }),
        },
        { label: 'Професионално обучение', href: routes.professions() },
        { label: 'Ваучери', href: routes.vouchers() },
      ],
    },
    {
      heading: 'Преводи',
      links: [
        { label: 'Писмени преводи', href: `${routes.translations()}#pismeni-prevodi` },
        { label: 'Устни преводи', href: `${routes.translations()}#ustni-prevodi` },
        { label: 'Изпрати документ', href: routes.contact('prevodi') },
      ],
    },
    {
      heading: 'За нас',
      links: [
        { label: 'История', href: routes.about('history') },
        { label: 'Проекти', href: routes.projects() },
        { label: 'Документи', href: routes.about('documents') },
        { label: 'Защита на данните', href: routes.privacy() },
      ],
    },
    {
      heading: 'Контакти',
      links: [
        { label: 'Форма за контакти', href: routes.contact() },
        { label: 'Facebook', href: company.facebook, icon: 'facebook' as const },
        { label: 'Пловдив', href: routes.contactLocation('plovdiv') },
        { label: 'София', href: routes.contactLocation('sofia') },
      ],
    },
  ],
}

// The homepage (48:184): copy from Figma. The hero's photo is a stock photo since v0.25.0: the
// client's own (Figma's «Classroom», 261:4025) showed their old logo, and they agreed to a free
// photo from the internet (23.11.2026). Since v0.31.0 it shows no faces (Trello #26; the user
// picked it, 04.12.2026): pupils seen from behind raising their hands, the teacher out of focus,
// https://www.pexels.com/photo/photo-of-a-pupils-sitting-in-a-classroom-with-raised-hands-12716111/
// (Pexels licence: free to use, no attribution needed), cropped from the original file to the
// slot's portrait shape (2868 × 3428 of 5142 × 3428, from x 895) and stored 1600 wide. Photo B in
// the same collage (57:317) is Figma's image fill as it is, 700 × 520, shown in colour: every
// image in the approved Figma file is approved (the user, 02.11.2026). Courses and news are never
// seeded: they come from the client or the import (PR 21).
export const homePhoto = {
  file: 'src/seed/home/hero-hands.jpg',
  mimetype: 'image/jpeg',
  alt: 'Ученици вдигат ръце по време на час',
}

/**
 * The hero's earlier seeded photos, by file name: a homepage that still shows one gets the new
 * one. `classroom.jpg` had the old logo (before v0.25.0); `hero-classroom.jpg` was the soft copy
 * of the smiling pupils (v0.25.0), `hero-students.jpg` the sharp one (v0.27.1).
 */
export const replacedHomePhotos = ['classroom.jpg', 'hero-classroom.jpg', 'hero-students.jpg']

export const homePhotoSecondary = {
  file: 'src/seed/home/photo-b.jpg',
  mimetype: 'image/jpeg',
  alt: 'Курсисти пишат в тетрадките си на чина',
}

export const home = {
  hero: {
    heading: 'Езиково и професионално обучение от 1999 г.',
    highlight: 'от 1999 г.',
    lead: 'Езикови курсове, професионално обучение, квалификации по програми на МОН и преводи с легализация.',
    primary: { label: 'Виж предстоящите курсове', destination: 'courses' },
    secondary: { label: 'Изпрати документ за превод', destination: 'sendDocument' },
  },
  upcoming: { title: 'Предстоящи курсове' },
  programs: {
    title: 'Какво предлагаме',
    cards: [
      {
        title: 'Езици за ученици',
        sticker: 'student',
        text: 'От 1 до 12 клас, в малки групи и индивидуално, по училищните програми.',
        linkLabel: 'Виж програмите',
        destination: 'languagesStudents',
      },
      {
        title: 'Езици за възрастни',
        sticker: 'french',
        text: 'Шест езика, нива по Общата европейска езикова рамка, групи и индивидуално.',
        linkLabel: 'Виж курсовете',
        destination: 'languagesAdults',
      },
      {
        title: 'Изпити и сертификати',
        sticker: 'exams',
        text: 'Cambridge, ДЗИ и НВО, входни тестове за ниво и признаване на езикови умения.',
        linkLabel: 'Провери нивото си',
        destination: 'certificates',
      },
      {
        title: 'Професионално и фирмено обучение',
        sticker: 'professional',
        text: 'Лицензиран ЦПО към НАПОО и програми, съобразени с нуждите на фирмата.',
        linkLabel: 'Виж професиите',
        destination: 'professions',
      },
      {
        title: 'Обучение с ваучери',
        sticker: 'corporate',
        text: 'Езикови и професионални курсове, платени с ваучери от Агенцията по заетостта.',
        linkLabel: 'Как работи',
        destination: 'vouchers',
      },
      {
        title: 'Педагогически специалисти',
        sticker: 'teaching',
        text: 'Програми, одобрени от МОН, с придобиване на квалификационни кредити.',
        linkLabel: 'Виж програмите',
        destination: 'teachers',
      },
      {
        title: 'Обучение за земеделци',
        sticker: 'farming',
        text: 'Специализирани курсове за земеделски стопани и производители.',
        linkLabel: 'Научи повече',
        destination: 'farmers',
      },
      {
        title: 'Компютърни курсове',
        sticker: 'computer',
        text: 'За ученици и възрастни, групово и индивидуално.',
        linkLabel: 'Виж курсовете',
        destination: 'computerCourses',
      },
    ],
  },
  about: {
    kicker: 'За ЕВРО-АЛИАНС',
    heading: 'Вярваме в потенциала на всеки ученик',
    highlight: 'всеки ученик',
    lead: 'От 1999 г. учим деца и възрастни на езици, професии и компютърни умения. Работим в малки групи и индивидуално, с модерни методи – защото всеки напредва по свой път и със свое темпо.',
    quote:
      'Обучаваните при нас постигат едни от най-високите резултати на изпитите за езикови сертификати.',
    caption: 'Нашият екип, 2026',
    sticker: 'exam-prep',
    cta: { label: 'Повече за нашата история', destination: 'aboutHistory' },
  },
  translations: {
    title: 'Преводи и легализация',
    lead: 'Писмени и устни преводи, заверка и легализация на документи. Изпратете файла и получете оферта с цена и срок.',
    steps: [
      { text: 'Изпращате документа' },
      { text: 'Получавате оферта' },
      { text: 'Превод и легализация' },
    ],
    cta: { label: 'Изпрати документ за превод', destination: 'sendDocument' },
  },
  news: { title: 'Новини и проекти', count: 3 },
  partners: { title: 'Партньори и акредитации' },
} as const

/** Partner logos as in Figma (Marquee / Logos 63:711), in order; open item: current list. */
export const partners = [
  { file: 'agentsia-po-zaetostta.png', name: 'Агенция по заетостта' },
  { file: 'napoo.png', name: 'НАПОО' },
  { file: 'agraren-universitet-plovdiv.png', name: 'Аграрен университет – Пловдив' },
  { file: 'pearson-longman.png', name: 'Pearson Longman' },
  { file: 'oxford-university-press.png', name: 'Oxford University Press' },
  { file: 'tpk-plovdiv.png', name: 'Търговско-промишлена камара – Пловдив' },
  {
    file: 'pu-paisiy-hilendarski.png',
    name: 'Пловдивски университет „Паисий Хилендарски“',
  },
  { file: 'gateway-school-of-english.png', name: 'Gateway School of English' },
] as const

/**
 * The contact page (119:1795): copy and the two location cards (125:302) from Figma, with the
 * coordinates of Figma's map links; the maps are drawn from OpenStreetMap data at 2× by
 * scripts/maps/render.mjs (the same areas as Figma's snapshots).
 */
export const contact = {
  hero: {
    title: 'Свържете се с нас',
    highlight: 'с нас',
    lead: 'Изберете с какво можем да помогнем и ще ви отговорим по телефон или имейл. Предпочитате да се обадите? Телефоните на офисите са вдясно.',
  },
  locations: [
    {
      anchor: 'plovdiv',
      kicker: 'Пловдив · курсове и преводи',
      street: 'ул. Самара №13',
      address: 'Образователен бизнес център ЕВРО-АЛИАНС, 4003 Пловдив',
      latitude: 42.1585573,
      longitude: 24.7394618,
      map: {
        file: 'src/seed/contact/plovdiv-map.webp',
        alt: 'Карта на района около ул. Самара №13, Пловдив',
      },
    },
    {
      anchor: 'sofia',
      kicker: 'София · преводи и легализация',
      street: 'ул. Георги С. Раковски 125',
      address: '1000 София, център',
      latitude: 42.6940008,
      longitude: 23.3288525,
      map: {
        file: 'src/seed/contact/sofia-map.webp',
        alt: 'Карта на района около ул. Георги С. Раковски 125, София',
      },
    },
  ],
} as const
