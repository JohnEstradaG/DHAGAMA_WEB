export interface ResponseModel<T = unknown> {
  date: string;
  message: 'ok' | 'error';
  description: string;
  response: T;
}
