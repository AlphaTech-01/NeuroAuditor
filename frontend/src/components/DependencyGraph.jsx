import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { Button } from 'react-bootstrap';
import { Layout, ZoomIn, ZoomOut, Maximize } from 'lucide-react';

const DependencyGraph = ({ data, selectedId, onNodeClick }) => {
    const svgRef = useRef();

    useEffect(() => {
        if (!data || !data.nodes || !svgRef.current) return;

        const container = svgRef.current.parentElement;
        if (!container) return;

        const width = container.clientWidth || 800;
        const height = container.clientHeight || 600;

        const svg = d3.select(svgRef.current)
            .attr('viewBox', [0, 0, width, height]);

        svg.selectAll('*').remove();

        const container_g = svg.append('g');

        // Zoom logic
        const zoom = d3.zoom()
            .scaleExtent([0.1, 5])
            .on('zoom', (event) => {
                container_g.attr('transform', event.transform);
            });

        svg.call(zoom);

        // GitHub-style grid (very subtle)
        const grid = container_g.append('g').attr('opacity', 0.02);
        for (let x = -width; x <= width * 2; x += 40) {
            grid.append('line').attr('x1', x).attr('y1', -height).attr('x2', x).attr('y2', height * 2).attr('stroke', '#fff');
        }
        for (let y = -height; y <= height * 2; y += 40) {
            grid.append('line').attr('x1', -width).attr('y1', y).attr('x2', width * 2).attr('y2', y).attr('stroke', '#fff');
        }

        const simulation = d3.forceSimulation(data.nodes)
            .force('link', d3.forceLink(data.links).id(d => d.id).distance(100))
            .force('charge', d3.forceManyBody().strength(-1000))
            .force('center', d3.forceCenter(width / 2, height / 2))
            .force('collision', d3.forceCollide().radius(60));

        const link = container_g.append('g')
            .selectAll('line')
            .data(data.links)
            .join('line')
            .attr('stroke', '#30363d')
            .attr('stroke-width', 2)
            .attr('stroke-opacity', 0.4);

        const nodeG = container_g.append('g')
            .selectAll('g')
            .data(data.nodes)
            .join('g')
            .attr('cursor', 'pointer')
            .on('click', (event, d) => onNodeClick(d.id))
            .call(drag(simulation));

        // Node circle - Enlarged for better visibility
        nodeG.append('circle')
            .attr('r', d => d.type === 'file' ? 22 : 18)
            .attr('fill', d => {
                if (d.id === selectedId) return '#58a6ff';
                switch (d.type) {
                    case 'file': return '#1f6feb';
                    case 'java': return '#e67e22';
                    case 'data': return '#9b59b6';
                    case 'markup': return '#34495e';
                    case 'model': return '#1abc9c';
                    case 'config': return '#f1c40f';
                    case 'class': return '#f85149';
                    case 'function': return '#3fb950';
                    case 'method': return '#d29922';
                    default: return '#8b949e';
                }
            })
            .attr('stroke', '#0d1117')
            .attr('stroke-width', 3);

        // Name label - Larger & shadowed
        nodeG.append('text')
            .attr('dy', 38)
            .attr('text-anchor', 'middle')
            .attr('font-size', '13px')
            .attr('font-family', 'Inter, -apple-system, system-ui, sans-serif')
            .attr('fill', d => d.id === selectedId ? '#fff' : '#c9d1d9')
            .attr('font-weight', d => d.id === selectedId ? '700' : '600')
            .style('text-shadow', '0 2px 4px rgba(0,0,0,0.5)')
            .text(d => d.name || String(d.id).replace(/\\/g, '/').split('/').pop());

        // Selection ring
        nodeG.append('circle')
            .attr('r', 28)
            .attr('fill', 'transparent')
            .attr('stroke', '#58a6ff')
            .attr('stroke-width', d => d.id === selectedId ? 3 : 0)
            .attr('stroke-dasharray', '4,4')
            .style('opacity', 0.8);

        // CINEMATIC AUTO-FIT: Center and Zoom to fill 80% of screen once layout is stable
        simulation.on('tick', () => {
            link
                .attr('x1', d => d.source.x)
                .attr('y1', d => d.source.y)
                .attr('x2', d => d.target.x)
                .attr('y2', d => d.target.y);

            nodeG.attr('transform', d => `translate(${d.x},${d.y})`);
        });

        // Trigger Auto-Fit after short stability period
        setTimeout(() => {
            const bounds = container_g.node().getBBox();
            if (bounds.width === 0 || bounds.height === 0) return;

            const fullWidth = width;
            const fullHeight = height;
            const midX = bounds.x + bounds.width / 2;
            const midY = bounds.y + bounds.height / 2;

            const scale = 0.85 / Math.max(bounds.width / fullWidth, bounds.height / fullHeight);
            const translate = [fullWidth / 2 - scale * midX, fullHeight / 2 - scale * midY];

            svg.transition()
                .duration(750)
                .call(zoom.transform, d3.zoomIdentity.translate(translate[0], translate[1]).scale(scale));
        }, 800);

        function drag(simulation) {
            function dragstarted(event) {
                if (!event.active) simulation.alphaTarget(0.3).restart();
                event.subject.fx = event.subject.x;
                event.subject.fy = event.subject.y;
            }
            function dragged(event) {
                event.subject.fx = event.x;
                event.subject.fy = event.y;
            }
            function dragended(event) {
                if (!event.active) simulation.alphaTarget(0);
                event.subject.fx = null;
                event.subject.fy = null;
            }
            return d3.drag()
                .on('start', dragstarted)
                .on('drag', dragged)
                .on('end', dragended);
        }

        return () => simulation.stop();
    }, [data, selectedId]);

    return (
        <div className="w-full h-full position-relative overflow-hidden">
            <svg ref={svgRef} className="w-full h-full"></svg>

            {/* GRAPH CONTROLS */}
            <div className="position-absolute bottom-0 start-0 m-4 d-flex flex-column gap-2 opacity-40 hover:opacity-100 transition-opacity z-index-10">
                <Button
                    variant="dark"
                    size="sm"
                    className="border-[#30363d] p-2 bg-[#161b22] hover:bg-[#30363d]"
                    title="Zoom In"
                    onClick={() => d3.select(svgRef.current).transition().call(d3.zoom().scaleBy, 1.3)}
                >
                    <ZoomIn size={14} />
                </Button>
                <Button
                    variant="dark"
                    size="sm"
                    className="border-[#30363d] p-2 bg-[#161b22] hover:bg-[#30363d]"
                    title="Zoom Out"
                    onClick={() => d3.select(svgRef.current).transition().call(d3.zoom().scaleBy, 0.7)}
                >
                    <ZoomOut size={14} />
                </Button>
                <Button
                    variant="dark"
                    size="sm"
                    className="border-[#30363d] p-2 bg-[#161b22] hover:bg-[#30363d]"
                    title="Reset Zoom & Center"
                    onClick={() => d3.select(svgRef.current).transition().call(d3.zoom().transform, d3.zoomIdentity)}
                >
                    <Layout size={14} />
                </Button>
            </div>
        </div>
    );
};

export default DependencyGraph;
