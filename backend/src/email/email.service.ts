import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SettingsService } from '../settings/settings.service';
import {
  EmailConfig,
  EmailProviderPreset,
  SendEmailInput,
} from './email.types';
import { EmailTemplateService } from './email-template.service';

type NodemailerModule = {
  createTransport: (options: Record<string, unknown>) => {
    sendMail: (message: Record<string, unknown>) => Promise<unknown>;
  };
};

const EMAIL_PRESETS: Record<
  EmailProviderPreset,
  { host: string; port: number; secure: boolean }
> = {
  CUSTOM_SMTP: { host: '', port: 587, secure: false },
  GMAIL: { host: 'smtp.gmail.com', port: 587, secure: false },
  DOMAIN_SMTP: { host: '', port: 587, secure: false },
  MAILJET_SMTP: { host: 'in-v3.mailjet.com', port: 587, secure: false },
  SENDGRID_SMTP: { host: 'smtp.sendgrid.net', port: 587, secure: false },
  AWS_SES_SMTP: { host: '', port: 587, secure: false },
};

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    private readonly settingsService: SettingsService,
    private readonly templateService: EmailTemplateService,
    private readonly configService: ConfigService,
  ) {}

  async sendMail(input: SendEmailInput): Promise<void> {
    const config = await this.settingsService.getEmailConfig();
    await this.sendWithConfig(input, config, false);
  }

  async sendPasswordResetEmail(input: {
    to: string;
    userName: string;
    resetUrl: string;
  }): Promise<void> {
    await this.sendMail({
      to: input.to,
      template: 'password-reset',
      variables: {
        appName: this.getAppName(),
        userName: input.userName,
        resetUrl: input.resetUrl,
        expiresInMinutes: 30,
      },
    });
  }

  async sendTestEmail(
    to: string,
    override?: Partial<EmailConfig>,
  ): Promise<void> {
    const savedConfig = await this.settingsService.getEmailConfig();
    await this.sendWithConfig(
      {
        to,
        template: 'test-email',
        variables: {
          appName: this.getAppName(),
          sentAt: new Date().toISOString(),
        },
      },
      { ...savedConfig, ...override, enabled: true },
      true,
    );
  }

  getPresetDefaults(preset: EmailProviderPreset) {
    return EMAIL_PRESETS[preset] ?? EMAIL_PRESETS.CUSTOM_SMTP;
  }

  private async sendWithConfig(
    input: SendEmailInput,
    config: EmailConfig,
    throwConfigurationErrors: boolean,
  ): Promise<void> {
    if (!config.enabled && !throwConfigurationErrors) return;

    const normalizedConfig = this.applyPreset(config);
    const missing = this.getMissingConfig(normalizedConfig);
    if (missing.length) {
      const message = `Email is not configured: ${missing.join(', ')}`;
      if (throwConfigurationErrors) throw new BadRequestException(message);
      this.logger.warn(message);
      return;
    }

    const template = this.templateService.render(
      input.template,
      input.variables,
    );
    const from = normalizedConfig.fromName
      ? `"${normalizedConfig.fromName.replace(/"/g, '\\"')}" <${normalizedConfig.fromAddress}>`
      : normalizedConfig.fromAddress;

    try {
      const nodemailer = await this.loadNodemailer();
      const transport = nodemailer.createTransport({
        host: normalizedConfig.smtpHost,
        port: normalizedConfig.smtpPort,
        secure: normalizedConfig.smtpSecure,
        auth: {
          user: normalizedConfig.smtpUsername,
          pass: normalizedConfig.smtpPassword,
        },
      });

      await transport.sendMail({
        to: input.to,
        from,
        replyTo: normalizedConfig.replyTo || undefined,
        subject: input.subject ?? template.subject,
        html: template.html,
        text: template.text,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (throwConfigurationErrors) {
        throw new ServiceUnavailableException(`Email send failed: ${message}`);
      }
      this.logger.error(`Email send failed: ${message}`);
    }
  }

  private applyPreset(config: EmailConfig): EmailConfig {
    const defaults = this.getPresetDefaults(config.providerPreset);
    return {
      ...config,
      smtpHost: config.smtpHost || defaults.host,
      smtpPort: config.smtpPort || defaults.port,
      smtpSecure: config.smtpSecure || defaults.secure,
    };
  }

  private getMissingConfig(config: EmailConfig): string[] {
    return [
      ['fromAddress', config.fromAddress],
      ['smtpHost', config.smtpHost],
      ['smtpPort', String(config.smtpPort || '')],
      ['smtpUsername', config.smtpUsername],
      ['smtpPassword', config.smtpPassword],
    ]
      .filter(([, value]) => !String(value ?? '').trim())
      .map(([key]) => key);
  }

  private async loadNodemailer(): Promise<NodemailerModule> {
    try {
      return (await import('nodemailer')) as NodemailerModule;
    } catch {
      throw new ServiceUnavailableException(
        'nodemailer is not installed. Run the backend package install before sending email.',
      );
    }
  }

  private getAppName(): string {
    return this.configService.get<string>('APP_NAME', 'Ubumwe Archive');
  }
}
