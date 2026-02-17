import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BrainCircuit } from "lucide-react";

export function ContextInspector() {
    return (
        <Card className="h-64 flex flex-col">
            <CardHeader className="py-2 px-4 border-b">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <BrainCircuit className="w-4 h-4" /> Context Inspector
                </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 p-4 flex items-center justify-center text-muted-foreground text-xs italic">
                Select an active agent to inspect context (RAG/Memory).
                <br />
                (Feature coming soon)
            </CardContent>
        </Card>
    );
}
