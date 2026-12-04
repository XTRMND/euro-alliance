import { revalidateTag } from 'next/cache'
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  GlobalAfterChangeHook,
} from 'payload'

// Content changes mark the cached reads in src/lib/cms.ts stale (docs/cms-schema.md § 9). Outside
// a Next.js server (seed script, tests) there is no cache to mark, so a failure is ignored.

export const tags = {
  global: (slug: string) => `global:${slug}`,
  collection: (slug: string) => `collection:${slug}`,
}

// `expire: 0`, not 'max': with 'max' the first visit after a change still got the old page
// (stale-while-revalidate), so an editor who published and looked saw nothing until a reload
// (Trello #36). Now that visit waits for the fresh read.
function revalidate(tag: string) {
  try {
    revalidateTag(tag, { expire: 0 })
  } catch {
    // Not running inside Next.js.
  }
}

export const revalidateGlobal: GlobalAfterChangeHook = ({ global }) => {
  revalidate(tags.global(global.slug))
}

export const revalidateCollection: CollectionAfterChangeHook & CollectionAfterDeleteHook = ({
  collection,
}) => {
  revalidate(tags.collection(collection.slug))
}

/** A course's groups (and, from PR 2, prices) are part of every course read: mark those stale. */
export const revalidateCourses: CollectionAfterChangeHook & CollectionAfterDeleteHook = () => {
  revalidate(tags.collection('courses'))
}
