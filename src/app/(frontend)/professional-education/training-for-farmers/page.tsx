import { notFound, permanentRedirect } from 'next/navigation'
import { getProfession } from '@/lib/cms'
import { farmersProfessionSlug, routes } from '@/lib/routes'

// «Обучение за земеделци» has no page of its own (the user, 10.12.2026, Trello #62): the farmers'
// two courses belong to one profession, and its page is their one overview. This address, the old
// site's, leads there for good (301). The programme's texts stay in the CMS until the user decides
// which of them move to the profession's page.

export default async function FarmersPage() {
  // Only while the profession is on the site: a hidden one leaves nothing to go to.
  if (!(await getProfession(farmersProfessionSlug))) notFound()
  permanentRedirect(routes.farmersProfession())
}
