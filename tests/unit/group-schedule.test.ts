import { describe, expect, it } from 'vitest'
import seed from '../../seed/courses.json'
import {
  type ScheduleWords,
  adminScheduleWords,
  checkRow,
  readSchedule,
  scheduleParts,
  scheduleText,
} from '@/lib/group-schedule'

// A group's timetable as choices (v0.91.0).

const words: ScheduleWords = {
  weekday: {
    mon: 'понеделник',
    tue: 'вторник',
    wed: 'сряда',
    thu: 'четвъртък',
    fri: 'петък',
    sat: 'събота',
    sun: 'неделя',
  },
  list: (items) => new Intl.ListFormat('bg', { type: 'conjunction' }).format(items),
  or: 'или',
  range: (from, to) => `от ${from} до ${to}`,
  academicHours: (count) => `по ${count} учебни часа`,
}

describe('a timetable, said', () => {
  it('names the days, a run of three or more as a range, and the hours once', () => {
    expect(scheduleText([{ days: ['tue', 'thu'], from: '18:00', to: '21:00' }], words)).toBe(
      'вторник и четвъртък, 18:00–21:00',
    )
    expect(scheduleText([{ days: ['mon', 'tue', 'wed', 'thu', 'fri'] }], words)).toBe(
      'от понеделник до петък',
    )
    expect(
      scheduleText([{ days: ['sat'], from: '09:00', to: '12:00', academicHours: 4 }], words),
    ).toBe('събота, 9:00–12:00, по 4 учебни часа')
    expect(scheduleText([], words)).toBeNull()
  })

  it('says two timetables with the same hours as «или», the hours once', () => {
    const rows = [
      { days: ['mon', 'wed'], from: '18:00', to: '20:50' },
      { days: ['tue', 'thu'], from: '18:00', to: '20:50' },
    ] as const
    expect(
      scheduleParts(
        rows.map((row) => ({ ...row, days: [...row.days] })),
        words,
      ),
    ).toEqual({
      days: 'понеделник и сряда или вторник и четвъртък',
      hours: '18:00–20:50',
    })
  })

  it('keeps each timetable’s own hours when they differ', () => {
    expect(
      scheduleParts(
        [
          { days: ['tue', 'thu'], from: '18:00', to: '20:50' },
          { days: ['sat'], from: '12:00', to: '13:00' },
        ],
        words,
      ),
    ).toEqual({ days: 'вторник и четвъртък, 18:00–20:50 или събота, 12:00–13:00', hours: null })
  })

  it('is short in the admin', () => {
    expect(
      scheduleText(
        [{ days: ['mon', 'tue', 'wed', 'thu', 'fri'], from: '09:00' }],
        adminScheduleWords,
      ),
    ).toBe('пн до пт, 9:00')
  })
})

describe('a timetable row', () => {
  it('needs a day, times as 18:00, and an end after the start', () => {
    expect(checkRow({ days: ['mon'], from: '18:00', to: '20:50' })).toBe(true)
    expect(checkRow({ days: [] })).toMatch(/поне един ден/)
    expect(checkRow({ days: ['mon'], from: '18.00' })).toMatch(/18:00/)
    expect(checkRow({ days: ['mon'], to: '20:50' })).toMatch(/началния час/)
    expect(checkRow({ days: ['mon'], from: '12:00', to: '09:00' })).toMatch(/след началото/)
  })
})

describe('the old texts, read once (the staging seed; the migration has its copy)', () => {
  it('reads staging’s nine groups', () => {
    expect(readSchedule('понеделник и сряда / вторник и четвъртък', '17:30 - 18:10')).toEqual([
      { days: ['mon', 'wed'], from: '17:30', to: '18:10', academicHours: null },
      { days: ['tue', 'thu'], from: '17:30', to: '18:10', academicHours: null },
    ])
    expect(readSchedule('събота', '9.00-12.00 по 4 уч.часа')).toEqual([
      { days: ['sat'], from: '09:00', to: '12:00', academicHours: 4 },
    ])
    expect(readSchedule('Събота по 3 уч.часа', null)).toEqual([
      { days: ['sat'], from: null, to: null, academicHours: 3 },
    ])
    expect(readSchedule('понеделник до петък', null)?.[0]?.days).toEqual([
      'mon',
      'tue',
      'wed',
      'thu',
      'fri',
    ])
    expect(readSchedule('вторник и четвъртък', '18.00 до 20.50')?.[0]).toMatchObject({
      from: '18:00',
      to: '20:50',
    })
    expect(readSchedule('вторник и четвъртък', '15:00 - 16:30 ч.')?.[0]).toMatchObject({
      from: '15:00',
      to: '16:30',
    })
    expect(readSchedule(null, null)).toBeNull()
    expect(readSchedule('по договаряне', null)).toBeNull()
  })

  it('reads every group of the staging seed into rows that hold together', () => {
    const groups = (seed as unknown as { groups: { days?: string; hours?: string }[] }[]).flatMap(
      (course) => course.groups,
    )
    for (const { days, hours } of groups.filter((group) => group.days || group.hours)) {
      const rows = readSchedule(days, hours)
      expect(rows, `«${days}» «${hours}»`).not.toBeNull()
      for (const row of rows!) expect(checkRow(row), `«${days}» «${hours}»`).toBe(true)
    }
  })
})
