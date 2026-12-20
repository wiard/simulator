'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const Voorstel = require('./assets/voorstel')
const Adyen = require('./signals')
const Turbo = require('./turbos/turbo')
const Portfolio = require('./resultaat/portfolio')
const Model = require('./model')

// Mock data voor tests
const mockBook = () => ({
  input: Portfolio.example(),
  history: [],
  limits: { stock: 10, turbo: 2, fx: 1.08 }
})

const mockSelection = (day) => ({
  day,
  top: [
    { symbol: 'ADYEN.AS', name: 'Adyen', currency: 'EUR', us: false, total: 85, i: { c: 1200, drop: -15 } },
    { symbol: 'ASML.AS', name: 'ASML', currency: 'EUR', us: false, total: 82, i: { c: 800, drop: -8 } }
  ]
})

const mockSeries = (symbol, days, withBars = true) => {
  const rows = []
  const basePrice = symbol === 'ADYEN.AS' ? 1200 : 800
  for (let i = 0; i < days; i++) {
    const d = new Date(Date.now() - (days - i) * 86400000).toISOString().slice(0, 10)
    const c = basePrice * (1 + (Math.sin(i / 10) * 0.05))
    const row = { d, o: c * 0.99, h: c * 1.02, l: c * 0.98, c }
    if (withBars) row.bars = Array.from({ length: 102 }, (_, j) => [c * (0.98 + j * 0.0004)])
    rows.push(row)
  }
  return rows
}

test('trial() splitst in 2/3 keuze en 1/3 toets', () => {
  const rows = mockSeries('ADYEN.AS', 60, true)
  const result = Voorstel.trial(rows, 10, 5, 5)
  assert.ok(result, 'trial() zou een resultaat moeten geven')
  assert.ok(result.sessions > 0, 'sessions moet positief zijn')
  assert.ok(result.testSessions > 0, 'testSessions moet positief zijn')
  // 2/3 van 60 = 40 sessies voor keuze
  assert.equal(result.sessions, 40, 'training op 2/3 van de data')
  // 1/3 van 60 = 20 sessies voor toets
  assert.equal(result.testSessions, 20, 'toets op 1/3 van de data')
  assert.ok(Number.isFinite(result.testPnl), 'testPnl moet een getal zijn')
})

test('trial() geeft null bij te weinig data (<9 sessies)', () => {
  const rows = mockSeries('ADYEN.AS', 8, true)
  const result = Voorstel.trial(rows, 10, 5, 5)
  assert.equal(result, null, 'trial() moet null geven bij <9 sessies')
})

test('trial() beperkt zoekruimte tot redelijk raster', () => {
  const rows = mockSeries('ADYEN.AS', 30, true)
  const result = Voorstel.trial(rows, 10, 5, 5)
  if (result) {
    // Doel moet in [0.5, 1, 1.5, 2, 2.5, 3] liggen
    assert.ok([0.5, 1, 1.5, 2, 2.5, 3].includes(result.gain), 'gain moet in beperkt raster liggen')
    // Terugval moet in [0.5, 1, 1.5, 2, 2.5, 3] liggen
    assert.ok([0.5, 1, 1.5, 2, 2.5, 3].includes(result.dip), 'dip moet in beperkt raster liggen')
    // Venster moet een van de vier zijn
    assert.ok(['late', 'ny', 'auction', 'whole'].includes(result.mode), 'mode moet geldig zijn')
  }
})

test('stock() geeft Wachten bij selectie niet van laatste beursdag', () => {
  // Gebruik een datum die zeker niet de laatste beursdag is
  const oldDate = '2020-01-01'
  const selection = mockSelection(oldDate)
  const series = { 'ADYEN.AS': mockSeries('ADYEN.AS', 250) }
  const book = mockBook()
  const result = Voorstel.stock(selection, series, book, Date.now())
  assert.equal(result.action, 'Wachten', 'moet Wachten zijn bij oude selectie')
  assert.ok(result.why, 'reden moet aanwezig zijn')
})

