import { Attachment, TestStepType } from 'qase-javascript-commons';

export interface Metadata {
  title: string | undefined;
  ignore: boolean;
  mute: boolean;
  comment: string | undefined;
  suite: string | undefined;
  fields: Record<string, string>;
  parameters: Record<string, string>;
  groupParams: Record<string, string>;
  tags: string[];
  steps: TestStepType[];
  attachments: Attachment[];
  /** Console output of the test, recorded when `captureLogs` is on. */
  stdout: string;
  stderr: string;
}
