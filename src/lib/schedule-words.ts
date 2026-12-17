import { getLocale, getTranslations } from 'next-intl/server'
import { type ScheduleWords, weekdays } from '@/lib/group-schedule'

/** A timetable's words on the site, from messages/*.json (schedule.*). */
export async function scheduleWords(): Promise<ScheduleWords> {
  const [t, locale] = await Promise.all([getTranslations('schedule'), getLocale()])
  const list = new Intl.ListFormat(locale, { type: 'conjunction' })
  return {
    weekday: Object.fromEntries(
      weekdays.map((day) => [day, t(`weekday.${day}`)]),
    ) as ScheduleWords['weekday'],
    list: (items) => list.format(items),
    or: t('or'),
    range: (from, to) => t('range', { from, to }),
    academicHours: (count) => t('academicHours', { count }),
  }
}