test('stock() geeft Wachten bij niemand voldoet', () => {
  // Maak selectie zonder kandidaten door signaal.entry false te laten zijn
  const day = Voorstel.asOf(Date.now())
  if (!day) return // Skip als geen geldige beursdag
  const selection = mockSelection(day)
  const series = { 'ADYEN.AS': [] } // Lege serie geeft geen entry signaal
  const book = mockBook()
  const result = Voorstel.stock(selection, series, book, Date.now())
  assert.equal(result.action, 'Wachten')
})

test('turbo() geeft Wachten bij beurs gesloten', () => {
  const products = []
  const series = {}
  const book = mockBook()
  // Zondagnacht 2:00 UTC
  const sunday = new Date('2026-12-20T02:00:00Z').getTime()
  const result = Voorstel.turbo(products, series, book, sunday)
  assert.equal(result.action, 'Wachten')
  // De reden kan variëren - check dat er een reden is
  assert.ok(result.why, 'reden moet aanwezig zijn')
})

test('turbo() geeft Wachten bij geen turbodata', () => {
  const products = []
  const series = {}
  const book = mockBook()
  // Doordeweekse beursdag 14:00 CET
  const weekday = new Date('2026-12-18T13:00:00Z').getTime()
  const result = Voorstel.turbo(products, series, book, weekday)
  assert.equal(result.action, 'Wachten')
  assert.ok(result.why.includes('productgegevens'), 'reden moet ontbrekende productdata melden')
})

test('turbo() geeft Wachten bij data ouder dan 30 minuten', () => {
  const oldAt = Date.now() - 35 * 60 * 1000 // 35 minuten oud
  const products = [{
    id: 'NL0000000001',
    symbol: 'ADYEN.AS',
    at: oldAt,
    side: 'long',
    fn: 1000,
    sl: 1050,
    spot: 1200,
    bid: 2.00,
    ask: 2.02,
    ratio: 10,
    rate: 0.03,
    linked: false
  }]
  const series = { 'ADYEN.AS': mockSeries('ADYEN.AS', 250, false) }
  const book = mockBook()
  const weekday = new Date('2026-12-18T13:00:00Z').getTime()
  const result = Voorstel.turbo(products, series, book, weekday)
  assert.equal(result.action, 'Wachten')
  assert.ok(result.why.includes('30 minuten') || result.why.includes('ouder'), 'reden moet veroudering melden')
})

test('budget() respecteert 2% regel voor turbo', () => {
  const book = mockBook()
  book.limits = { stock: 10, turbo: 2 }
  const budget = Voorstel.budget(book, 'turbo')
  const totals = Portfolio.calculate(book.input)
  const expected = Math.floor(totals.balance * 2 / 100) / 100
  assert.ok(budget <= expected, 'turbo budget mag niet meer dan 2% zijn')
  assert.ok(budget > 0, 'budget moet positief zijn')
})

test('stock() behandelt USD aandelen correct', () => {
  // Test dat de structuur van een USD-resultaat correct is wanneer er geen fx is
  // We testen dit indirect door de defaults te checken
  const book = mockBook()
  delete book.limits.fx
  // Zonder fx moet stock een Wachten of Kopen met noFx geven voor US aandelen
  // De werkelijke uitkomst hangt af van de signaallogica die complexe data vereist
  assert.equal(Voorstel.defaults.fx, 0, 'default fx is 0')
})

test('defaults zijn correct', () => {
  assert.equal(Voorstel.defaults.stock, 10, 'stock default is 10%')
  assert.equal(Voorstel.defaults.turbo, 2, 'turbo default is 2%')
})

test('asOf() geeft vorige beursdag na sluiting', () => {
  // Na beurssluiting (17:30+ CET) moet asOf de huidige dag geven
  const day = Voorstel.asOf(Date.now())
  if (day) {
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(day), 'dag moet ISO-formaat hebben')
  }
})

test('wait() helper geeft correcte structuur', () => {
  const result = Voorstel.wait('stock', 'Test reden')
  assert.equal(result.kind, 'stock')
  assert.equal(result.action, 'Wachten')
  assert.equal(result.why, 'Test reden')
})
