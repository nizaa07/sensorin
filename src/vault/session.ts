/**
 * Volatile in-memory session holder for the unlocked RSA privateKey.
 * Never persists the key to storage; automatically locks after idle timeout
 * or when the Options/Dashboard tab is closed.
 */
export class VaultSessionManager {
  private privateKey: CryptoKey | null = null;
  private expiresAt = 0;
  private timeoutMs = 5 * 60 * 1000;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private onLockCallback: (() => void) | null = null;

  public isUnlocked(): boolean {
    return this.privateKey !== null;
  }

  public getPrivateKey(): CryptoKey | null {
    return this.privateKey;
  }

  public getRemainingSeconds(): number {
    if (!this.privateKey) return 0;
    return Math.max(0, Math.ceil((this.expiresAt - Date.now()) / 1000));
  }

  public setOnLock(cb: () => void): void {
    this.onLockCallback = cb;
  }

  public setTimeoutMinutes(minutes: number): void {
    this.timeoutMs = Math.max(1, minutes) * 60 * 1000;
    if (this.privateKey) {
      this.touch();
    }
  }

  public unlock(privateKey: CryptoKey, autoLockMinutes: number): void {
    this.privateKey = privateKey;
    this.timeoutMs = Math.max(1, autoLockMinutes) * 60 * 1000;
    this.touch();
    this.startTicker();
  }

  public touch(): void {
    if (!this.privateKey) return;
    this.expiresAt = Date.now() + this.timeoutMs;
  }

  public lock(): void {
    this.privateKey = null;
    this.expiresAt = 0;
    this.stopTicker();
    this.onLockCallback?.();
  }

  private startTicker(): void {
    this.stopTicker();
    this.tickTimer = setInterval(() => {
      if (this.privateKey && Date.now() >= this.expiresAt) {
        this.lock();
      }
    }, 1000);
  }

  private stopTicker(): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }
}
