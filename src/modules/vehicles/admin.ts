// Lo que solo usa el panel de administración. Lo importa únicamente src/app/admin,
// que se carga aparte: así el celular del chofer no descarga estas pantallas.
export { VehicleListView } from './views/VehicleListView'
export { VehicleFormView } from './views/VehicleFormView'
export { ScheduleView } from './views/ScheduleView'
export { VehicleControlView } from './views/VehicleControlView'
export { FuelView } from './views/FuelView'
export { KilometersReadingsCard } from './components/KilometersReadingsCard'
export { kilometersReadingsKey } from './utils/kilometersReadings'
