export class SensorinError extends Error {
  public readonly code: string;

  constructor(code: string, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
    this.code = code;
  }
}

export class ValidationError extends SensorinError {
  constructor(message: string, options?: ErrorOptions) {
    super('VALIDATION_ERROR', message, options);
  }
}

export class MessagingTimeoutError extends SensorinError {
  constructor(message = 'Waktu tunggu pemindaian Sensorin habis.', options?: ErrorOptions) {
    super('MESSAGING_TIMEOUT', message, options);
  }
}

export class OffscreenInitError extends SensorinError {
  constructor(message = 'Gagal menyiapkan dokumen pemindaian lokal.', options?: ErrorOptions) {
    super('OFFSCREEN_INIT_ERROR', message, options);
  }
}

export class InvalidCredentialsError extends SensorinError {
  constructor(message = 'Master Password atau PIN tidak sesuai.', options?: ErrorOptions) {
    super('INVALID_CREDENTIALS', message, options);
  }
}
