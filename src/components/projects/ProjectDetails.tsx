import { RichText } from '@payloadcms/richtext-lexical/react'
import { getTranslations } from 'next-intl/server'
import { DuotoneImage } from '@/components/visuals/DuotoneImage'
import { formatFileSize } from '@/lib/format'
import type { File, FundedProject, Media } from '@/payload-types'
import styles from './ProjectDetails.module.css'

// The Project card's Details=Open parts (564:207), shown in the project's dialog: the optional
// photo (45% duotone) above the status, and under the goals the project's text, its documents
// (type, title, size, «Изтегли») and the programme's disclaimer. Each part is hidden when empty.

const types: Record<string, string> = {
  'application/pdf': 'PDF',
  'application/msword': 'DOC',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
  'application/vnd.oasis.opendocument.text': 'ODT',
}

type Upload = Pick<File | Media, 'url' | 'mimeType' | 'filesize'>

/** A project's documents with an address, in their order. */
export function projectDocuments(project: Pick<FundedProject, 'documents'>) {
  return (project.documents ?? []).flatMap(({ id, title, file }) => {
    const upload = (typeof file?.value === 'object' ? file.value : null) as Upload | null
    return upload?.url ? [{ id: id ?? upload.url, title, upload }] : []
  })
}

export function ProjectPhoto({ photo }: { photo: Media | null | undefined }) {
  if (!photo?.url) return null
  return (
    <div className={styles.photo}>
      <DuotoneImage media={photo} tint="about" sizes="(min-width: 768px) 660px, 100vw" />
    </div>
  )
}

type ProjectDetailsProps = {
  project: Pick<FundedProject, 'description' | 'documents' | 'disclaimer'>
}

export async function ProjectDetails({ project }: ProjectDetailsProps) {
  const t = await getTranslations('projectCard')
  const documents = projectDocuments(project)
  const hasText = Boolean(project.description?.root?.children?.length)
  if (!hasText && !documents.length && !project.disclaimer) return null
  return (
    <div className={styles.details}>
      {hasText && (
        <div className={styles.text}>
          <RichText data={project.description!} disableContainer />
        </div>
      )}
      {documents.length > 0 && (
        <div className={styles.documents}>
          <p className={styles.label}>{t('documents')}</p>
          <ul className={styles.list}>
            {documents.map(({ id, title, upload }) => {
              const type = types[upload.mimeType ?? ''] ?? null
              const meta = [type, upload.filesize ? formatFileSize(upload.filesize) : null]
                .filter(Boolean)
                .join(' · ')
              return (
                <li key={id} className={styles.document}>
                  {type && (
                    <span className={styles.type} aria-hidden="true">
                      {type}
                    </span>
                  )}
                  <span className={styles.name}>
                    <a href={upload.url!} className={styles.title}>
                      {title}
                    </a>
                    {meta && <span className={styles.meta}>{meta}</span>}
                  </span>
                  <a
                    href={upload.url!}
                    download
                    className={styles.download}
                    aria-label={t('downloadLabel', { title })}
                  >
                    {t('download')}
                  </a>
                </li>
              )
            })}
          </ul>
        </div>
      )}
      {project.disclaimer && <p className={styles.disclaimer}>{project.disclaimer}</p>}
    </div>
  )
}
