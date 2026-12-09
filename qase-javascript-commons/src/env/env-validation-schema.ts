import { JSONSchemaType } from 'env-schema';

import { EnvType } from './env-type';
import {
  EnvApiEnum, EnvBatchEnum,
  EnvAttachmentsEnum,
  EnvEnum,
  EnvLocalEnum,
  EnvPlanEnum,
  EnvRunEnum,
  EnvTestOpsEnum,
  EnvConfigurationsEnum,
  EnvLoggingEnum,
} from './env-enum';

import { ModeEnum } from '../options';
import { FormatEnum } from '../writer';

/**
 * @type {JSONSchemaType<EnvType>}
 */
export const envValidationSchema: JSONSchemaType<EnvType> = {
  type: 'object',

  properties: {
    [EnvEnum.mode]: {
      type: 'string',
      enum: [ModeEnum.report, ModeEnum.testops, ModeEnum.testops_multi, ModeEnum.off],
      nullable: true,
    },
    [EnvEnum.fallback]: {
      type: 'string',
      enum: [ModeEnum.report, ModeEnum.testops, ModeEnum.testops_multi, ModeEnum.off],
      nullable: true,
    },
    [EnvEnum.debug]: {
      type: 'boolean',
      nullable: true,
    },
    [EnvEnum.environment]: {
      type: 'string',
      nullable: true,
    },
    [EnvEnum.captureLogs]: {
      type: 'boolean',
      nullable: true,
    },
    [EnvEnum.markAsFlaky]: {
      type: 'boolean',
      nullable: true,
    },
    [EnvEnum.rootSuite]: {
      type: 'string',
      nullable: true,
    },
    [EnvEnum.statusMapping]: {
      type: 'string',
      nullable: true,
    },

    [EnvTestOpsEnum.project]: {
      type: 'string',
      nullable: true,
    },
    [EnvTestOpsEnum.uploadAttachments]: {
      type: 'boolean',
      nullable: true,
    },
    [EnvTestOpsEnum.defect]: {
      type: 'boolean',
      nullable: true,
    },
    [EnvTestOpsEnum.statusFilter]: {
      type: 'string',
      nullable: true,
    },
    [EnvTestOpsEnum.showPublicReportLink]: {
      type: 'boolean',
      nullable: true,
    },

    [EnvApiEnum.token]: {
      type: 'string',
      nullable: true,
    },
    [EnvApiEnum.host]: {
      type: 'string',
      nullable: true,
    },
    [EnvApiEnum.timeout]: {
      type: 'number',
      nullable: true,
    },
    [EnvApiEnum.retries]: {
      type: 'number',
      nullable: true,
    },
    [EnvApiEnum.retryBackoff]: {
      type: 'number',
      nullable: true,
    },

    [EnvRunEnum.id]: {
      type: 'number',
      nullable: true,
    },
    [EnvRunEnum.title]: {
      type: 'string',
      nullable: true,
    },
    [EnvRunEnum.description]: {
      type: 'string',
      nullable: true,
    },
    [EnvRunEnum.complete]: {
      type: 'boolean',
      nullable: true,
    },
    [EnvRunEnum.ciInfo]: {
      type: 'boolean',
      nullable: true,
    },
    [EnvRunEnum.tags]: {
      type: 'string',
      nullable: true,
    },
    [EnvRunEnum.externalLink]: {
      type: 'string',
      nullable: true,
    },

    [EnvPlanEnum.id]: {
      type: 'number',
      nullable: true,
    },
    [EnvPlanEnum.filter]: {
      type: 'boolean',
      nullable: true,
    },
    [EnvPlanEnum.includeTestsWithoutId]: {
      type: 'boolean',
      nullable: true,
    },

    [EnvBatchEnum.size]: {
      type: 'number',
      nullable: true,
    },

    [EnvAttachmentsEnum.concurrency]: {
      type: 'number',
      nullable: true,
    },
    [EnvAttachmentsEnum.timeout]: {
      type: 'number',
      nullable: true,
    },

    [EnvConfigurationsEnum.values]: {
      type: 'string',
      nullable: true,
    },
    [EnvConfigurationsEnum.createIfNotExists]: {
      type: 'boolean',
      nullable: true,
    },

    [EnvLocalEnum.path]: {
      type: 'string',
      nullable: true,
    },
    [EnvLocalEnum.format]: {
      type: 'string',
      enum: [FormatEnum.json, FormatEnum.jsonp],
      nullable: true,
    },

    [EnvLoggingEnum.console]: {
      type: 'boolean',
      nullable: true,
    },
    [EnvLoggingEnum.file]: {
      type: 'boolean',
      nullable: true,
    },
  },
};
