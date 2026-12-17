import { Link } from '@payloadcms/ui'
import type { ListViewServerProps, Where } from 'payload'
import { initialsOf, timeAgo } from '@/lib/admin-dashboard'
import { formatDateLong, formatDateNumeric, formatDateTime, telHref } from '@/lib/format'
import {
  byUrgency,
  type InquiryStatus,
  inquiryStatuses,
  inquiryStatusLabels,
  inquiryTopicLabels,
  type Urgency,
  urgencyOf,
} from '@/lib/inquiries'
import type { Inquiry } from '@/payload-types'
import { retentionDays } from '@/jobs/retention'
import { downloadName } from '@/lib/download-name'
import { mailtoHref } from '@/lib/email-address'
import { ContractToggle, DeleteInquiry, Notes, StatusSelect } from './InquiryControls'
import { InquiryFiles } from './InquiryFiles'
import { NavSelect } from './NavSelect'
import { listParams } from './shared'
import list from './list.module.css'
import styles from './inquiries.module.css'

// «Admin · 06 Запитвания» (371:1332): the list and the open inquiry in one card. The chips filter
// by status, the select by the inbox it was sent to. The detail shows what the visitor sent (never
// editable), the consent, the files, and what the team adds: the status, «Довело до договор» and
// the internal notes. The day of the automatic deletion is always in sight. The list is in order
// of urgency (Trello #7): open inquiries with a day they're needed by first, the overdue and the
// nearest at the top, each with its pill («просрочено · 18.11», «до 21.11»), then the rest by the
// day they came.

const officeLabels = { plovdiv: 'Пловдив', sofia: 'София' }
const emailLabels = {
  pending: 'Имейлите чакат изпращане.',
  sent: 'Имейлите са изпратени: до екипа и потвърждение до посетителя.',
  failed: 'Имейлите не са изпратени. Отговорете на посетителя ръчно.',
}
const pillTone: Record<InquiryStatus, string> = {
  new: 'solid',
  'in-progress': 'sand',
  closed: 'neutral',
}
const urgencyTone: Record<Urgency['state'], string> = {
  overdue: 'solid',
  today: 'solid',
  tomorrow: 'sand',
  later: 'sand',
}

/** «Курс · Английски език A1–B1», «Превод · София». */
const about = (inquiry: Inquiry) =>
  [
    inquiry.topic ? inquiryTopicLabels[inquiry.topic] : null,
    inquiry.topic === 'translation' && inquiry.office ? officeLabels[inquiry.office] : null,
    typeof inquiry.course === 'object' ? inquiry.course?.title : null,
    typeof inquiry.profession === 'object' ? inquiry.profession?.name : null,
  ]
    .filter(Boolean)
    .join(' · ')

