import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

const source = readFileSync(new URL('../src/modules/vehicles/utils/fuelLoads.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
const module = { exports: {} }
new Function('require', 'module', 'exports', outputText)(() => ({}), module, module.exports)
const { parseAmount, capacityError, fuelLoadErrors, toFuelLoadInput, emptyFuelLoad, formatDay, fuelTotals } = module.exports

const today = '2026-12-04'
const draft = (patch = {}) => ({ ...emptyFuelLoad(today), liters: '35', ...patch })

test('los números aceptan coma decimal y puntos de miles', () => {
  assert.equal(parseAmount(''), null)
  assert.equal(parseAmount('  '), null)
  assert.equal(parseAmount('35,5'), 35.5)
  assert.equal(parseAmount('35.5'), 35.5)
  assert.equal(parseAmount('52.000'), 52000)
  assert.equal(parseAmount('1.234.567,89'), 1234567.89)
  assert.ok(Number.isNaN(parseAmount('abc')))
  assert.ok(Number.isNaN(parseAmount('3,5,1')))
})

test('la capacidad es opcional, positiva, hasta 2000 y con dos decimales', () => {
  assert.equal(capacityError(''), undefined)
  assert.equal(capacityError('60'), undefined)
  assert.equal(capacityError('2000'), undefined)
  for (const bad of ['0', '-1', '2000,01', '50,123', 'x']) assert.ok(capacityError(bad), bad)
})

test('una carga válida no tiene errores y se arma el cuerpo del POST', () => {
  const ok = draft({ liters: '35,5', totalCost: '52.000', kilometers: '100450', isFullTank: true, notes: '  YPF  ' })
  assert.deepEqual(fuelLoadErrors(ok, 60, today), {})
  assert.deepEqual(toFuelLoadInput(ok), {
    fueledOn: today, liters: 35.5, totalCost: 52000, kilometers: 100450, isFullTank: true, notes: 'YPF',
  })
  assert.deepEqual(toFuelLoadInput(draft()), {
    fueledOn: today, liters: 35, totalCost: null, kilometers: null, isFullTank: false, notes: null,
  })
})

test('litros obligatorios, positivos y que entren en el tanque', () => {
  assert.ok(fuelLoadErrors(draft({ liters: '' }), null, today).liters)
  assert.ok(fuelLoadErrors(draft({ liters: '0' }), null, today).liters)
  assert.ok(fuelLoadErrors(draft({ liters: '10,555' }), null, today).liters)
  assert.match(fuelLoadErrors(draft({ liters: '40,5' }), 40, today).liters, /40 L/)
  assert.equal(fuelLoadErrors(draft({ liters: '40' }), 40, today).liters, undefined)
  // Sin capacidad cargada no hay tope propio del camión.
  assert.equal(fuelLoadErrors(draft({ liters: '900' }), null, today).liters, undefined)
})

test('fecha obligatoria y no futura; costo, km y notas validados', () => {
  assert.ok(fuelLoadErrors(draft({ fueledOn: '' }), null, today).fueledOn)
  assert.ok(fuelLoadErrors(draft({ fueledOn: '2026-12-05' }), null, today).fueledOn)
  assert.equal(fuelLoadErrors(draft({ fueledOn: '2026-11-30' }), null, today).fueledOn, undefined)
  assert.ok(fuelLoadErrors(draft({ totalCost: '-1' }), null, today).totalCost)
  assert.ok(fuelLoadErrors(draft({ kilometers: '10,5' }), null, today).kilometers)
  assert.ok(fuelLoadErrors(draft({ kilometers: '-3' }), null, today).kilometers)
  assert.ok(fuelLoadErrors(draft({ notes: 'x'.repeat(251) }), null, today).notes)
})

test('el día se muestra sin pasar por la zona horaria', () => {
  assert.equal(formatDay('2026-12-04'), '04/12/2026')
})

test('los totales suman litros y solo los costos informados', () => {
  assert.deepEqual(fuelTotals([]), { liters: 0, cost: 0, loadsWithoutCost: 0 })
  assert.deepEqual(fuelTotals([
    { liters: 35.5, totalCost: 52000 },
    { liters: 20.25, totalCost: null },
    { liters: 0.1, totalCost: 0.2 },
  ]), { liters: 55.85, cost: 52000.2, loadsWithoutCost: 1 })
})

test('el historial marca lleno, parcial o poca carga según la capacidad', () => {
  const { fuelLoadLevel } = module.exports
  assert.equal(fuelLoadLevel({ liters: 5, isFullTank: true }, 60), 'full')
  assert.equal(fuelLoadLevel({ liters: 14.99, isFullTank: false }, 60), 'low')
  assert.equal(fuelLoadLevel({ liters: 15, isFullTank: false }, 60), 'partial')
  // Sin capacidad no se puede saber si es poca.
  assert.equal(fuelLoadLevel({ liters: 2, isFullTank: false }, null), 'partial')
})
