import list from './list.module.css'
import styles from './inquiries.module.css'

// The files of an open inquiry, each a download. «Преброй страниците» (Trello #18, v0.46.0) was
// removed in v0.90.0 (the user: «too much that can break for a currently unnecessary feature»).

type InquiryFile = { id: number; url: string; name: string }

export function InquiryFiles({ files }: { files: InquiryFile[] }) {
  if (!files.length) return <p className={list.muted}>Няма прикачени файлове.</p>
  return (
    <ul className={styles.files}>
      {files.map((file) => (
        <li key={file.id}>
          <a href={file.url} download={file.name}>
            {file.name}
          </a>
        </li>
      ))}
    </ul>
  )
}
