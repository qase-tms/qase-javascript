import { readFileSync } from 'fs';
import { dirname, join } from 'path';

const readVersion = (pathToPackageJson: string, name: string): string | undefined => {
  try {
    const packageObject: unknown = JSON.parse(readFileSync(pathToPackageJson, 'utf8'));

    if (
      typeof packageObject === 'object' &&
      packageObject &&
      'version' in packageObject &&
      (!('name' in packageObject) || packageObject.name === name)
    ) {
      return String(packageObject.version);
    }
  } catch {/* ignore */}

  return undefined;
};

// Packages such as @wdio/cli list only their entry points in `exports`, so
// `require.resolve('<name>/package.json')` throws ERR_PACKAGE_PATH_NOT_EXPORTED.
const findInNodeModules = (name: string, cwd: string): string | undefined => {
  let dir = cwd;

  for (;;) {
    const version = readVersion(join(dir, 'node_modules', name, 'package.json'), name);
    if (version !== undefined) {
      return version;
    }

    const parent = dirname(dir);
    if (parent === dir) {
      return undefined;
    }
    dir = parent;
  }
};

/**
 * @param {string} name
 * @param {string} cwd directory to resolve the package from
 * @returns {undefined | string}
 */
export const getPackageVersion = (name: string, cwd: string = process.cwd()) => {
  try {
    const pathToPackageJson = require.resolve(`${name}/package.json`, {
      paths: [cwd],
    });

    const version = readVersion(pathToPackageJson, name);
    if (version !== undefined) {
      return version;
    }
  } catch {/* ignore */}

  return findInNodeModules(name, cwd);
};
