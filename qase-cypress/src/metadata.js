import { MetadataManager } from './metadata/manager';

module.exports = function(on) {
  on('task', {
    qaseTitle(value) {
      MetadataManager.setTitle(value);
      return null;
    },
  });

  on('task', {
    qaseFields(value) {
      MetadataManager.setFields(value);
      return null;
    },
  });

  on('task', {
    qaseIgnore() {
      MetadataManager.setIgnore();
      return null;
    },
  });

  on('task', {
    qaseMute() {
      MetadataManager.setMute();
      return null;
    },
  });

  on('task', {
    qaseParameters(value) {
      MetadataManager.setParameters(value);
      return null;
    },
  });

  on('task', {
    qaseGroupParameters(value) {
      MetadataManager.setGroupParams(value);
      return null;
    },
  });

  on('task', {
    qaseSuite(value) {
      MetadataManager.setSuite(value);
      return null;
    },
  });

  on('task', {
    qaseComment(value) {
      MetadataManager.setComment(value);
      return null;
    },
  });

  on('task', {
    qaseTags(value) {
      MetadataManager.setTags(value);
      return null;
    },
  });

  on('task', {
    qaseStepStart(value) {
      MetadataManager.addStepStart(value);
      return null;
    },
  });

  on('task', {
    qaseStepEnd(value) {
      MetadataManager.addStepEnd(value);
      return null;
    },
  });

  on('task', {
    qaseAttach(value) {
      MetadataManager.addAttach(value);
      return null;
    },
  });

  on('task', {
    qaseCucumberStepStart(value) {
      MetadataManager.addCucumberStep(value);
      return null;
    },
  });

  on('task', {
    qaseLog(message) {
      console.log(message);
      return null;
    },
  });

  on('task', {
    qaseLogs(logs) {
      MetadataManager.addLogs(logs);
      return null;
    },
  });

  on('task', {
    qaseNetworkRequest(data) {
      MetadataManager.addNetworkRequest(data);
      return null;
    },
  });
};
