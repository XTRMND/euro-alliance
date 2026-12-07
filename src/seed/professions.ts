// A profession's page content (Trello #27): «Агроекология и растителна защита» (081105), the one
// profession with frames, copy from the approved Figma file (575:5568 / 576:5146, the notebook
// 575:5909). Its eligibility is the farmers' project's (II степен, the brochure's 4 conditions).
// The other professions' pages stay empty until the client writes them.

type Block =
  | { h2: string }
  | { h3: string }
  | { p: string }
  | { ul: string[] }
  | { quote: string }

const element = { format: '', indent: 0, version: 1, direction: 'ltr' } as const

const text = (value: string, bold = false) => ({
  type: 'text',
  text: value,
  format: bold ? 1 : 0,
  style: '',
  mode: 'normal',
  detail: 0,
  version: 1,
})

/** Text with **bold** runs. */
const inline = (value: string) =>
  value
    .split(/(\*\*[^*]+\*\*)/)
    .filter(Boolean)
    .map((part) => {
      const bold = part.match(/^\*\*(.+)\*\*$/)
      return bold ? text(bold[1], true) : text(part)
    })

function node(block: Block) {
  if ('h2' in block) return { type: 'heading', tag: 'h2', ...element, children: inline(block.h2) }
  if ('h3' in block) return { type: 'heading', tag: 'h3', ...element, children: inline(block.h3) }
  if ('quote' in block) return { type: 'quote', ...element, children: inline(block.quote) }
  if ('ul' in block)
    return {
      type: 'list',
      ...element,
      listType: 'bullet',
      tag: 'ul',
      start: 1,
      children: block.ul.map((item, i) => ({
        type: 'listitem',
        ...element,
        value: i + 1,
        children: inline(item),
      })),
    }
  return { type: 'paragraph', ...element, textFormat: 0, children: inline(block.p) }
}

/** Blocks as Lexical rich text. */
export const longText = (blocks: Block[]) => ({
  root: { type: 'root', ...element, children: blocks.map(node) },
})

export const professionPages = [
  {
    code: '081105',
    highlight: 'растителна защита',
    // The client's brochure for the farmers' courses (the user, 07.12.2026: 4 pages), under the
    // title Figma's Brochure has (592:415). Uploaded to «Файлове» while the profession has none.
    brochure: {
      file: 'src/seed/professions/broshura-zemedelski-stopani-2026.pdf',
      title: 'Брошура за земеделски стопани 2026',
    },
    longText: longText([
      { h2: 'За професията' },
      {
        p: '«Агроекология и растителна защита» е професия от Списъка на професиите за професионално образование и обучение, направление 081 «Селско стопанство». ЕВРО-АЛИАНС обучава по нея като лицензиран център за професионално обучение.',
      },
      { h3: 'Документ при завършване' },
      {
        ul: [
          '**Свидетелство за професионална квалификация** — след държавен изпит по теория и практика.',
          '**Удостоверение за професионално обучение** — за част от професията или за актуализиране на квалификацията.',
        ],
      },
      // Figma underlines «Списъка на професиите на НАПОО» as a link without an address: text
      // until the client gives the page (open item).
      { p: 'Професиите и степените са в Списъка на професиите на НАПОО.' },
      { quote: 'През 2026 г. курсовете са безплатни по проект!' },
    ]),
    steps: [
      'Изберете желаното обучение',
      'Подайте заявка онлайн или в офиса ни',
      'Информирайте се за стартирането на обучението',
      'Изпратете ни необходимите документи',
      'Подпишете договор и стартирайте обучението',
    ],
    benefits: [
      {
        title: 'Безплатно обучение',
        text: 'Присъствено професионално обучение без такса за участниците.',
      },
      {
        title: 'Професионална квалификация',
        text: 'По професия «Агроекология и растителна защита».',
      },
      {
        title: 'Удостоверение',
        text: 'Задължително за всички бенефициенти, кандидати за субсидии и директни плащания.',
      },
      {
        title: 'Актуални знания',
        text: 'Агробиология и биологично земеделие, иновации, добри практики и цифрови технологии.',
      },
      { title: 'Растителна защита', text: 'Борба с болести, неприятели и плевели.' },
      {
        title: 'Предимство за млади земеделци',
        text: 'Приложимо при проекти за подпомагане на млади земеделци.',
      },
    ],
    entryRequirements: {
      II: [
        'Регистрирани земеделски стопани с актуална регистрация в областна дирекция «Земеделие» или общинската служба по земеделие по постоянен адрес или седалище',
        'Наети по безсрочен или срочен трудов договор от лице, регистрирано по Наредба № 3 от 29.01.1999 г.; договорът е сключен поне 6 месеца преди включването в обучение',
        'Без професионална квалификация по професия «Агроекология и растителна защита», II степен, придобита след 01.01.2026 г.',
        'Без висше образование със специалност «Агроном» или «Агрономство»',
      ],
    } as Partial<Record<'I' | 'II' | 'III' | 'IV', string[]>>,
  },
] as const
