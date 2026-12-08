/**
 * Reglas de la pantalla de combustible. Son las mismas que valida el backend
 * (docs/vehicle-fuel.md): acá solo evitan mandar algo que va a volver rechazado.
 */

export const MAX_TANK_LITERS = 2000

export interface FuelLoadDraft {
  fueledOn: string
  liters: string
  totalCost: string
  kilometers: string
  isFullTank: boolean
  notes: string
}

export type FuelLoadErrors = Partial<Record<'fueledOn' | 'liters' | 'totalCost' | 'kilometers' | 'notes', string>>

export function emptyFuelLoad(today: string): FuelLoadDraft {
  return { fueledOn: today, liters: '', totalCost: '', kilometers: '', isFullTank: false, notes: '' }
}

/**
 * Número escrito a mano. Acepta coma decimal ("35,5") y puntos de miles en los
 * importes ("52.000"). Vacío es null; algo que no es número, NaN.
 */
export function parseAmount(text: string): number | null {
  const value = text.trim().replace(/\s/g, '')
  if (!value) return null
  const normalized = value.includes(',')
    ? value.replace(/\./g, '').replace(',', '.')
    : /^\d{1,3}(\.\d{3})+$/.test(value) ? value.replace(/\./g, '') : value
  return /^-?\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : Number.NaN
}

const decimals = (value: number) => (String(value).split('.')[1] ?? '').length

export function capacityError(text: string): string | undefined {
  const value = parseAmount(text)
  if (value === null) return undefined
  if (Number.isNaN(value)) return 'Escribí un número.'
  if (value <= 0 || value > MAX_TANK_LITERS) return `Debe ser mayor que 0 y hasta ${MAX_TANK_LITERS} litros.`
  if (decimals(value) > 2) return 'Usá hasta dos decimales.'
  return undefined
}

export function fuelLoadErrors(draft: FuelLoadDraft, capacity: number | null | undefined, today: string): FuelLoadErrors {
  const errors: FuelLoadErrors = {}
  if (!draft.fueledOn) errors.fueledOn = 'Indicá el día de la carga.'
  else if (draft.fueledOn > today) errors.fueledOn = 'No puede ser una fecha futura.'

  const liters = parseAmount(draft.liters)
  if (liters === null) errors.liters = 'Indicá cuántos litros se cargaron.'
  else if (Number.isNaN(liters)) errors.liters = 'Escribí un número.'
  else if (liters <= 0 || liters > MAX_TANK_LITERS) errors.liters = `Debe ser mayor que 0 y hasta ${MAX_TANK_LITERS}.`
  else if (decimals(liters) > 2) errors.liters = 'Usá hasta dos decimales.'
  else if (capacity && liters > capacity) errors.liters = `En el tanque entran ${formatLiters(capacity)}.`

  const cost = parseAmount(draft.totalCost)
  if (cost !== null && (Number.isNaN(cost) || cost < 0)) errors.totalCost = 'Escribí un importe válido.'
  else if (cost !== null && decimals(cost) > 2) errors.totalCost = 'Usá hasta dos decimales.'

  const km = parseAmount(draft.kilometers)
  if (km !== null && (Number.isNaN(km) || km < 0 || !Number.isInteger(km))) errors.kilometers = 'Escribí los km sin decimales.'

  if (draft.notes.trim().length > 250) errors.notes = 'Hasta 250 caracteres.'
  return errors
}

/** El cuerpo del POST. Llamar solo si fuelLoadErrors no devolvió nada. */
export function toFuelLoadInput(draft: FuelLoadDraft) {
  return {
    fueledOn: draft.fueledOn,
    liters: parseAmount(draft.liters) ?? 0,
    totalCost: parseAmount(draft.totalCost),
    kilometers: parseAmount(draft.kilometers),
    isFullTank: draft.isFullTank,
    notes: draft.notes.trim() || null,
  }
}

/** "2026-12-04" → "04/12/2026". Sin pasar por Date: un día no tiene zona horaria. */
export function formatDay(day: string): string {
  return day.split('-').reverse().join('/')
}

export function formatLiters(liters: number): string {
  return `${liters.toLocaleString('es-AR', { maximumFractionDigits: 2 })} L`
}

/** Menos de esta fracción del tanque, sin llenarlo, es "poca carga". */
export const LOW_LOAD_FRACTION = 0.25

/**
 * Cómo se lee una carga en el historial. "Poca carga" solo se puede decir si el
 * camión tiene la capacidad cargada; sin ella, una carga sin llenar es "parcial".
 */
export function fuelLoadLevel(load: { liters: number; isFullTank: boolean }, capacity: number | null | undefined): 'full' | 'partial' | 'low' {
  if (load.isFullTank) return 'full'
  if (capacity && load.liters < capacity * LOW_LOAD_FRACTION) return 'low'
  return 'partial'
}

/** Totales de las cargas que se muestran. El costo suma solo las que lo tienen. */
export function fuelTotals(loads: readonly { liters: number; totalCost: number | null }[]) {
  const withCost = loads.filter((load) => load.totalCost !== null)
  return {
    liters: Math.round(loads.reduce((sum, load) => sum + load.liters, 0) * 100) / 100,
    cost: Math.round(withCost.reduce((sum, load) => sum + (load.totalCost ?? 0), 0) * 100) / 100,
    loadsWithoutCost: loads.length - withCost.length,
  }
}