export async function InquiriesList({ payload, searchParams, user }: ListViewServerProps) {
  const admin = payload.config.routes.admin
  const params = listParams(searchParams)
  const [counts, inboxes] = await Promise.all([
    Promise.all(
      inquiryStatuses.map((status) =>
        payload.count({ collection: 'inquiries', where: { status: { equals: status } } }),
      ),
    ),
    payload.findDistinct({ collection: 'inquiries', field: 'routedTo' }),
  ])
  const newCount = counts[0].totalDocs
  const wanted = params.get('status')
  // «Нови» first, while there are any.
  const status =
    wanted === 'all'
      ? undefined
      : (inquiryStatuses.find((value) => value === wanted) ?? (newCount ? 'new' : undefined))
  const inboxList = inboxes.values
    .map((row) => row.routedTo)
    .filter((value): value is string => Boolean(value))
    .sort()
  const inbox = inboxList.find((value) => value === params.get('inbox'))

  const where: Where[] = [
    ...(status ? [{ status: { equals: status } }] : []),
    ...(inbox ? [{ routedTo: { equals: inbox } }] : []),
  ]
  // The database puts the dated ones first, so the 200 never leave an urgent one out; the final
  // order (a closed inquiry is no longer urgent) is byUrgency's.
  const found = await payload.find({
    collection: 'inquiries',
    where: { and: where },
    sort: ['neededBy', '-createdAt'],
    depth: 1,
    locale: 'bg',
    limit: 200,
  })
  const docs = byUrgency(found.docs)
  const selectedId = Number(params.get('id'))
  const selected =
    docs.find((inquiry) => inquiry.id === selectedId) ??
    (selectedId
      ? await payload
          .findByID({ collection: 'inquiries', id: selectedId, depth: 1, disableErrors: true })
          .catch(() => null)
      : null) ??
    docs[0]

  const chips: [string, string][] = [
    ['new', `Нови (${newCount})`],
    ['in-progress', 'В работа'],
    ['closed', 'Приключени'],
    ['all', 'Всички'],
  ]

  return (
    <div className={list.screen} data-admin="list">
      <header className={list.header}>
        <div className={list.titles}>
          <h1 className={list.title}>Запитвания</h1>
          <p className={list.subtitle}>Пазят се 1 година, освен ако не са довели до договор.</p>
        </div>
        {chips.map(([value, label]) => (
          <Link
            key={value}
            href={params.href({ status: value, id: undefined })}
            className={list.chip}
            aria-current={(status ?? 'all') === value ? 'true' : undefined}
          >
            {label}
          </Link>
        ))}
        <NavSelect
          id="inbox"
          label="Поща"
          hideLabel
          value={inbox ?? ''}
          options={[
            { value: '', label: 'Всички пощи' },
            ...inboxList.map((value) => ({ value, label: value })),
          ]}
          hrefTemplate={params.href({ inbox: '{value}', id: undefined })}
        />
      </header>

      {/* Below 1024px the card shows the list, or the inquiry that the address opens. */}
      <div
        className={`${list.card} ${styles.card}`}
        data-admin="card"
        data-open={params.get('id') ? 'true' : undefined}
      >
        <nav className={styles.list} aria-label="Запитвания">
          {docs.length === 0 ? (
            <p className={list.empty}>
              {status === 'new' ? 'Няма нови запитвания.' : 'Няма запитвания с този филтър.'}
            </p>
          ) : (
            <ul>
              {docs.map((inquiry) => (
                <li key={inquiry.id}>
                  <Link
                    href={params.href({ id: String(inquiry.id) })}
                    className={styles.row}
                    aria-current={inquiry.id === selected?.id ? 'true' : undefined}
                  >
                    <span className={styles.avatar} aria-hidden="true">
                      {initialsOf(inquiry.name)}
                    </span>
                    <span className={styles.text}>
                      <span className={styles.name}>{inquiry.name || 'Без име'}</span>
                      <span className={styles.sub}>{about(inquiry)}</span>
                    </span>
                    <span className={styles.meta}>
                      <span className={styles.time}>{timeAgo(inquiry.createdAt)}</span>
                      <UrgencyPill inquiry={inquiry} />
                      <span className={list.pill} data-tone={pillTone[inquiry.status]}>
                        {inquiryStatusLabels[inquiry.status]}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </nav>

        {selected ? (
          <Detail
            inquiry={selected}
            admin={admin}
            listHref={params.href({ id: undefined })}
            // Deleting is the administrators' (the collection's access rule); the others don't
            // see the button.
            deleteHref={
              (user as { role?: string } | null)?.role === 'admin'
                ? params.href({ id: undefined })
                : null
            }
          />
        ) : (
          <div className={styles.detail}>
            <p className={list.empty}>Изберете запитване от списъка.</p>
          </div>
        )}
      </div>

      <p className={styles.routing}>
        Коя поща получава кое запитване:{' '}
        <Link href={`${admin}/globals/inquiry-routing`}>Маршрутизиране на запитвания</Link>
        {' · '}
        Имейли от «Уведоми ме»:{' '}
        <Link href={`${admin}/collections/notify-requests`}>Чакащи известие</Link>
      </p>
    </div>
  )
}

/** «просрочено · 18.11», «до 21.11» for an open inquiry with a day it's needed by. */
function UrgencyPill({ inquiry }: { inquiry: Inquiry }) {
  const urgency = urgencyOf(inquiry)
  return urgency ? (
    <span className={list.pill} data-tone={urgencyTone[urgency.state]} data-urgency={urgency.state}>
      {urgency.label}
    </span>
  ) : null
}

function Detail({
  inquiry,
  admin,
  listHref,
  deleteHref,
}: {
  inquiry: Inquiry
  admin: string
  /** The list with its filters, for «Към списъка» below 1024px. */
  listHref: string
  /** The list without this inquiry, for an administrator: where deleting it leads. */
  deleteHref: string | null
}) {
  const course = typeof inquiry.course === 'object' ? inquiry.course : null
  const profession = typeof inquiry.profession === 'object' ? inquiry.profession : null
  const files = (inquiry.files ?? []).filter((file) => typeof file === 'object')
  const deletion = new Date(new Date(inquiry.createdAt).getTime() + retentionDays * 86_400_000)
  const facts: [string, React.ReactNode][] = [
    ['Тема', inquiry.topic ? inquiryTopicLabels[inquiry.topic] : null],
    [
      'Курс',
      course && <Link href={`${admin}/collections/courses/${course.id}`}>{course.title}</Link>,
    ],
    [
      'Професия',
      profession && (
        <Link href={`${admin}/collections/professions/${profession.id}`}>
          {profession.code} {profession.name}
        </Link>
      ),
    ],
    ['Страница', inquiry.sourcePage],
    ['Офис', inquiry.office ? officeLabels[inquiry.office] : null],
    [
      'Готово до',
      inquiry.neededBy && (
        <>
          {formatDateNumeric(inquiry.neededBy)} <UrgencyPill inquiry={inquiry} />
        </>
      ),
    ],
    ['Имейл', inquiry.email && <a href={mailtoHref(inquiry.email)}>{inquiry.email}</a>],
    ['Телефон', inquiry.phone && <a href={telHref(inquiry.phone)}>{inquiry.phone}</a>],
  ]

  return (
    <article className={styles.detail} aria-labelledby="inquiry-name">
      <header className={styles.detailHeader}>
        {/* A page load, not the router's: Payload's list keeps the query it opened with and
            would write this inquiry's id back into the address. */}
        <a href={listHref} className={styles.back}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M10 4 6 8l4 4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Към списъка
        </a>
        <div className={styles.who}>
          <h2 id="inquiry-name" className={styles.detailName}>
            {inquiry.name || 'Без име'}
          </h2>
          <p className={styles.sent}>
            {formatDateTime(inquiry.createdAt)}
            {inquiry.routedTo && ` · изпратено до ${inquiry.routedTo}`}
          </p>
        </div>
        <StatusSelect key={`status-${inquiry.id}`} id={inquiry.id} status={inquiry.status} />
        {inquiry.email && (
          <a href={mailtoHref(inquiry.email)} className={list.primary}>
            Отговори по имейл
          </a>
        )}
      </header>

      <div className={styles.body}>
        <section>
          <h3>Запитване</h3>
          <dl className={styles.facts}>
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value || <span className={list.muted}>—</span>}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section>
          <h3>Съобщение</h3>
          {inquiry.message ? (
            <p className={styles.message}>{inquiry.message}</p>
          ) : (
            <p className={list.muted}>Без съобщение.</p>
          )}
        </section>

        {inquiry.answers && inquiry.answers.length > 0 && (
          <section>
            <h3>Отговори от формата</h3>
            <dl className={styles.answers}>
              {inquiry.answers.map((answer, index) => (
                <div key={answer.id ?? index}>
                  <dt>{answer.question}</dt>
                  <dd>{answer.answer}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {inquiry.privacyAck && (
          <p className={styles.consent}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="M3 8.5l3.2 3L13 4.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Прие политиката за поверителност · {formatDateTime(inquiry.createdAt)}
          </p>
        )}

        <section>
          <h3>Файлове</h3>
          <InquiryFiles
            files={files.flatMap((file) =>
              typeof file === 'object' && file.url
                ? [
                    {
                      id: file.id,
                      url: file.url,
                      name: file.originalName ?? file.filename ?? String(file.id),
                      download: downloadName(file.originalName ?? '', file.filename ?? ''),
                    },
                  ]
                : [],
            )}
          />
        </section>

        <section>
          <h3>Бележки (вътрешни)</h3>
          <Notes key={`notes-${inquiry.id}`} id={inquiry.id} notes={inquiry.notes ?? ''} />
        </section>

        <section>
          <h3>Имейли</h3>
          <p className={styles.plain}>{emailLabels[inquiry.emailStatus ?? 'pending']}</p>
        </section>

        <section>
          <h3>Съхранение</h3>
          <ContractToggle
            key={`contract-${inquiry.id}`}
            id={inquiry.id}
            contract={Boolean(inquiry.contract)}
          />
          <p className={styles.plain}>
            {inquiry.contract
              ? 'Довело е до договор: не се изтрива автоматично.'
              : `Ще се изтрие автоматично на ${formatDateLong(deletion)} (1 година след получаването).`}
          </p>
          {deleteHref && (
            <DeleteInquiry key={`delete-${inquiry.id}`} id={inquiry.id} listHref={deleteHref} />
          )}
        </section>
      </div>
    </article>
  )
}

export default InquiriesList
