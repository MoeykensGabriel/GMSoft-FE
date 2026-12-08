import { api } from '../../core'
import type { PagedResult } from '../../core'

export type VehicleType = 'Motorcycle' | 'Car' | 'Pickup' | 'Van' | 'Truck'

export type LoadRange = { productId: string; min: number | null; max: number | null }

export interface Vehicle {
  id: string
  name: string
  licensePlate: string
  type: VehicleType
  currentKilometers: number
  /** La próxima salida lee el km del tablero. */
  kilometersCheckPending?: boolean
  /** Desde cuándo el km es confiable; nulo si nunca se aceptó una lectura. */
  kilometersCheckedAt?: string | null
  /** Litros que entran en el tanque; nulo hasta que la oficina lo cargue. */
  fuelTankCapacityLiters?: number | null
}

/** Una carga de combustible (GET /api/vehicles/{id}/fuel-loads). */
export interface VehicleFuelLoad {
  id: string
  /** Día de la carga, YYYY-MM-DD. */
  fueledOn: string
  liters: number
  totalCost: number | null
  kilometers: number | null
  isFullTank: boolean
  notes: string | null
  registeredAt: string
  registeredByName: string | null
}

export type VehicleFuelLoadInput = Omit<VehicleFuelLoad, 'id' | 'registeredAt' | 'registeredByName'>

/** Km de un camión en un período, solo desde que se revisó su km (GET /api/reports/vehicle-kilometers). */
export interface VehicleKilometersLine {
  vehicleId: string
  vehicleName: string
  licensePlate: string
  sessions: number
  totalKilometers: number
  averagePerSession: number | null
  medianPerSession: number | null
  minPerSession: number | null
  maxPerSession: number | null
  daysWorked: number
  averagePerDay: number | null
  zeroKilometerSessions: number
  kilometersBetweenSessions: number
  routes: { route: string; sessions: number; averagePerSession: number | null; medianPerSession: number | null; minPerSession: number | null; maxPerSession: number | null }[]
}

export type VehicleInput = Omit<Vehicle, 'id' | 'kilometersCheckPending' | 'kilometersCheckedAt' | 'fuelTankCapacityLiters'> & { kilometersReason?: string }

/** Lo que leyó el chofer en el tablero, para que la oficina lo acepte o lo rechace. */
export interface KilometersReading {
  id: string
  vehicleId: string
  vehicleName: string
  licensePlate: string
  driverName: string
  sessionId: string
  kilometers: number
  previousKilometers: number
  readAt: string
}

export interface VehicleKilometersCorrection {
  correctedAt: string
  previousKilometers: number
  newKilometers: number
  reason: string
  correctedByName: string | null
}

/**
 * Una carga puesta arriba del camion y todavia sin salir. Va linea por linea y no
 * sumada por producto porque cada una se baja por separado: la oficina carga en
 * varias tandas y se equivoca en una sola.
 */
export interface VehicleLoadLine {
  isOutsideWorkingHours: boolean
  id: string
  productId: string
  productDetail: string
  quantity: number
  loadedAt: string
  routeDays: number[] | null
}

/** La carga pendiente sumada por producto, con los dias de la proxima salida. */
export interface VehicleLoadSummary {
  routeDays: number[]
  lines: { productId: string; productDetail: string; quantity: number }[]
}

/**
 * Como esta un camion de cara a la carga del deposito. Son las dos unicas cosas que
 * deciden si se lo puede cargar.
 */
export interface VehicleLoadStatus {
  id: string
  name: string
  licensePlate: string
  /** Tiene una salida abierta: no esta en el deposito. */
  isOnRoute: boolean
  /** Unidades ya cargadas y sin salir. */
  pendingUnits: number
}

export interface RemovedVehicleLoad {
  id: string
  productDetail: string
  quantity: number
  loadedAt: string
  removedAt: string
  /** Null en lo bajado antes de que se registrara quién. */
  removedByUserName: string | null
}

