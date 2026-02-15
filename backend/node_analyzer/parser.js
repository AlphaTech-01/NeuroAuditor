const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const fs = require('fs');
const path = require('path');
const { globbySync } = require('globby');

function analyzeProject(rootDir) {
    const files = globbySync(['**/*.{js,jsx,ts,tsx}'], {
        cwd: rootDir,
        ignore: ['**/node_modules/**', '**/dist/**', '**/build/**'],
        absolute: true
    });

    const nodes = [];
    const links = [];

    files.forEach(file => {
        const relativePath = path.relative(rootDir, file);
        const code = fs.readFileSync(file, 'utf-8');

        nodes.push({ id: relativePath, type: 'file' });

        try {
            const ast = parser.parse(code, {
                sourceType: 'module',
                plugins: ['jsx', 'typescript', 'classProperties', 'decorators-legacy'],
            });

            let imports = 0;
            let methods = 0;

            traverse(ast, {
                ImportDeclaration(pathNode) {
                    imports++;
                    const source = pathNode.node.source.value;
                    if (source.startsWith('.')) {
                        // Internal import
                        let targetPath = path.join(path.dirname(relativePath), source);
                        links.push({ source: relativePath, target: targetPath, type: 'import' });
                    }
                },
                ClassMethod(pathNode) {
                    methods++;
                },
                FunctionDeclaration(pathNode) {
                    methods++;
                    if (pathNode.parentPath.isProgram()) {
                        const name = pathNode.node.id ? pathNode.node.id.name : 'Anonymous';
                        const node_id = `${relativePath}::${name}`;
                        nodes.push({ id: node_id, type: 'function', name: name });
                        links.push({ source: relativePath, target: node_id, type: 'contains' });
                    }
                },
                ArrowFunctionExpression(pathNode) {
                    if (pathNode.parentPath.isVariableDeclarator()) {
                        methods++;
                        if (pathNode.parentPath.parentPath.parentPath.isProgram()) {
                            const name = pathNode.parentPath.node.id.name;
                            const node_id = `${relativePath}::${name}`;
                            nodes.push({ id: node_id, type: 'function', name: name });
                            links.push({ source: relativePath, target: node_id, type: 'contains' });
                        }
                    }
                }
            });

            const fileNode = nodes.find(n => n.id === relativePath);
            if (fileNode) fileNode.metrics = { imports, methods };

        } catch (e) {
            // console.error(`Error parsing ${file}:`, e.message);
        }
    });

    return { nodes, links };
}

const rootDir = process.argv[2] || '.';
console.log(JSON.stringify(analyzeProject(path.resolve(rootDir))));
