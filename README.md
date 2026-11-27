# DHAGAMA_WEB

Web de **Dhagama Transportes**: Angular 22, Angular Material y Tailwind CSS 4. Misma estructura, autenticación y componentes base que `king_moon_web`, con un diseño propio en naranja `#F26722` (el color del logo y de la aplicación anterior).

La web solo habla con `DHAGAMA_API` (rutas bajo `/api`). Toda la lógica de cálculo vive en la base de datos (`DHAGAMA_DB`), así que la web muestra lo que la API devuelve.

## Requisitos

- Node.js 20 o más nuevo
- `DHAGAMA_API` encendida en `http://localhost:3001`

## Desarrollo

```bash
npm install
npm start            # http://localhost:4200  (reenvía /api a la API y /socket.io al socket)
```

## Producción

```bash
npm run build        # genera dist/dhagama_web/browser
```

En producción la API sirve la web desde la misma dirección: define `WEB_DIST` en el `.env` de la API con la ruta de `dist/dhagama_web/browser`. Así no hace falta CORS y la cookie de sesión es del mismo sitio.

## Pantallas y permisos

| Área | Pantalla | Administrador | Coordinador | Auxiliar |
|---|---|:-:|:-:|:-:|
| Operación | Inicio | ✔ | ✔ | ✔ |
| | Viajes: capturar, editar, gastos | ✔ | ✔ | ✔ |
| | Viajes: foliar y eliminar | ✔ | ✔ | |
| | Facturas, viajes de la factura y abonos | ✔ | ✔ | |
| | Nómina de operadores y de propietarios | ✔ | | |
| Catálogos | Clientes, destinos, propietarios, operadores, unidades, tarifas: consultar | ✔ | ✔ | ✔ |
| | Catálogos: crear, editar, desactivar, eliminar | ✔ | ✔ | |
| Reportes | Viajes | ✔ | ✔ | ✔ |
| | Facturas y saldo de clientes | ✔ | ✔ | |
| | Pagos a operadores y a propietarios | ✔ | | |
| Administración | Usuarios, accesos, parámetros | ✔ | | |

Los permisos se validan en la API. La web solo oculta lo que el rol no puede usar.

## Estructura

```
src/app/
  layout/shell.ts        menú lateral por área y barra superior
  guards/                authGuard, noAuthGuard y roleGuard
  services/              un servicio por área; request.service es el único cliente HTTP
  models/                tipos de la API (business.model.ts) y de usuarios
  shared/                componentes comunes: badge, alert, stat-card, page-header, formato de dinero y fechas, CSV
  screens/
    catalogs/            una sola lista y un solo formulario para los seis catálogos (catalog-defs.ts los describe)
    travels/             lista (también es el reporte), formulario, gastos, folio y detalle
    bills/               lista (también es el reporte), formulario, detalle, viajes y abonos
    payroll/             pendientes por persona y pago
    reports/             saldo de clientes y pagos
    settings/            parámetros de cálculo
    users/, login-log/   usuarios y bitácora de accesos
```

## Estilo

- El tema de Material se define en `src/styles.scss` (paleta naranja, tipografía Montserrat) y los colores de Tailwind salen de las variables `--mat-sys-*` en `src/tailwind.css`, así los dos usan los mismos colores.
- Los estados llevan color: viaje (Capturado gris, Foliado azul, Facturado verde, No se factura violeta) y factura (Creada azul, Por vencer ámbar, Vencida rojo, Pagada verde, Cancelada gris).

## Tiempo real

Opcional. Si `DHAGAMA_SOCKET` está encendido, las pantallas se recargan solas cuando otro usuario cambia algo. Sin él, todo funciona igual y aparece un ícono de nube tachada.
