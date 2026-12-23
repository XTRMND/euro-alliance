import { describe, expect, it } from 'vitest'
import { checkText, cleanVisitorText, textKinds } from '@/lib/text-rules'

describe('checkText', () => {
  it('passes an empty value: required is the field’s own check', () => {
    expect(checkText('', textKinds.title)).toBe(true)
    expect(checkText(undefined, textKinds.title)).toBe(true)
  })

  it('counts characters, not UTF-16 units, against the maximum', () => {
    expect(checkText('а'.repeat(40), textKinds.label)).toBe(true)
    expect(checkText('а'.repeat(41), textKinds.label)).toBe('До 40 знака (сега 41).')
    expect(checkText('✨'.repeat(10), textKinds.article)).toBe(true)
  })

  it('takes Bulgarian prose with its typography and Latin with diacritics', () => {
    expect(checkText('«Курс» – 295 € № 2, „Français“…', textKinds.title)).toBe(true)
    expect(checkText('Español, Deutsch: 100%', textKinds.line)).toBe(true)
    expect(checkText('¡Hola! ¿Cómo estás?', textKinds.line)).toBe(true)
    expect(checkText('ул. Самара №13 (вход Б)', textKinds.address)).toBe(true)
  })

  it('refuses invisible and bidi characters everywhere, named by their code', () => {
    expect(checkText('Курс​', textKinds.title)).toBe('Знакът U+200B не е позволен тук.')
    expect(checkText('a‮b', textKinds.notes)).toBe('Знакът U+202E не е позволен тук.')
    expect(checkText('a\u0007b', textKinds.visitorText)).toBe('Знакът U+0007 не е позволен тук.')
  })

  it('takes a line break only where the field has several lines', () => {
    expect(checkText('ред\nред', textKinds.short)).toBe(true)
    expect(checkText('ред\nред', textKinds.title)).toBe('Знакът нов ред не е позволен тук.')
  })

  it('keeps emoji to a news article’s text', () => {
    expect(checkText('Записване ✔', textKinds.article)).toBe(true)
    expect(checkText('Записване ✔', textKinds.title)).toBe('Знакът „✔“ не е позволен тук.')
    expect(checkText('مرحبا 你好', textKinds.title)).toBe('Знакът „م“ не е позволен тук.')
    expect(checkText('مرحبا 你好', textKinds.visitorName)).toBe(true)
  })

  it('checks the narrow classes', () => {
    expect(checkText('angliyski-ezik-b2', textKinds.slug)).toBe(true)
    expect(checkText('Angliyski', textKinds.slug)).toBe('Знакът „A“ не е позволен тук.')
    expect(checkText('+359 886 601 108', textKinds.phone)).toBe(true)
    expect(checkText('0886 601 108 (офис)', textKinds.phone)).toBe('Знакът „о“ не е позволен тук.')
    expect(checkText('BG58 IORT 8129 1003 0255 00', textKinds.identifier)).toBe(true)
    expect(checkText('08:30', textKinds.time)).toBe(true)
    expect(checkText('115302753', textKinds.digits)).toBe(true)
  })

  it('wants an address to start with https:// or a path on the site', () => {
    expect(checkText('https://www.cpdp.bg', textKinds.url)).toBe(true)
    expect(checkText('/api/files/file/a.pdf', textKinds.url)).toBe(true)
    expect(checkText('mailto:office@euro-alliance.net', textKinds.url)).toBe(true)
    expect(checkText('javascript:alert(1)', textKinds.url)).toMatch(/^Адрес/)
    expect(checkText('https://a.bg/b c', textKinds.url)).toBe('Знакът U+0020 не е позволен тук.')
    expect(checkText('/courses', textKinds.path)).toBe(true)
    expect(checkText('kursove', textKinds.path)).toBe('Път, който започва с /.')
  })
})

describe('cleanVisitorText', () => {
  it('drops what no field stores and keeps any script', () => {
    expect(cleanVisitorText(' Ива​ Петрова‮ ', textKinds.visitorName)).toBe('Ива Петрова')
    expect(cleanVisitorText('مرحبا 你好', textKinds.visitorName)).toBe('مرحبا 你好')
  })

  it('keeps line breaks in a text and turns them into spaces in a line', () => {
    expect(cleanVisitorText('a\r\nb\rc', textKinds.visitorText)).toBe('a\nb\nc')
    expect(cleanVisitorText('a\r\nb\tc', textKinds.visitorName)).toBe('a b c')
  })

  it('cuts to the length by characters', () => {
    expect([...cleanVisitorText('✨'.repeat(300), textKinds.visitorLine)]).toHaveLength(200)
  })

  it('leaves a value that then passes the field’s check', () => {
    const messy = 'Здравейте, \r\nимам\u0000 въпрос﻿'
    const clean = cleanVisitorText(messy, textKinds.visitorText)
    expect(checkText(clean, textKinds.visitorText)).toBe(true)
  })
})
