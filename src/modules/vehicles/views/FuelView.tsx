import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Button, DataTable, ErrorMessage, Field, Modal, Page, PageHeader, Panel, Textarea,
  currentBusinessDate, formatDateTime, formatMoney,
} from '../../core'
import { vehicleService } from '../services/vehicleService'
import type { Vehicle, VehicleFuelLoad } from '../services/vehicleService'
import {
  capacityError, emptyFuelLoad, formatDay, formatLiters, fuelLoadErrors, fuelLoadLevel, fuelTotals, parseAmount, toFuelLoadInput,
} from '../utils/fuelLoads'
import type { FuelLoadDraft } from '../utils/fuelLoads'

// Texto de color, como el resto del ERP: sin etiquetas ni fondos.
const levelText = {
  full: { label: 'Lleno', className: 'text-success' },
  partial: { label: 'Parcial', className: 'text-orange-600' },
  low: { label: 'Poca carga', className: 'text-danger' },
} as const

const fuelLoadsKey = (vehicleId: string) => ['vehicles', vehicleId, 'fuel-loads'] as const

function CapacityForm({ vehicle }: { vehicle: Vehicle }) {
  const cache = useQueryClient()
  const original = vehicle.fuelTankCapacityLiters == null ? '' : String(vehicle.fuelTankCapacityLiters).replace('.', ',')
  const [text, setText] = useState(original)
  const [saved, setSaved] = useState(false)
  const error = capacityError(text)
  const value = parseAmount(text)
  const changed = value !== (vehicle.fuelTankCapacityLiters ?? null)
  const save = useMutation({
    mutationFn: () => vehicleService.setFuelTankCapacity(vehicle.id, value),
    retry: false,
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ['vehicles'] })
      setSaved(true)
    },
  })
  return <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => {
    event.preventDefault()
    if (!error && changed && !save.isPending) save.mutate()
  }}>
    <div className="w-44">
      <Field label="Capacidad del tanque (litros)" inputMode="decimal" value={text} error={error}
        placeholder="Ej.: 60" onChange={(event) => { setText(event.target.value); setSaved(false); save.reset() }} />
    </div>
    {/* El botón y su mensaje en una fila propia: centrados entre sí, a la altura del campo. */}
    <div className="flex flex-wrap items-center gap-3">
      <Button type="submit" variant="primary" disabled={Boolean(error) || !changed || save.isPending}>
        {save.isPending ? 'Guardando...' : 'Guardar capacidad'}
      </Button>
      {/* Cada formulario guarda por separado: registrar una carga no guarda la capacidad. */}
      {changed && !error && !save.isPending && <p role="status" className="text-sm font-semibold text-warning">
        La capacidad todavía no está guardada.</p>}
      {saved && !changed && <p role="status" className="text-sm text-success">Capacidad guardada.</p>}
    </div>
    <div className="basis-full"><ErrorMessage error={save.error} /></div>
  </form>
}

