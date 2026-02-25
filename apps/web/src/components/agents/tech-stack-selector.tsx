import { Check, Cpu, ThumbsDown, ThumbsUp, Trophy } from 'lucide-react';

interface StackOption {
    name: string;
    score: number;
    reason: string;
    technologies: string[];
    pros: string[];
    cons: string[];
}

interface TechStackSelectorProps {
    options: StackOption[];
    selectedIndex: number;
    onSelect: (index: number) => void;
    readOnly?: boolean;
}

export function TechStackSelector({ options, selectedIndex, onSelect, readOnly = false }: TechStackSelectorProps) {
    if (!options || options.length === 0) return null;

    return (
        <div className="space-y-4">
            <h3 className="text-sm font-semibold flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[var(--accent)]" />
                {readOnly ? 'Selected Tech Stack' : 'Proposed Tech Stacks'}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {options.map((option, idx) => {
                    const isSelected = selectedIndex === idx;
                    const isRecommended = idx === 0; // Assuming first is best

                    return (
                        <div
                            key={idx}
                            onClick={() => !readOnly && onSelect(idx)}
                            className={`
                                relative p-5 rounded-2xl border transition-all duration-200
                                ${readOnly ? 'cursor-default' : 'cursor-pointer hover:scale-[1.01]'}
                                ${isSelected
                                    ? 'bg-[var(--accent)]/10 border-[var(--accent)] shadow-[0_0_15px_rgba(124,58,237,0.2)]'
                                    : 'bg-[var(--surface-elevated)] border-[var(--border)] hover:border-[var(--border-hover)]'
                                }
                            `}
                        >
                            {/* Header */}
                            <div className="flex justify-between items-start mb-3">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h4 className="font-semibold text-lg">{option.name}</h4>
                                        {isRecommended && (
                                            <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 text-[10px] font-bold border border-amber-500/20 flex items-center gap-1">
                                                <Trophy className="w-3 h-3" /> BEST FIT
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)] mt-1">
                                        <span className={`font-mono ${option.score > 80 ? 'text-green-400' : 'text-yellow-400'}`}>
                                            {option.score}% Match
                                        </span>
                                    </div>
                                </div>
                                {isSelected && (
                                    <div className="w-6 h-6 rounded-full bg-[var(--accent)] flex items-center justify-center">
                                        <Check className="w-4 h-4 text-white" />
                                    </div>
                                )}
                            </div>

                            {/* Tech Tags */}
                            <div className="flex flex-wrap gap-2 mb-4">
                                {option.technologies?.map(tech => (
                                    <span key={tech} className="px-2 py-1 rounded-md bg-[var(--background)] border border-[var(--border)] text-xs font-medium">
                                        {tech}
                                    </span>
                                ))}
                            </div>

                            {/* Reason */}
                            <p className="text-sm text-[var(--muted-foreground)] mb-4 leading-relaxed">
                                {option.reason}
                            </p>

                            {/* Pros/Cons */}
                            <div className="grid grid-cols-2 gap-4 text-xs">
                                <div>
                                    <span className="flex items-center gap-1 font-semibold text-green-400 mb-1">
                                        <ThumbsUp className="w-3 h-3" /> Pros
                                    </span>
                                    <ul className="space-y-1 text-[var(--muted-foreground)]">
                                        {option.pros?.slice(0, 3).map((p, i) => (
                                            <li key={i}>• {p}</li>
                                        ))}
                                    </ul>
                                </div>
                                <div>
                                    <span className="flex items-center gap-1 font-semibold text-red-400 mb-1">
                                        <ThumbsDown className="w-3 h-3" /> Cons
                                    </span>
                                    <ul className="space-y-1 text-[var(--muted-foreground)]">
                                        {option.cons?.slice(0, 3).map((c, i) => (
                                            <li key={i}>• {c}</li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
