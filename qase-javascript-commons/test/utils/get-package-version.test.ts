import { expect } from '@jest/globals';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { getPackageVersion } from '../../src/utils/get-package-version';

describe('getPackageVersion', () => {
  let root: string;

  const writePackage = (dir: string, name: string, contents: string) => {
    const packageDir = join(dir, 'node_modules', name);
    mkdirSync(packageDir, { recursive: true });
    writeFileSync(join(packageDir, 'package.json'), contents);
    writeFileSync(join(packageDir, 'index.js'), 'module.exports = {};');
  };

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'qase-package-version-'));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('returns the version of a package that exports its package.json', () => {
    writePackage(root, 'plain-package', JSON.stringify({ name: 'plain-package', version: '1.2.3' }));

    expect(getPackageVersion('plain-package', root)).toBe('1.2.3');
  });

  it('returns the version of a package whose exports hide package.json', () => {
    writePackage(root, '@scope/cli', JSON.stringify({
      name: '@scope/cli',
      version: '9.32.0',
      exports: { '.': { require: './index.js' } },
    }));

    expect(getPackageVersion('@scope/cli', root)).toBe('9.32.0');
  });

  it('finds a package with hidden package.json in a parent node_modules', () => {
    writePackage(root, '@scope/cli', JSON.stringify({
      name: '@scope/cli',
      version: '9.32.0',
      exports: { '.': { import: './index.js' } },
    }));
    const nested = join(root, 'packages', 'e2e');
    mkdirSync(nested, { recursive: true });

    expect(getPackageVersion('@scope/cli', nested)).toBe('9.32.0');
  });

  it('skips a package.json that belongs to another package', () => {
    writePackage(root, 'aliased', JSON.stringify({
      name: 'something-else',
      version: '1.0.0',
      exports: { '.': './index.js' },
    }));

    expect(getPackageVersion('aliased', root)).toBeUndefined();
  });

  it('converts a non-string version to a string', () => {
    writePackage(root, 'numeric', JSON.stringify({ name: 'numeric', version: 123 }));

    expect(getPackageVersion('numeric', root)).toBe('123');
  });

  it('returns undefined when the package is not installed', () => {
    expect(getPackageVersion('not-installed-package', root)).toBeUndefined();
  });

  it('returns undefined when package.json is invalid JSON', () => {
    writePackage(root, 'broken', 'invalid json');

    expect(getPackageVersion('broken', root)).toBeUndefined();
  });

  it('returns undefined when package.json has no version field', () => {
    writePackage(root, 'no-version', JSON.stringify({ name: 'no-version' }));

    expect(getPackageVersion('no-version', root)).toBeUndefined();
  });
});
