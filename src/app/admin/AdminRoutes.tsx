import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ProductFormView, ProductListView } from '../../modules/products/admin'
import {
  ReceiveSessionView,
  CorrectReceptionView,
  RouteSettlementView,
  DailySummaryView,
  SessionDetailView,
  SessionListView,
  ReceptionView,
  AdminOpenSessionView,
  PendingSettlementsView,
  TransferView,
} from '../../modules/sessions/admin'
import { VehicleLoadView, RemovedLoadsView, RestockView, RestockListView } from '../../modules/vehicleLoads'
import { VehicleListView, VehicleFormView, ScheduleView, VehicleControlView, FuelView } from '../../modules/vehicles/admin'
import { DriverListView, DriverFormView } from '../../modules/drivers/admin'
import { ZoneFormView, ZoneListView } from '../../modules/zones/admin'
import { CustomerDetailView, CustomerFormView, CustomerListView, RemovalRequestsView } from '../../modules/customers/admin'
import { RoutePlanningView } from '../../modules/routePlanning'
import { PromotionDetailView, PromotionListView } from '../../modules/promotions/admin'
import { CustomerActivityView, ExpectedLoadView, PromotionSettingsView, WorkingHoursView } from './ConfigurationView'
import { AdminLayout } from './AdminLayout'
import { AdminHomeView } from './AdminHomeView'
import { AlertsView } from './AlertsView'
import { ModuleRoute } from './ModuleRoute'

// Estadísticas carga la librería de gráficos: se baja recién al entrar.
const VehiclePerformanceView = lazy(() => import('../../modules/reports').then((module) => ({ default: module.VehiclePerformanceView })))
const SalesByPeriodView = lazy(() => import('../../modules/reports').then((module) => ({ default: module.SalesByPeriodView })))
const DriverControlView = lazy(() => import('../../modules/driverControl/admin').then((module) => ({ default: module.DriverControlView })))
const InspectionReportView = lazy(() => import('../../modules/inspections/admin').then((module) => ({ default: module.InspectionReportView })))
const AccessControlView = lazy(() => import('../../modules/driverControl/admin').then((module) => ({ default: module.AccessControlView })))
const RouteSheetView = lazy(() => import('../../modules/reports').then((module) => ({ default: module.RouteSheetView })))
const ContainerCorrectionView = lazy(() => import('../../modules/reports').then((module) => ({ default: module.ContainerCorrectionView })))

/**
 * Las pantallas del panel, bajo /panel. El router las carga aparte (lazy): el admin
 * las baja una vez al entrar y el celular del chofer no las descarga nunca.
 */
export function AdminRoutes() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<AdminHomeView />} />
        <Route path="alertas" element={<AlertsView />} />
        <Route path="configuracion" element={<Navigate to="horario-laboral" replace />} />
        <Route path="configuracion/horario-laboral" element={<WorkingHoursView />} />
        <Route path="configuracion/actividad-clientes" element={<CustomerActivityView />} />
        <Route path="configuracion/promociones" element={<PromotionSettingsView />} />
        <Route path="configuracion/capacidad-vehiculo" element={<ExpectedLoadView />} />
        <Route path="promociones" element={<PromotionListView />} />
        <Route path="promociones/:id" element={<PromotionDetailView />} />
        <Route path="vehiculos" element={<VehicleListView />} />
        <Route path="vehiculos/nuevo" element={<VehicleFormView />} />
        <Route path="vehiculos/:id" element={<VehicleFormView />} />
        <Route path="choferes" element={<DriverListView />} />
        <Route path="choferes/nuevo" element={<DriverFormView />} />
        <Route path="choferes/:id" element={<DriverFormView />} />
        <Route path="clientes" element={<CustomerListView />} />
        <Route path="corregir-envases" element={<Suspense fallback={<p className="p-6 text-muted">Cargando...</p>}><ContainerCorrectionView /></Suspense>} />
        <Route path="recorridos" element={<RoutePlanningView />} />
        <Route path="clientes/nuevo" element={<CustomerFormView />} />
        <Route path="bajas" element={<RemovalRequestsView />} />
        <Route path="clientes/:id/editar" element={<CustomerFormView />} />
        <Route path="clientes/:id" element={<CustomerDetailView />} />
        <Route path="carga" element={<VehicleLoadView />} />
        <Route path="carga/bajadas" element={<RemovedLoadsView />} />

        <Route path="agenda" element={<ScheduleView />} />
        <Route path="liquidacion" element={<RouteSettlementView />} />
        <Route path="rendiciones" element={<PendingSettlementsView />} />
        <Route path="resumen-diario" element={<DailySummaryView />} />
        <Route path="hoja-de-ruta" element={<Suspense fallback={<p className="p-6 text-muted">Cargando la hoja de ruta...</p>}><RouteSheetView /></Suspense>} />
        <Route path="ventas" element={<Suspense fallback={<p role="status" className="p-6 text-muted">Cargando…</p>}><SalesByPeriodView /></Suspense>} />

        <Route path="control-en-ruta" element={<Suspense fallback={<p role="status" className="p-6 text-muted">Cargando…</p>}><InspectionReportView /></Suspense>} />
        {/* Módulo extra "Control y estadísticas" (PLANES.md): sin el módulo, vuelven al Home. */}
        <Route element={<ModuleRoute module="control" />}>
          <Route path="control-vehiculos" element={<VehicleControlView />} />
          <Route path="combustible" element={<FuelView />} />
          <Route path="control-choferes" element={<Suspense fallback={<p role="status" className="p-6 text-muted">Cargando…</p>}><DriverControlView /></Suspense>} />
          <Route path="control-sesiones" element={<Suspense fallback={<p role="status" className="p-6 text-muted">Cargando…</p>}><AccessControlView /></Suspense>} />
          <Route path="estadisticas" element={<Suspense fallback={<p className="p-6 text-muted">Cargando estadísticas...</p>}><VehiclePerformanceView /></Suspense>} />
        </Route>

        <Route path="salidas" element={<SessionListView />} />
        <Route path="recepcion" element={<ReceptionView />} />
        <Route path="salidas/abrir" element={<AdminOpenSessionView />} />
        <Route path="salidas/:id" element={<SessionDetailView />} />
        <Route path="salidas/:id/recepcion" element={<ReceiveSessionView />} />
        <Route path="salidas/:id/correccion" element={<CorrectReceptionView />} />
        <Route path="salidas/:id/recarga" element={<RestockView />} />
        <Route path="recargas" element={<RestockListView />} />
        <Route path="pases" element={<TransferView />} />

        {/* El segmento fijo le gana al dinamico en el router, asi que "nuevo" nunca
            se toma por un id. */}
        <Route path="catalogo" element={<ProductListView />} />
        <Route path="catalogo/nuevo" element={<ProductFormView />} />
        <Route path="catalogo/:id" element={<ProductFormView />} />

        <Route path="zonas" element={<ZoneListView />} />
        <Route path="zonas/nueva" element={<ZoneFormView />} />
        <Route path="zonas/:id" element={<ZoneFormView />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
