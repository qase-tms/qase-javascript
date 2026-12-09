import { EnvType } from './env-type';
import {
  EnvEnum,
  EnvTestOpsEnum,
  EnvApiEnum,
  EnvRunEnum,
  EnvLocalEnum,
  EnvPlanEnum,
  EnvBatchEnum,
  EnvAttachmentsEnum,
  EnvConfigurationsEnum,
  EnvLoggingEnum,
} from './env-enum';

import { DriverEnum } from '../writer';
import { ConfigType } from '../config';
import { FormatEnum } from '../writer/driver-enum';
import { ExternalLinkType } from '../models/config/TestOpsOptionsType';

/**
 * @param {EnvType} env
 * @returns {ConfigType}
 */
export const envToConfig = (env: EnvType): ConfigType => ({
  mode: env[EnvEnum.mode],
  fallback: env[EnvEnum.fallback],
  debug: env[EnvEnum.debug],
  environment: env[EnvEnum.environment],
  captureLogs: env[EnvEnum.captureLogs],
  markAsFlaky: env[EnvEnum.markAsFlaky],
  rootSuite: env[EnvEnum.rootSuite],
  statusMapping: env[EnvEnum.statusMapping] ? 
    Object.fromEntries(
      env[EnvEnum.statusMapping].split(',').map(item => {
        const [from, to] = item.split('=');
        return [from?.trim() ?? '', to?.trim() ?? ''];
      })
    ) : undefined,

  testops: {
    project: env[EnvTestOpsEnum.project],
    uploadAttachments: env[EnvTestOpsEnum.uploadAttachments],
    statusFilter: env[EnvTestOpsEnum.statusFilter]?.split(',').map(status => status.trim()) ?? undefined,
    showPublicReportLink: env[EnvTestOpsEnum.showPublicReportLink],

    api: {
      token: env[EnvApiEnum.token],
      host: env[EnvApiEnum.host],
      timeout: env[EnvApiEnum.timeout],
      retries: env[EnvApiEnum.retries],
      retryBackoff: env[EnvApiEnum.retryBackoff],
    },

    run: {
      id: env[EnvRunEnum.id],
      title: env[EnvRunEnum.title],
      description: env[EnvRunEnum.description],
      complete: env[EnvRunEnum.complete],
      ciInfo: env[EnvRunEnum.ciInfo],
      tags: env[EnvRunEnum.tags]?.split(',').map(tag => tag.trim()),
      externalLink: env[EnvRunEnum.externalLink] ? (() => {
        try {
          const externalLinkValue = env[EnvRunEnum.externalLink];
          if (!externalLinkValue) return undefined;
          
          const parsed = JSON.parse(externalLinkValue) as { type: string; link: string };
          
          // Validate that type is a valid ExternalLinkType value
          if (parsed.type !== 'jiraCloud' && parsed.type !== 'jiraServer') {
            return undefined;
          }
          
          return {
            type: parsed.type as ExternalLinkType,
            link: parsed.link,
          };
        } catch {
          return undefined;
        }
      })() : undefined,
    },

    plan: {
      id: env[EnvPlanEnum.id],
      filter: env[EnvPlanEnum.filter],
      includeTestsWithoutId: env[EnvPlanEnum.includeTestsWithoutId],
    },

    batch: {
      size: env[EnvBatchEnum.size],
    },
    attachments: (env[EnvAttachmentsEnum.concurrency] !== undefined || env[EnvAttachmentsEnum.timeout] !== undefined) ? {
      concurrency: env[EnvAttachmentsEnum.concurrency],
      timeout: env[EnvAttachmentsEnum.timeout],
    } : undefined,
    defect: env[EnvTestOpsEnum.defect],
    configurations: (env[EnvConfigurationsEnum.values] || env[EnvConfigurationsEnum.createIfNotExists] !== undefined) ? {
      values: env[EnvConfigurationsEnum.values]?.split(',').map(item => {
        const [name, value] = item.split('=');
        return { name: (name ?? '').trim(), value: value ? value.trim() : '' };
      }),
      createIfNotExists: env[EnvConfigurationsEnum.createIfNotExists],
    } : undefined,
  },

  report: {
    connections: {
      [DriverEnum.local]: {
        path: env[EnvLocalEnum.path],
        format: env[EnvLocalEnum.format] as FormatEnum | undefined,
      },
    },
  },

  logging: (env[EnvLoggingEnum.console] !== undefined || env[EnvLoggingEnum.file] !== undefined) ? {
    console: env[EnvLoggingEnum.console],
    file: env[EnvLoggingEnum.file],
  } : undefined,
});
