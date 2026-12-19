import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve as pathResolve, dirname } from 'node:path';
import fs from 'node:fs';

const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.mjs', '.json', '/index.ts', '/index.tsx', '/index.js'];

function findFile(basePath) {
  for (const ext of EXTENSIONS) {
    const candidate = basePath + ext;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const subPath = specifier.slice(2);
    const basePath = pathResolve('src', subPath);
    const matched = findFile(basePath);
    if (matched) {
      const isJson = matched.endsWith('.json');
      return {
        url: pathToFileURL(matched).href,
        format: isJson ? 'json' : undefined,
        importAttributes: isJson ? { type: 'json' } : context.importAttributes,
        shortCircuit: true,
      };
    }
  } else if (specifier.startsWith('.') && context.parentURL) {
    const parentPath = fileURLToPath(context.parentURL);
    const basePath = pathResolve(dirname(parentPath), specifier);
    const matched = findFile(basePath);
    if (matched) {
      const isJson = matched.endsWith('.json');
      return {
        url: pathToFileURL(matched).href,
        format: isJson ? 'json' : undefined,
        importAttributes: isJson ? { type: 'json' } : context.importAttributes,
        shortCircuit: true,
      };
    }
  }

  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    // CommonJS packages without an "exports" map (e.g. `next/server`) need the
    // file extension under strict ESM resolution; retry with `.js`.
    if (error?.code === 'ERR_MODULE_NOT_FOUND' && /^[@a-z]/.test(specifier) && !specifier.endsWith('.js')) {
      return nextResolve(`${specifier}.js`, context);
    }
    throw error;
  }
}
