import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import { Play, Square, Pause, RotateCcw, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export function CommandCenter({ activeRuns }: { activeRuns?: any[] }) {
    const [loading, setLoading] = useState(false);

    const handleStopAll = async () => {
        if (!activeRuns?.length) return;
        if (!confirm('Are you sure you want to emergency stop ALL active agents?')) return;

        setLoading(true);
        try {
            await Promise.all(activeRuns.map(run => api.agents.stop(run.id)));
            toast.success("All agents stopped successfully");
        } catch (e) {
            toast.error("Failed to stop some agents");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Card className="bg-card/50 backdrop-blur border-red-500/20">
            <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-red-500 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4" /> Command Override
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        className="w-full border-red-500/50 hover:bg-red-500/10 text-red-500"
                        onClick={handleStopAll}
                        disabled={loading || !activeRuns?.length}
                    >
                        <Square className="w-4 h-4 mr-2" /> Stop All
                    </Button>
                    <Button variant="outline" size="sm" className="w-full" disabled>
                        <Pause className="w-4 h-4 mr-2" /> Pause Global
                    </Button>
                </div>
                <Button variant="ghost" size="sm" className="w-full text-xs text-muted-foreground" disabled>
                    <RotateCcw className="w-3 h-3 mr-2" /> Reset System State
                </Button>
            </CardContent>
        </Card>
    );
}