export const vehicleService = {
  getPendingKilometersReadings: () => api.get<KilometersReading[]>('/api/vehicles/kilometers-readings/pending'),
  acceptKilometersReading: (id: string) => api.post<void>(`/api/vehicles/kilometers-readings/${id}/accept`),
  rejectKilometersReading: (id: string) => api.post<void>(`/api/vehicles/kilometers-readings/${id}/reject`),
  getLoadRanges: (vehicleId: string) => api.get<LoadRange[]>(`/api/vehicles/${vehicleId}/load-ranges`),
  saveLoadRanges: (vehicleId: string, ranges: LoadRange[]) =>
    api.put<void>(`/api/vehicles/${vehicleId}/load-ranges`, {
      ranges: ranges.filter((range) => range.min !== null || range.max !== null),
    }),
  /** Litros que entran en el tanque; null la borra. */
  setFuelTankCapacity: (vehicleId: string, capacityLiters: number | null) =>
    api.put<void>(`/api/vehicles/${vehicleId}/fuel-tank`, { vehicleId, capacityLiters }),
  /** Historial de cargas de combustible, de la más nueva a la más vieja. */
  listFuelLoads: (vehicleId: string) => api.get<VehicleFuelLoad[]>(`/api/vehicles/${vehicleId}/fuel-loads`),
  registerFuelLoad: (vehicleId: string, input: VehicleFuelLoadInput) =>
    api.post<string>(`/api/vehicles/${vehicleId}/fuel-loads`, { vehicleId, ...input }),
  /** Anula una carga hecha por error. */
  deleteFuelLoad: (vehicleId: string, fuelLoadId: string) =>
    api.del<void>(`/api/vehicles/${vehicleId}/fuel-loads/${fuelLoadId}`),
  getKilometersCorrections: (id: string) => api.get<VehicleKilometersCorrection[]>(`/api/vehicles/${id}/kilometers-corrections`),
  listPage: (page: number, search: string) => api.get<PagedResult<Vehicle>>(
    `/api/vehicles?page=${page}&pageSize=20&search=${encodeURIComponent(search)}`),
  create: (input: VehicleInput) => api.post<string>('/api/vehicles', input),
  update: (id: string, input: VehicleInput) => api.put<void>(`/api/vehicles/${id}`, { id, ...input }),
  listAll: async (): Promise<Vehicle[]> => {
    const rows: Vehicle[] = []
    let page = 1
    while (true) {
      const result = await api.get<PagedResult<Vehicle>>(`/api/vehicles?pageSize=100&page=${page}`)
      rows.push(...result.items)
      if (!result.hasNextPage) return rows
      page++
    }
  },
  list: (pageSize = 100) => api.get<PagedResult<Vehicle>>(`/api/vehicles?pageSize=${pageSize}`),

  /** La flota con su estado de carga, para saber a cual se puede cargar. */
  getLoadStatus: () => api.get<VehicleLoadStatus[]>('/api/vehicles/load-status'),

  getById: (id: string) => api.get<Vehicle>(`/api/vehicles/${id}`),
  getKilometersReport: (from: string, to: string) => api.get<{ from: string; to: string; vehicles: VehicleKilometersLine[] }>(
    `/api/reports/vehicle-kilometers?${new URLSearchParams({ from, to })}`),

  /** Lo que el camion tiene cargado esperando salir. Tambien lo lee el chofer. */
  getPendingLoad: (vehicleId: string) =>
    api.get<VehicleLoadLine[]>(`/api/vehicles/${vehicleId}/load`),

  /** La misma carga sumada por producto: una linea aunque se haya subido en tandas. */
  getPendingLoadSummary: (vehicleId: string) =>
    api.get<VehicleLoadSummary>(`/api/vehicles/${vehicleId}/load/summary`),

  /**
   * Sube una tanda al camion. Falla con 409 si el camion ya esta en la calle.
   * Repetir el mismo clientRequestId no vuelve a cargar: devuelve la hora original.
   */
  registerLoad: (
    vehicleId: string,
    items: { productId: string; quantity: number }[],
    routeDays: number[],
    clientRequestId: string,
    confirmOutsideWorkingHours = false,
    /** Los items son la carga completa: lo que estaba arriba se baja en la misma operación. */
    replacePending = false,
  ) =>
    api.post<{ loadedAt: string }>(`/api/vehicles/${vehicleId}/load`, { vehicleId, items, routeDays, clientRequestId, confirmOutsideWorkingHours, replacePending }),

  updateRouteDays: (vehicleId: string, routeDays: number[]) =>
    api.put<void>(`/api/vehicles/${vehicleId}/load/route-days`, { vehicleId, routeDays }),

  removeLoad: (vehicleId: string, loadId: string) =>
    api.del<void>(`/api/vehicles/${vehicleId}/load/${loadId}`),

  /** Lo último que se bajó del camión antes de salir, lo más reciente primero. */
  listRemovedLoads: (vehicleId: string) => api.get<RemovedVehicleLoad[]>(`/api/vehicles/${vehicleId}/load/removed`),

  /** Vacía el camión: baja toda la carga que todavía no salió. Devuelve cuántos renglones bajó. */
  clearLoad: (vehicleId: string) => api.del<number>(`/api/vehicles/${vehicleId}/load`),
}
