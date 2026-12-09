import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { API, SignatureKind } from 'typescript/unstable/sync';

export function readPublicNames(root) {
  const config = resolve(root, 'tsconfig.json');
  const api = new API({ cwd: root });
  try {
    const project = api.updateSnapshot({ openProjects: [config] }).getProject(config);
    if (!project) throw new Error('tsconfig.json: cannot open the TypeScript project');
    const { checker, program } = project;
    const names = new Map();
    function readExports(path) {
      const source = program.getSourceFile(resolve(root, path));
      const module = source && checker.getSymbolAtLocation(source);
      if (!module) throw new Error(`${path}: cannot read the package entry point`);
      for (const value of checker.getPropertiesOfType(checker.getTypeOfSymbol(module))) names.set(value.name, path);
      return module;
    }
    const module = readExports('src/index.ts');
    const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
    for (const [subpath, target] of Object.entries(pkg.exports)) {
      const runtime = typeof target === 'string' ? target : target.import;
      if (subpath === '.' || !runtime?.endsWith('.js')) continue;
      const specifier = pkg.name + subpath.slice(1);
      const path = project.compilerOptions.paths?.[specifier]?.[0];
      if (!path) throw new Error(`tsconfig.json: missing source path for ${specifier}`);
      readExports(path.replace(/^\.\//, ''));
    }
    for (const [typeName, prefix] of [
      ['Viewport', 'Viewport.'], ['ViewportEvents', 'event:'],
      ['MapConfiguration', 'MapConfiguration.'], ['InteractionOptions', 'InteractionOptions.'],
    ]) {
      const symbol = checker.getMemberInModuleExports(module, typeName);
      if (!symbol) throw new Error(`src/index.ts: missing public type ${typeName}`);
      for (const property of checker.getPropertiesOfType(checker.getDeclaredTypeOfSymbol(symbol))) {
        if (typeName === 'Viewport') {
          const type = checker.getNonNullableType(checker.getTypeOfSymbol(property));
          if (!checker.getSignaturesOfType(type, SignatureKind.Call).length) continue;
        }
        names.set(prefix + property.name, 'src/index.ts');
      }
    }
    return names;
  } finally {
    api.close();
  }
}
