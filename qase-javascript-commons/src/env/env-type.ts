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

import { ModeEnum } from '../options';
import { FormatEnum } from '../writer';

export interface EnvType {
  [EnvEnum.mode]?: `${ModeEnum}`;
  [EnvEnum.fallback]?: `${ModeEnum}`;
  [EnvEnum.debug]?: boolean;
  [EnvEnum.environment]?: string;
  [EnvEnum.captureLogs]?: boolean;
  [EnvEnum.markAsFlaky]?: boolean;
  [EnvEnum.rootSuite]?: string;
  [EnvEnum.statusMapping]?: string;

  [EnvTestOpsEnum.project]?: string;
  [EnvTestOpsEnum.uploadAttachments]?: boolean;
  [EnvTestOpsEnum.defect]?: boolean;
  [EnvTestOpsEnum.statusFilter]?: string;
  [EnvTestOpsEnum.showPublicReportLink]?: boolean;

  [EnvApiEnum.token]?: string;
  [EnvApiEnum.host]?: string;
  [EnvApiEnum.timeout]?: number;
  [EnvApiEnum.retries]?: number;
  [EnvApiEnum.retryBackoff]?: number;

  [EnvRunEnum.id]?: number;
  [EnvRunEnum.title]?: string;
  [EnvRunEnum.description]?: string;
  [EnvRunEnum.complete]?: boolean;
  [EnvRunEnum.tags]?: string;
  [EnvRunEnum.externalLink]?: string;
  [EnvRunEnum.ciInfo]?: boolean;

  [EnvPlanEnum.id]?: number;
  [EnvPlanEnum.filter]?: boolean;
  [EnvPlanEnum.includeTestsWithoutId]?: boolean;

  [EnvBatchEnum.size]?: number;

  [EnvAttachmentsEnum.concurrency]?: number;
  [EnvAttachmentsEnum.timeout]?: number;

  [EnvConfigurationsEnum.values]?: string;
  [EnvConfigurationsEnum.createIfNotExists]?: boolean;

  [EnvLocalEnum.path]?: string;
  [EnvLocalEnum.format]?: `${FormatEnum}`;

  [EnvLoggingEnum.console]?: boolean;
  [EnvLoggingEnum.file]?: boolean;
}
