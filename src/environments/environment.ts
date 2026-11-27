export const environment = {
  production: false,
  /**
   * La API está en la misma dirección que la web, bajo /api.
   * - Desarrollo: `ng serve` reenvía /api a http://localhost:3001 (proxy.conf.json).
   * - Producción: la API sirve la web, así que /api es la misma API.
   */
  host: '/api',
  version: '1.0.0',
};
