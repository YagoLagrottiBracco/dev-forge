import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Target } from "lucide-react";

export function PerformanceCharts({ data }: { data?: any }) {
    if (!data) return <Card className="h-64 animate-pulse bg-muted" />;

    const chartData = [
        { name: 'Completed', value: data.completedRuns, fill: '#4ade80' },
        { name: 'Failed', value: data.failedRuns, fill: '#f87171' },
    ];

    return (
        <Card className="h-64 flex flex-col">
            <CardHeader className="py-2 px-4 border-b">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Target className="w-4 h-4" /> Performance Metrics
                </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 p-2">
                <div className="flex justify-around mb-2 text-xs">
                    <div className="text-center">
                        <div className="text-muted-foreground">Success Rate</div>
                        <div className="font-bold text-lg text-green-500">{data.successRate.toFixed(1)}%</div>
                    </div>
                    <div className="text-center">
                        <div className="text-muted-foreground">Avg Duration</div>
                        <div className="font-bold text-lg text-blue-500">{data.averageDuration.toFixed(1)}s</div>
                    </div>
                </div>
                <ResponsiveContainer width="100%" height="70%">
                    <BarChart data={chartData}>
                        <XAxis dataKey="name" fontSize={10} stroke="#888888" />
                        <YAxis fontSize={10} stroke="#888888" />
                        <Tooltip
                            contentStyle={{ backgroundColor: '#1f2937', border: 'none', borderRadius: '8px' }}
                            itemStyle={{ color: '#f3f4f6' }}
                        />
                        <Bar dataKey="value" radius={[4, 4, 0, 0]} />
                    </BarChart>
                </ResponsiveContainer>
            </CardContent>
        </Card>
    );
}