function NewFuelLoadForm({ vehicle }: { vehicle: Vehicle }) {
  const cache = useQueryClient()
  const today = currentBusinessDate()
  const [draft, setDraft] = useState<FuelLoadDraft>(() => emptyFuelLoad(today))
  const [touched, setTouched] = useState(false)
  const [saved, setSaved] = useState(false)
  const errors = fuelLoadErrors(draft, vehicle.fuelTankCapacityLiters, today)
  const valid = !Object.keys(errors).length
  const shown = touched ? errors : {}
  const save = useMutation({
    mutationFn: () => vehicleService.registerFuelLoad(vehicle.id, toFuelLoadInput(draft)),
    retry: false,
    onSuccess: async () => {
      setDraft(emptyFuelLoad(today))
      setTouched(false)
      setSaved(true)
      await cache.invalidateQueries({ queryKey: fuelLoadsKey(vehicle.id) })
    },
  })
  const edit = (patch: Partial<FuelLoadDraft>) => { setDraft({ ...draft, ...patch }); setSaved(false); save.reset() }
  return <form className="flex flex-col gap-3" onSubmit={(event) => {
    event.preventDefault()
    setTouched(true)
    if (valid && !save.isPending) save.mutate()
  }}>
    <fieldset disabled={save.isPending} className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Field label="Día de la carga" type="date" max={today} value={draft.fueledOn} error={shown.fueledOn}
        onChange={(event) => edit({ fueledOn: event.target.value })} />
      <Field label="Litros cargados" inputMode="decimal" placeholder="Ej.: 35,5" value={draft.liters} error={shown.liters}
        onChange={(event) => edit({ liters: event.target.value })} />
      <Field label="Costo total ($, opcional)" inputMode="decimal" placeholder="Ej.: 52000" value={draft.totalCost} error={shown.totalCost}
        onChange={(event) => edit({ totalCost: event.target.value })} />
      <Field label="Km del tablero (opcional)" inputMode="numeric" value={draft.kilometers} error={shown.kilometers}
        onChange={(event) => edit({ kilometers: event.target.value })} />
      <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2 lg:col-span-4">
        <input type="checkbox" checked={draft.isFullTank} onChange={(event) => edit({ isFullTank: event.target.checked })} />
        Se llenó el tanque (cargó hasta que cortó el surtidor)
      </label>
      <div className="sm:col-span-2 lg:col-span-4">
        <Textarea label="Notas (opcional)" rows={2} maxLength={250} placeholder="Estación, número de ticket o factura"
          value={draft.notes} error={shown.notes} onChange={(event) => edit({ notes: event.target.value })} />
      </div>
    </fieldset>
    <ErrorMessage error={save.error} />
    {saved && <p role="status" className="text-sm">Carga registrada.</p>}
    <Button type="submit" variant="primary" className="self-end" disabled={save.isPending || (touched && !valid)}>
      {save.isPending ? 'Guardando...' : 'Registrar carga'}
    </Button>
  </form>
}

function FuelHistory({ vehicle }: { vehicle: Vehicle }) {
  const cache = useQueryClient()
  const loads = useQuery({ queryKey: fuelLoadsKey(vehicle.id), queryFn: () => vehicleService.listFuelLoads(vehicle.id) })
  const [toDelete, setToDelete] = useState<VehicleFuelLoad | null>(null)
  const remove = useMutation({
    mutationFn: (load: VehicleFuelLoad) => vehicleService.deleteFuelLoad(vehicle.id, load.id),
    retry: false,
    onSuccess: async () => {
      setToDelete(null)
      await cache.invalidateQueries({ queryKey: fuelLoadsKey(vehicle.id) })
    },
  })
  if (loads.isPending) return <p role="status">Cargando cargas...</p>
  if (loads.isError) return <div><ErrorMessage error={loads.error} /><Button variant="secondary" onClick={() => loads.refetch()}>Reintentar</Button></div>
  if (!loads.data.length) return <p className="text-sm text-muted">Todavía no hay cargas de combustible para este vehículo.</p>
  const totals = fuelTotals(loads.data)
  return <>
    <p className="text-sm text-muted">
      {loads.data.length} {loads.data.length === 1 ? 'carga' : 'cargas'} · {formatLiters(totals.liters)} · {formatMoney(totals.cost)}
      {totals.loadsWithoutCost > 0 && ` (${totals.loadsWithoutCost} sin costo)`}
    </p>
    <DataTable label={`Cargas de combustible de ${vehicle.name}`} className="min-w-[48rem]">
      <thead><tr>
        <th scope="col">Día</th><th scope="col" className="text-right">Litros</th><th scope="col">Tanque</th>
        <th scope="col" className="text-right">Km</th><th scope="col" className="text-right">Costo</th>
        <th scope="col">Notas</th><th scope="col">Registró</th><th scope="col">Acciones</th>
      </tr></thead>
      <tbody>{loads.data.map((load) => <tr key={load.id}>
        <td className="font-semibold">{formatDay(load.fueledOn)}</td>
        <td className="text-right tabular-nums">{formatLiters(load.liters)}</td>
        <td>{(({ label, className }) => <span className={`font-semibold ${className}`}>{label}</span>)(levelText[fuelLoadLevel(load, vehicle.fuelTankCapacityLiters)])}</td>
        <td className="text-right tabular-nums">{load.kilometers?.toLocaleString('es-AR') ?? '—'}</td>
        <td className="text-right tabular-nums">{load.totalCost === null ? '—' : formatMoney(load.totalCost)}</td>
        <td className="max-w-56 break-words">{load.notes ?? '—'}</td>
        <td className="text-sm text-muted">{load.registeredByName ?? '—'}<br />{formatDateTime(load.registeredAt)}</td>
        <td><Button variant="danger" onClick={() => { remove.reset(); setToDelete(load) }}
          aria-label={`Anular carga del ${formatDay(load.fueledOn)} de ${formatLiters(load.liters)}`}>Anular</Button></td>
      </tr>)}</tbody>
    </DataTable>
    {toDelete && <Modal title="Anular carga" busy={remove.isPending} onClose={() => setToDelete(null)} footer={<>
      <Button variant="secondary" disabled={remove.isPending} onClick={() => setToDelete(null)}>Volver</Button>
      <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate(toDelete)}>
        {remove.isPending ? 'Anulando...' : 'Anular carga'}
      </Button>
    </>}>
      <p>¿Anular la carga del {formatDay(toDelete.fueledOn)} de {formatLiters(toDelete.liters)}? Deja de contar en el historial.</p>
      <ErrorMessage error={remove.error} />
    </Modal>}
  </>
}

