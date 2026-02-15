<?php
require 'vendor/autoload.php';

use PhpParser\ParserFactory;
use PhpParser\NodeTraverser;
use PhpParser\NodeVisitorAbstract;
use PhpParser\Node;

class ArchitectureVisitor extends NodeVisitorAbstract
{
    public $nodes = [];
    public $links = [];
    public $metrics = ['classes' => 0, 'functions' => 0, 'imports' => 0];
    private $filename;

    public function __construct($filename)
    {
        $this->filename = $filename;
    }

    public function enterNode(Node $node)
    {
        if ($node instanceof Node\Stmt\Class_) {
            $this->metrics['classes']++;
            $name = $node->name->name;
            $nodeId = $this->filename . "::" . $name;
            $this->nodes[] = ['id' => $nodeId, 'type' => 'class', 'name' => $name];
            $this->links[] = ['source' => $this->filename, 'target' => $nodeId, 'type' => 'contains'];
        } elseif ($node instanceof Node\Stmt\Function_ || $node instanceof Node\Stmt\ClassMethod) {
            $this->metrics['functions']++;
            if ($node instanceof Node\Stmt\Function_) {
                $name = $node->name->name;
                $nodeId = $this->filename . "::" . $name;
                $this->nodes[] = ['id' => $nodeId, 'type' => 'function', 'name' => $name];
                $this->links[] = ['source' => $this->filename, 'target' => $nodeId, 'type' => 'contains'];
            }
        } elseif ($node instanceof Node\Stmt\Use_) {
            $this->metrics['imports']++;
            foreach ($node->uses as $use) {
                $this->links[] = ['source' => $this->filename, 'target' => (string)$use->name, 'type' => 'import'];
            }
        }
    }
}

function analyzeProject($rootDir)
{
    if (!is_dir($rootDir)) return ['nodes' => [], 'links' => []];

    $parser = (new ParserFactory())->create(ParserFactory::PREFER_PHP7);
    $allNodes = [];
    $allLinks = [];

    $iterator = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($rootDir));
    foreach ($iterator as $file) {
        if ($file->isFile() && $file->getExtension() === 'php') {
            if (strpos($file->getPathname(), 'vendor') !== false) continue;

            $filename = str_replace($rootDir . DIRECTORY_SEPARATOR, '', $file->getPathname());
            $allNodes[] = ['id' => $filename, 'type' => 'file'];

            try {
                $code = file_get_contents($file->getPathname());
                $stmts = $parser->parse($code);

                $traverser = new NodeTraverser();
                $visitor = new ArchitectureVisitor($filename);
                $traverser->addVisitor($visitor);
                $traverser->traverse($stmts);

                // Add metrics to the file node
                foreach ($allNodes as &$node) {
                    if ($node['id'] === $filename) {
                        $node['metrics'] = $visitor->metrics;
                        break;
                    }
                }

                $allNodes = array_merge($allNodes, $visitor->nodes);
                $allLinks = array_merge($allLinks, $visitor->links);
            } catch (Error $e) {
                // Skip
            }
        }
    }

    return ['nodes' => $allNodes, 'links' => $allLinks];
}

$rootDir = $argv[1] ?? '.';
echo json_encode(analyzeProject(realpath($rootDir)));
