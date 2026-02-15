import React, { useState } from 'react';
import { ChevronRight, ChevronDown, FileCode, Folder, Coffee, Terminal, Box } from 'lucide-react';

const FileTree = ({ nodes, onSelect }) => {
    const [expanded, setExpanded] = useState({});

    // Group nodes by directory
    const buildTree = () => {
        const tree = {};
        if (!nodes || !Array.isArray(nodes)) return tree;

        nodes.forEach(node => {
            if (node.type === 'file' && node.id) {
                // Normalize and split by both / and \
                const nodeId = String(node.id);
                const normalizedPath = nodeId.replace(/\\/g, '/');
                const parts = normalizedPath.split('/');
                let current = tree;
                parts.forEach((part, i) => {
                    if (i === parts.length - 1) {
                        current[part] = { id: node.id, type: 'file' };
                    } else {
                        if (!current[part]) current[part] = {};
                        current = current[part];
                    }
                });
            }
        });
        return tree;
    };

    const toggle = (path) => {
        setExpanded(prev => ({ ...prev, [path]: !prev[path] }));
    };

    const renderTree = (item, name, path = '') => {
        const fullPath = path ? `${path}/${name}` : name;
        if (item.type === 'file') {
            return (
                <div
                    key={fullPath}
                    onClick={() => onSelect(item.id)}
                    className="flex items-center gap-2 py-1.5 px-3 hover:bg-slate-800/50 cursor-pointer rounded-md text-slate-400 hover:text-blue-400 transition-colors group"
                >
                    <FileCode size={14} className="text-slate-500 group-hover:text-blue-500" />
                    <span className="text-xs font-mono truncate">{name}</span>
                </div>
            );
        }

        return (
            <div key={fullPath} className="ml-2">
                <div
                    onClick={() => toggle(fullPath)}
                    className="flex items-center gap-2 py-1.5 px-2 hover:bg-slate-800/30 cursor-pointer rounded-md text-slate-300 hover:text-white transition-colors"
                >
                    {expanded[fullPath] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    <Folder size={14} className="text-blue-500/80" />
                    <span className="text-xs font-semibold tracking-tight">{name}</span>
                </div>
                {expanded[fullPath] && (
                    <div className="ml-2 border-l border-slate-800/50 pl-2">
                        {Object.keys(item).map(key => renderTree(item[key], key, fullPath))}
                    </div>
                )}
            </div>
        );
    };

    const tree = buildTree();
    return (
        <div className="space-y-1 overflow-y-auto max-h-[calc(100vh-250px)] custom-scrollbar">
            {Object.keys(tree).map(key => renderTree(tree[key], key))}
        </div>
    );
};

export default FileTree;
