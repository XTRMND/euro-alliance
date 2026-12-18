// The name a visitor's file is saved under when the office downloads it (security audit H2,
// 17.12.2026). The visitor chose the name, so it can say «.exe» or «.html» over a PDF: the name
// keeps its words and takes the extension of the file's checked type, from its stored name.

/** Characters no file name may hold on Windows or macOS, invisible ones, and text direction marks. */
const unsafe = /[<>:"/\\|?*\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g

/** «Диплома.pdf.exe» stored as «…uuid.pdf» → «Диплома.pdf.pdf»; a name without words → «file.pdf». */
export function downloadName(visitorName: string, storedName: string): string {
  const extension = /\.([a-z0-9]{1,8})$/i.exec(storedName)?.[1]?.toLowerCase() ?? 'bin'
  const base = (visitorName.split(/[\\/]/).pop() ?? '')
    .replace(unsafe, '')
    .replace(/\.[^.\s]{1,8}$/, '')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/, '')
    .replace(/^[. ]+/, '')
    .slice(0, 100)
    .trim()
  return `${base || 'file'}.${extension}`
}