function VehicleFuelCard({ vehicle }: { vehicle: Vehicle }) {
  // El historial se pide recién al desplegar: con toda la flota cerrada no se consulta nada.
  const [open, setOpen] = useState(false)
  const capacity = vehicle.fuelTankCapacityLiters
  return <details className="ui-card min-w-0" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-4">
      <h2 className="text-lg font-semibold">{vehicle.name} <span className="text-sm font-normal text-muted">({vehicle.licensePlate})</span></h2>
      <span className="flex flex-wrap items-center gap-2 text-sm text-muted">
        {capacity ? <span className="font-semibold text-success">Tanque: {formatLiters(capacity)}</span>
          : <span className="font-semibold text-danger">Sin capacidad cargada</span>}
        {open ? 'ocultar ▴' : 'ver cargas ▾'}
      </span>
    </summary>
    {open && <div className="flex flex-col gap-4 border-t border-line p-4">
      <CapacityForm vehicle={vehicle} />
      <Panel title="Nueva carga"><NewFuelLoadForm vehicle={vehicle} /></Panel>
      <Panel title="Historial"><FuelHistory vehicle={vehicle} /></Panel>
    </div>}
  </details>
}

export function FuelView() {
  const vehicles = useQuery({ queryKey: ['vehicles', 'all'], queryFn: vehicleService.listAll })
  return <Page className="mx-auto flex max-w-6xl flex-col gap-5 p-4 md:p-6">
    <PageHeader title="Combustible" description="Elegí un vehículo para cargar la capacidad del tanque y registrar sus cargas de combustible." />
    {vehicles.isPending ? <p role="status">Cargando vehículos...</p>
      : vehicles.isError ? <div><ErrorMessage error={vehicles.error} /><Button variant="secondary" onClick={() => vehicles.refetch()}>Reintentar</Button></div>
      : !vehicles.data.length ? <p>Todavía no hay vehículos. Crealos en Vehículos para registrar su combustible.</p>
      : <div className="flex flex-col gap-3">{vehicles.data.map((vehicle) => <VehicleFuelCard key={vehicle.id} vehicle={vehicle} />)}</div>}
  </Page>
}
