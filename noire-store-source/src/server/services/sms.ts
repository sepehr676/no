/**
 * Pluggable SMS Provider abstraction for future Iranian SMS OTP activation.
 * Real SMS OTP remains disabled initially; development registration/login is
 * strictly isolated behind AUTH_MODE=development.
 */

export interface SmsSendResult {
  sent: boolean;
  provider: string;
  message: string;
}

export interface SmsProvider {
  readonly name: string;
  sendOtp(mobile: string, code: string): Promise<SmsSendResult>;
}

class DisabledSmsProvider implements SmsProvider {
  readonly name = 'disabled';

  async sendOtp(_mobile: string, _code: string): Promise<SmsSendResult> {
    return {
      sent: false,
      provider: this.name,
      message: 'ارسال پیامک در نسخه فعلی غیرفعال است.',
    };
  }
}

export function getAuthMode(): 'development' | 'sms' {
  const raw = (process.env.AUTH_MODE || 'development').toLowerCase();
  if (process.env.NODE_ENV === 'production' && raw !== 'sms' && raw !== 'development') {
    return 'sms';
  }
  return raw === 'sms' ? 'sms' : 'development';
}

export function getSmsProvider(): SmsProvider {
  return new DisabledSmsProvider();
}
