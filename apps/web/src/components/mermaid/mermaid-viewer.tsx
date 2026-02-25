'use client';

import { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';

interface MermaidViewerProps {
    chart: string;
}

mermaid.initialize({
    startOnLoad: false,
    theme: 'dark',
    themeVariables: {
        darkMode: true,
        background: '#0a0a0f',
        primaryColor: '#6d28d9',
        primaryTextColor: '#fafafa',
        primaryBorderColor: '#7c3aed',
        lineColor: '#3b82f6',
        secondaryColor: '#1e1b4b',
        tertiaryColor: '#18181b',
        fontFamily: 'Inter, sans-serif',
    },
});

export function MermaidViewer({ chart }: MermaidViewerProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [error, setError] = useState<string | null>(null);
    const [svgContent, setSvgContent] = useState<string>('');

    useEffect(() => {
        if (!chart || !containerRef.current) return;

        const renderChart = async () => {
            try {
                let clean = chart;
                // Fix common LLM mistakes
                if (clean.trim().startsWith('class ') && !clean.includes('classDiagram')) {
                    clean = 'classDiagram\n' + clean;
                }
                clean = clean
                    .replace(/class Diagram/g, 'classDiagram')
                    .replace(/\|---/g, '<|--') // Fix hallucinated inheritance arrow
                    .replace(/---\|/g, '--|>')
                    .replace(/ - /g, ' -- ') // Fix space-dash-space typos
                    // Fix "Class : +name: type" to "Class : +type name" (LLM common syntax error)
                    .replace(/([A-Za-z0-9_]+)\s*:\s*([+\-~#]?)([A-Za-z0-9_]+)\s*:\s*(.+)/g, '$1 : $2$4 $3');

                setError(null);
                // Debug log
                console.log('Rendering Mermaid:', clean);

                const id = `mermaid-${Date.now()}`;
                const { svg } = await mermaid.render(id, clean);
                setSvgContent(svg);
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to render Mermaid diagram');
            }
        };

        renderChart();
    }, [chart]);

    if (error) {
        return (
            <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/20">
                <p className="text-sm text-red-400 mb-2">⚠️ Mermaid Render Error</p>
                <pre className="text-xs text-[var(--muted-foreground)] font-mono overflow-auto">{error}</pre>
                <pre className="text-xs text-[var(--muted-foreground)] font-mono mt-2 p-2 bg-[var(--muted)] rounded overflow-auto">
                    {chart}
                </pre>
            </div>
        );
    }

    return (
        <div
            ref={containerRef}
            className="overflow-auto bg-[var(--muted)]/30 rounded-lg p-4"
            dangerouslySetInnerHTML={{ __html: svgContent }}
        />
    );
}
